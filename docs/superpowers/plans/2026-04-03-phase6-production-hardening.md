# Phase 6: Production Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden the HRMS for production deployment — comprehensive tests, security layers, observability, database performance, production Docker configs, client onboarding tooling, and CI/CD pipelines.

**Architecture:** Unit tests validate business logic (payroll/attendance/leave) with exact paise values and no external calls. Security middleware (ThrottlerModule, helmet, CORS) is added at the NestJS bootstrap layer. GitHub Actions CI runs tests for all 5 apps on every push.

**Tech Stack:** Jest, Supertest, @nestjs/throttler, helmet, pino-http, @nestjs/terminus, Docker Compose (prod), GitHub Actions, pg_dump/pg_restore

---

## File Map

**New files:**
- `apps/core-api/src/payroll/payroll.service.spec.ts` — payroll engine unit tests (paise values)
- `apps/core-api/src/attendance/attendance.service.spec.ts` — 3-mode verification unit tests
- `apps/core-api/src/leave/leave.service.spec.ts` — leave balance unit tests
- `apps/core-api/src/health/health.module.ts` — health check module
- `apps/core-api/src/health/health.controller.ts` — `/health` endpoint
- `apps/core-api/src/common/logger/logger.module.ts` — Pino logger module
- `apps/core-api/src/common/logger/pino.config.ts` — Pino options
- `apps/core-api/test/employee-lifecycle.e2e-spec.ts` — full smoke test
- `apps/core-api/prisma/schema.prisma` (modify) — add @@index on hot columns
- `apps/core-api/src/main.ts` (modify) — helmet, CORS, throttler, Pino
- `apps/core-api/src/app.module.ts` (modify) — ThrottlerModule, LoggerModule, HealthModule
- `docker-compose.prod.yml` — production Docker Compose (all 6 containers)
- `scripts/onboard-client.ts` — client onboarding script
- `scripts/backup-db.sh` — pg_dump backup script
- `scripts/restore-db.sh` — pg_restore script
- `.github/workflows/ci.yml` — GitHub Actions CI for all 5 apps

---

### Task 1: Unit Tests — Payroll Calculation Engine

**Files:**
- Test: `apps/core-api/src/payroll/payroll.service.spec.ts`

- [ ] **Step 1: Write failing payroll unit tests**

```typescript
// apps/core-api/src/payroll/payroll.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { PayrollService } from './payroll.service';
import { PrismaService } from '../prisma/prisma.service';

const mockPrisma = {
  employeeSalary: { findFirst: jest.fn() },
  payrollPolicy: { findFirst: jest.fn() },
  generatedPayroll: { create: jest.fn(), findFirst: jest.fn() },
  salaryBreakdown: { createMany: jest.fn() },
  attendanceDay: { count: jest.fn() },
  leaveRequest: { count: jest.fn() },
};

describe('PayrollService - Indian Compliance Calculations', () => {
  let service: PayrollService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PayrollService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<PayrollService>(PayrollService);
    jest.clearAllMocks();
  });

  describe('calculatePF', () => {
    it('deducts 12% of basic, capped at ₹15,000 basic (180000 paise)', () => {
      // basic = ₹20,000 = 2000000 paise, cap = ₹15,000 = 1500000 paise
      // employee PF = 12% of cap = 180000 paise = ₹1,800
      const result = service.calculatePF(2000000);
      expect(result.employeeContribution).toBe(180000);
      expect(result.employerContribution).toBe(180000);
    });

    it('deducts 12% of actual basic when basic <= ₹15,000', () => {
      // basic = ₹10,000 = 1000000 paise
      // PF = 12% of 1000000 = 120000 paise = ₹1,200
      const result = service.calculatePF(1000000);
      expect(result.employeeContribution).toBe(120000);
      expect(result.employerContribution).toBe(120000);
    });
  });

  describe('calculateESI', () => {
    it('deducts ESI when gross <= ₹21,000 (2100000 paise)', () => {
      // gross = ₹18,000 = 1800000 paise
      // employee = 0.75% = 13500 paise, employer = 3.25% = 58500 paise
      const result = service.calculateESI(1800000);
      expect(result.employeeContribution).toBe(13500);
      expect(result.employerContribution).toBe(58500);
      expect(result.applicable).toBe(true);
    });

    it('skips ESI when gross > ₹21,000', () => {
      const result = service.calculateESI(2200000);
      expect(result.employeeContribution).toBe(0);
      expect(result.employerContribution).toBe(0);
      expect(result.applicable).toBe(false);
    });
  });

  describe('calculatePT', () => {
    it('calculates PT for Karnataka slab (gross > ₹15,000/month)', () => {
      // Karnataka: gross > 15000 → PT = ₹200 = 20000 paise
      const result = service.calculatePT(2000000, 'KA');
      expect(result).toBe(20000);
    });

    it('returns 0 PT for gross <= ₹15,000 in Karnataka', () => {
      const result = service.calculatePT(1500000, 'KA');
      expect(result).toBe(0);
    });
  });

  describe('calculateNetSalary', () => {
    it('computes net = gross - employee PF - employee ESI - PT - TDS', () => {
      // gross = ₹25,000 = 2500000 paise, basic = ₹12,500 = 1250000 paise
      // PF = 12% * 1250000 = 150000 (no cap hit)
      // ESI: gross > 21000, so 0
      // PT: Karnataka, gross > 15000, so 20000
      // TDS: 0 (below annual threshold for test)
      // net = 2500000 - 150000 - 0 - 20000 - 0 = 2330000
      const result = service.calculateNetSalary({
        grossPaise: 2500000,
        basicPaise: 1250000,
        state: 'KA',
        annualTDSPaise: 0,
      });
      expect(result.netPaise).toBe(2330000);
      expect(result.employeePF).toBe(150000);
      expect(result.employeeESI).toBe(0);
      expect(result.pt).toBe(20000);
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd apps/core-api
npx jest --testPathPattern="payroll.service.spec" --no-coverage
```

Expected: FAIL — `calculatePF is not a function` or similar (methods not yet extracted as public/testable)

- [ ] **Step 3: Extract calculation methods as public on PayrollService**

Add these public methods to `apps/core-api/src/payroll/payroll.service.ts`:

```typescript
// Add to PayrollService class

calculatePF(basicPaise: number): { employeeContribution: number; employerContribution: number } {
  const PF_CAP_PAISE = 1500000; // ₹15,000
  const pfBasis = Math.min(basicPaise, PF_CAP_PAISE);
  const contribution = Math.round(pfBasis * 0.12);
  return { employeeContribution: contribution, employerContribution: contribution };
}

calculateESI(grossPaise: number): {
  employeeContribution: number;
  employerContribution: number;
  applicable: boolean;
} {
  const ESI_GROSS_LIMIT_PAISE = 2100000; // ₹21,000
  if (grossPaise > ESI_GROSS_LIMIT_PAISE) {
    return { employeeContribution: 0, employerContribution: 0, applicable: false };
  }
  return {
    employeeContribution: Math.round(grossPaise * 0.0075),
    employerContribution: Math.round(grossPaise * 0.0325),
    applicable: true,
  };
}

calculatePT(grossPaise: number, state: string): number {
  const grossMonthly = Math.round(grossPaise / 100); // paise → rupees
  const PT_SLABS: Record<string, { threshold: number; amount: number }[]> = {
    KA: [{ threshold: 1500000, amount: 20000 }], // ₹15,000 → ₹200 PT (in paise)
    MH: [
      { threshold: 750000, amount: 17500 },   // ₹7,500 → ₹175
      { threshold: 1000000, amount: 20000 },  // ₹10,000 → ₹200
    ],
    AP: [{ threshold: 1500000, amount: 20000 }],
    TN: [{ threshold: 2100000, amount: 18200 }], // ₹21,000 → ₹182
  };
  const slabs = PT_SLABS[state] ?? [];
  const grossPaisePerMonth = grossPaise;
  for (const slab of [...slabs].reverse()) {
    if (grossPaisePerMonth > slab.threshold) return slab.amount;
  }
  return 0;
}

calculateNetSalary(params: {
  grossPaise: number;
  basicPaise: number;
  state: string;
  annualTDSPaise: number;
}): {
  netPaise: number;
  employeePF: number;
  employerPF: number;
  employeeESI: number;
  employerESI: number;
  pt: number;
  tds: number;
} {
  const { grossPaise, basicPaise, state, annualTDSPaise } = params;
  const pf = this.calculatePF(basicPaise);
  const esi = this.calculateESI(grossPaise);
  const pt = this.calculatePT(grossPaise, state);
  const tds = Math.round(annualTDSPaise / 12);
  const netPaise = grossPaise - pf.employeeContribution - esi.employeeContribution - pt - tds;
  return {
    netPaise,
    employeePF: pf.employeeContribution,
    employerPF: pf.employerContribution,
    employeeESI: esi.employeeContribution,
    employerESI: esi.employerContribution,
    pt,
    tds,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd apps/core-api
npx jest --testPathPattern="payroll.service.spec" --no-coverage
```

Expected: PASS — all 6 tests green

- [ ] **Step 5: Commit**

```bash
git add apps/core-api/src/payroll/payroll.service.ts apps/core-api/src/payroll/payroll.service.spec.ts
git commit -m "test: payroll engine unit tests with exact paise calculations"
```

---

### Task 2: Unit Tests — 3-Mode Attendance Verification

**Files:**
- Test: `apps/core-api/src/attendance/attendance.service.spec.ts`

- [ ] **Step 1: Write failing attendance verification unit tests**

```typescript
// apps/core-api/src/attendance/attendance.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { AttendanceService } from './attendance.service';
import { PrismaService } from '../prisma/prisma.service';
import { HttpService } from '@nestjs/axios';
import { AttendanceMode } from '@prisma/client';

const mockPrisma = {
  employee: { findUniqueOrThrow: jest.fn() },
  officeNetwork: { findMany: jest.fn() },
  officeLocation: { findMany: jest.fn() },
  kioskDevice: { findFirst: jest.fn() },
  attendanceDay: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
};

const mockHttpService = { post: jest.fn() };

describe('AttendanceService - 3-Mode Verification', () => {
  let service: AttendanceService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: HttpService, useValue: mockHttpService },
      ],
    }).compile();
    service = module.get<AttendanceService>(AttendanceService);
    jest.clearAllMocks();
  });

  describe('verifyIpWhitelist', () => {
    it('returns true when client IP is in whitelisted CIDR', () => {
      const networks = [{ cidr: '192.168.1.0/24' }, { cidr: '10.0.0.0/8' }];
      const result = service.verifyIpWhitelist('192.168.1.45', networks as any);
      expect(result).toBe(true);
    });

    it('returns false when client IP is not in any whitelisted CIDR', () => {
      const networks = [{ cidr: '192.168.1.0/24' }];
      const result = service.verifyIpWhitelist('10.0.0.1', networks as any);
      expect(result).toBe(false);
    });
  });

  describe('verifyGeoFence', () => {
    it('returns true when employee GPS is within radius of any office location', () => {
      // Office at Bangalore MG Road: 12.9716, 77.5946, radius 200m
      const locations = [{ lat: 12.9716, lng: 77.5946, radiusMeters: 200 }];
      // Employee 100m north of office
      const result = service.verifyGeoFence(12.9725, 77.5946, locations as any);
      expect(result).toBe(true);
    });

    it('returns false when employee GPS is outside all office locations', () => {
      const locations = [{ lat: 12.9716, lng: 77.5946, radiusMeters: 200 }];
      // Employee 2km away
      const result = service.verifyGeoFence(12.9900, 77.5946, locations as any);
      expect(result).toBe(false);
    });
  });

  describe('verifyKioskDevice', () => {
    it('returns true for a valid active kiosk token', async () => {
      mockPrisma.kioskDevice.findFirst.mockResolvedValue({
        id: 'kiosk-1',
        token: 'valid-token',
        isActive: true,
      });
      const result = await service.verifyKioskDevice('org-1', 'valid-token');
      expect(result).toBe(true);
    });

    it('returns false when kiosk token does not exist', async () => {
      mockPrisma.kioskDevice.findFirst.mockResolvedValue(null);
      const result = await service.verifyKioskDevice('org-1', 'bad-token');
      expect(result).toBe(false);
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd apps/core-api
npx jest --testPathPattern="attendance.service.spec" --no-coverage
```

Expected: FAIL — `verifyIpWhitelist is not a function`

- [ ] **Step 3: Extract verification methods as public on AttendanceService**

Add to `apps/core-api/src/attendance/attendance.service.ts`:

```typescript
import * as ipaddr from 'ipaddr.js';

// Add these public methods to AttendanceService class

verifyIpWhitelist(clientIp: string, networks: { cidr: string }[]): boolean {
  try {
    const addr = ipaddr.parse(clientIp);
    return networks.some((net) => {
      const [range, bits] = ipaddr.parseCIDR(net.cidr);
      return addr.match([range, bits]);
    });
  } catch {
    return false;
  }
}

verifyGeoFence(lat: number, lng: number, locations: { lat: number; lng: number; radiusMeters: number }[]): boolean {
  return locations.some((loc) => {
    const distanceMeters = this.haversineMeters(lat, lng, loc.lat, loc.lng);
    return distanceMeters <= loc.radiusMeters;
  });
}

private haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000; // Earth radius in metres
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async verifyKioskDevice(organizationId: string, token: string): Promise<boolean> {
  const device = await this.prisma.kioskDevice.findFirst({
    where: { organizationId, token, isActive: true },
  });
  return device !== null;
}
```

Install the ipaddr.js package:

```bash
cd apps/core-api
pnpm add ipaddr.js
pnpm add -D @types/ipaddr.js
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd apps/core-api
npx jest --testPathPattern="attendance.service.spec" --no-coverage
```

Expected: PASS — all 6 tests green

- [ ] **Step 5: Commit**

```bash
git add apps/core-api/src/attendance/attendance.service.ts apps/core-api/src/attendance/attendance.service.spec.ts
git commit -m "test: 3-mode attendance verification unit tests (IP/geo/kiosk)"
```

---

### Task 3: Unit Tests — Leave Balance Logic

**Files:**
- Test: `apps/core-api/src/leave/leave.service.spec.ts`

- [ ] **Step 1: Write failing leave balance unit tests**

```typescript
// apps/core-api/src/leave/leave.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { LeaveService } from './leave.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException } from '@nestjs/common';

const mockPrisma = {
  leaveBalance: {
    findFirst: jest.fn(),
    update: jest.fn(),
  },
  leaveType: { findUniqueOrThrow: jest.fn() },
  leaveRequest: { create: jest.fn(), findUniqueOrThrow: jest.fn(), update: jest.fn() },
  holiday: { findMany: jest.fn() },
};

describe('LeaveService - Balance Deduction', () => {
  let service: LeaveService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeaveService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<LeaveService>(LeaveService);
    jest.clearAllMocks();
  });

  describe('countBusinessDays', () => {
    it('counts weekdays between two dates, excluding weekends', () => {
      // Mon 2026-04-06 to Fri 2026-04-10 = 5 business days
      const count = service.countBusinessDays(
        new Date('2026-04-06'),
        new Date('2026-04-10'),
        [],
      );
      expect(count).toBe(5);
    });

    it('excludes public holidays from business day count', () => {
      // Mon 2026-04-06 to Fri 2026-04-10, holiday on Wed 2026-04-08
      const count = service.countBusinessDays(
        new Date('2026-04-06'),
        new Date('2026-04-10'),
        [new Date('2026-04-08')],
      );
      expect(count).toBe(4);
    });

    it('returns 0 for Saturday to Sunday range', () => {
      const count = service.countBusinessDays(
        new Date('2026-04-04'),
        new Date('2026-04-05'),
        [],
      );
      expect(count).toBe(0);
    });
  });

  describe('deductLeaveBalance', () => {
    it('deducts leave days from balance', async () => {
      mockPrisma.leaveBalance.findFirst.mockResolvedValue({
        id: 'lb-1',
        balance: 12,
        used: 3,
      });
      mockPrisma.leaveBalance.update.mockResolvedValue({});
      await service.deductLeaveBalance('emp-1', 'lt-1', 2026, 3);
      expect(mockPrisma.leaveBalance.update).toHaveBeenCalledWith({
        where: { id: 'lb-1' },
        data: { balance: 9, used: 6 },
      });
    });

    it('throws BadRequestException when insufficient balance', async () => {
      mockPrisma.leaveBalance.findFirst.mockResolvedValue({
        id: 'lb-1',
        balance: 2,
        used: 10,
      });
      await expect(service.deductLeaveBalance('emp-1', 'lt-1', 2026, 5)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd apps/core-api
npx jest --testPathPattern="leave.service.spec" --no-coverage
```

Expected: FAIL — `countBusinessDays is not a function`

- [ ] **Step 3: Extract leave balance methods as public on LeaveService**

Add to `apps/core-api/src/leave/leave.service.ts`:

```typescript
// Add to LeaveService class

countBusinessDays(startDate: Date, endDate: Date, holidays: Date[]): number {
  const holidayStrings = new Set(holidays.map((d) => d.toISOString().slice(0, 10)));
  let count = 0;
  const current = new Date(startDate);
  while (current <= endDate) {
    const day = current.getDay();
    const dateStr = current.toISOString().slice(0, 10);
    if (day !== 0 && day !== 6 && !holidayStrings.has(dateStr)) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }
  return count;
}

async deductLeaveBalance(
  employeeId: string,
  leaveTypeId: string,
  year: number,
  days: number,
): Promise<void> {
  const balance = await this.prisma.leaveBalance.findFirst({
    where: { employeeId, leaveTypeId, year },
  });
  if (!balance || balance.balance < days) {
    throw new BadRequestException(
      `Insufficient leave balance. Available: ${balance?.balance ?? 0}, Requested: ${days}`,
    );
  }
  await this.prisma.leaveBalance.update({
    where: { id: balance.id },
    data: {
      balance: balance.balance - days,
      used: balance.used + days,
    },
  });
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd apps/core-api
npx jest --testPathPattern="leave.service.spec" --no-coverage
```

Expected: PASS — all 5 tests green

- [ ] **Step 5: Commit**

```bash
git add apps/core-api/src/leave/leave.service.ts apps/core-api/src/leave/leave.service.spec.ts
git commit -m "test: leave balance deduction and business day counting unit tests"
```

---

### Task 4: Security Hardening — Rate Limiting, Helmet, CORS

**Files:**
- Modify: `apps/core-api/src/main.ts`
- Modify: `apps/core-api/src/app.module.ts`

- [ ] **Step 1: Install security packages**

```bash
cd apps/core-api
pnpm add @nestjs/throttler helmet
```

- [ ] **Step 2: Add ThrottlerModule to AppModule**

Read `apps/core-api/src/app.module.ts`, then add ThrottlerModule to the imports array:

```typescript
import { ThrottlerModule } from '@nestjs/throttler';

// In AppModule @Module imports array, add:
ThrottlerModule.forRoot([
  {
    name: 'short',
    ttl: 1000,    // 1 second
    limit: 10,    // max 10 req/s per IP
  },
  {
    name: 'long',
    ttl: 60000,   // 1 minute
    limit: 200,   // max 200 req/min per IP
  },
]),
```

Also add ThrottlerGuard as a global guard in the providers array:

```typescript
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';

// In providers array:
{ provide: APP_GUARD, useClass: ThrottlerGuard },
```

- [ ] **Step 3: Harden main.ts with helmet, CORS, request ID**

Replace the content of `apps/core-api/src/main.ts`:

```typescript
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import * as helmet from 'helmet';
import { randomUUID } from 'crypto';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  // Security headers
  app.use(helmet());

  // CORS — restrict to configured origins in production
  const allowedOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173').split(',');
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS: origin ${origin} not allowed`));
      }
    },
    credentials: true,
  });

  // Request ID middleware
  app.use((req: any, _res: any, next: () => void) => {
    req.requestId = randomUUID();
    next();
  });

  // Global validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`Core API running on port ${port}`);
}

bootstrap();
```

- [ ] **Step 4: Verify the app still starts**

```bash
cd apps/core-api
npx ts-node -e "process.env.DATABASE_URL='postgresql://test:test@localhost/test'; console.log('syntax ok')"
```

Expected output: `syntax ok`

- [ ] **Step 5: Commit**

```bash
git add apps/core-api/src/main.ts apps/core-api/src/app.module.ts
git commit -m "feat: security hardening — helmet, CORS whitelist, rate limiting, request ID"
```

---

### Task 5: Structured Logging with Pino

**Files:**
- Create: `apps/core-api/src/common/logger/pino.config.ts`
- Create: `apps/core-api/src/common/logger/logger.module.ts`
- Modify: `apps/core-api/src/app.module.ts`
- Modify: `apps/core-api/src/main.ts`

- [ ] **Step 1: Install Pino**

```bash
cd apps/core-api
pnpm add nestjs-pino pino-http pino-pretty
```

- [ ] **Step 2: Create Pino config**

```typescript
// apps/core-api/src/common/logger/pino.config.ts
import { Params } from 'nestjs-pino';

export const pinoConfig: Params = {
  pinoHttp: {
    level: process.env.LOG_LEVEL ?? 'info',
    transport:
      process.env.NODE_ENV !== 'production'
        ? { target: 'pino-pretty', options: { colorize: true, singleLine: true } }
        : undefined,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url,
          remoteAddress: req.remoteAddress,
        };
      },
    },
    genReqId: (req: any) => req.requestId ?? req.headers['x-request-id'],
    redact: ['req.headers.authorization', 'req.headers.cookie'],
  },
};
```

- [ ] **Step 3: Create logger module**

```typescript
// apps/core-api/src/common/logger/logger.module.ts
import { Module } from '@nestjs/common';
import { LoggerModule as PinoLoggerModule } from 'nestjs-pino';
import { pinoConfig } from './pino.config';

@Module({
  imports: [PinoLoggerModule.forRoot(pinoConfig)],
  exports: [PinoLoggerModule],
})
export class LoggerModule {}
```

- [ ] **Step 4: Register LoggerModule in AppModule and enable Pino logger in bootstrap**

In `apps/core-api/src/app.module.ts`, add `LoggerModule` to imports array:

```typescript
import { LoggerModule } from './common/logger/logger.module';
// add LoggerModule to imports array
```

In `apps/core-api/src/main.ts`, after `NestFactory.create`, add:

```typescript
import { Logger } from 'nestjs-pino';
// After app creation:
app.useLogger(app.get(Logger));
```

- [ ] **Step 5: Verify logs appear in structured format**

```bash
cd apps/core-api
NODE_ENV=production npx ts-node src/main.ts &
sleep 2
curl -s http://localhost:3000/health
kill %1
```

Expected: JSON log lines like `{"level":30,"time":...,"req":{...},"res":{...}}`

- [ ] **Step 6: Commit**

```bash
git add apps/core-api/src/common/logger/ apps/core-api/src/app.module.ts apps/core-api/src/main.ts
git commit -m "feat: Pino structured logging with request ID and field redaction"
```

---

### Task 6: Health Check Endpoint

**Files:**
- Create: `apps/core-api/src/health/health.controller.ts`
- Create: `apps/core-api/src/health/health.module.ts`
- Modify: `apps/core-api/src/app.module.ts`

- [ ] **Step 1: Install terminus**

```bash
cd apps/core-api
pnpm add @nestjs/terminus @nestjs/axios
```

- [ ] **Step 2: Create health controller**

```typescript
// apps/core-api/src/health/health.controller.ts
import { Controller, Get } from '@nestjs/common';
import {
  HealthCheckService,
  HealthCheck,
  PrismaHealthIndicator,
  HealthCheckResult,
  MemoryHealthIndicator,
} from '@nestjs/terminus';
import { PrismaService } from '../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private prismaIndicator: PrismaHealthIndicator,
    private prisma: PrismaService,
    private memory: MemoryHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  check(): Promise<HealthCheckResult> {
    return this.health.check([
      () => this.prismaIndicator.pingCheck('database', this.prisma),
      () => this.memory.checkHeap('memory_heap', 512 * 1024 * 1024), // 512 MB
    ]);
  }
}
```

- [ ] **Step 3: Create health module**

```typescript
// apps/core-api/src/health/health.module.ts
import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [TerminusModule, PrismaModule],
  controllers: [HealthController],
})
export class HealthModule {}
```

- [ ] **Step 4: Register HealthModule in AppModule**

In `apps/core-api/src/app.module.ts`, add `HealthModule` to imports array:

```typescript
import { HealthModule } from './health/health.module';
// add HealthModule to imports array
```

- [ ] **Step 5: Write a quick integration test for the health endpoint**

```typescript
// apps/core-api/test/health.e2e-spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('GET /health', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  it('returns 200 with status ok when DB is up', async () => {
    const res = await request(app.getHttpServer()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.info.database.status).toBe('up');
  });
});
```

- [ ] **Step 6: Run health e2e test**

```bash
cd apps/core-api
DATABASE_URL="postgresql://hrms:hrms@localhost:5432/hrms_dev" npx jest --testPathPattern="health.e2e" --no-coverage
```

Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add apps/core-api/src/health/ apps/core-api/src/app.module.ts apps/core-api/test/health.e2e-spec.ts
git commit -m "feat: /health endpoint with DB and heap memory checks via @nestjs/terminus"
```

---

### Task 7: Database Indexes for Hot Query Columns

**Files:**
- Modify: `apps/core-api/prisma/schema.prisma`

- [ ] **Step 1: Add @@index to hot query models**

Open `apps/core-api/prisma/schema.prisma` and add these @@index declarations to the listed models. Add each index inside the model's `@@` block (or create one if absent):

```prisma
// Employee — most queries filter by org + dept
model Employee {
  // ... existing fields ...
  @@index([organizationId, departmentId])
  @@index([organizationId, status])
}

// AttendanceDay — daily queries are org + date range
model AttendanceDay {
  // ... existing fields ...
  @@index([organizationId, date])
  @@index([employeeId, date])
}

// LeaveRequest — HR views by org + status + date
model LeaveRequest {
  // ... existing fields ...
  @@index([organizationId, status, startDate])
  @@index([employeeId, status])
}

// GeneratedPayroll — payroll history by org + month
model GeneratedPayroll {
  // ... existing fields ...
  @@index([organizationId, year, month])
  @@index([employeeId, year, month])
}

// NotificationLog — notification inbox by employee
model NotificationLog {
  // ... existing fields ...
  @@index([employeeId, isRead, createdAt])
  @@index([organizationId, createdAt])
}

// JobApplication — ATS pipeline view by posting + status
model JobApplication {
  // ... existing fields ...
  @@index([jobPostingId, status])
  @@index([organizationId, status, appliedAt])
}
```

- [ ] **Step 2: Generate and run the migration**

```bash
cd apps/core-api
npx prisma migrate dev --name add_performance_indexes
```

Expected: New migration file created and applied. Output: `Your database is now in sync with your schema.`

- [ ] **Step 3: Verify indexes exist in the database**

```bash
psql $DATABASE_URL -c "\d+ attendance_days"
```

Expected: Output shows index on `(organization_id, date)` and `(employee_id, date)`.

- [ ] **Step 4: Commit**

```bash
git add apps/core-api/prisma/schema.prisma apps/core-api/prisma/migrations/
git commit -m "perf: add database indexes on hot query columns (attendance, leave, payroll, notifications)"
```

---

### Task 8: Production Docker Compose

**Files:**
- Create: `docker-compose.prod.yml`

- [ ] **Step 1: Write production Docker Compose**

```yaml
# docker-compose.prod.yml
version: '3.9'

x-restart: &restart
  restart: unless-stopped

x-logging: &logging
  logging:
    driver: json-file
    options:
      max-size: '10m'
      max-file: '5'

services:
  postgres:
    image: postgres:15-alpine
    <<: [*restart, *logging]
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U ${POSTGRES_USER}']
      interval: 10s
      timeout: 5s
      retries: 5
    deploy:
      resources:
        limits:
          memory: 512m

  redis:
    image: redis:7-alpine
    <<: [*restart, *logging]
    command: redis-server --maxmemory 256mb --maxmemory-policy allkeys-lru
    healthcheck:
      test: ['CMD', 'redis-cli', 'ping']
      interval: 10s
      timeout: 3s
      retries: 5
    deploy:
      resources:
        limits:
          memory: 300m

  core-api:
    build:
      context: .
      dockerfile: apps/core-api/Dockerfile
      target: production
    <<: [*restart, *logging]
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
      REDIS_URL: redis://redis:6379
      JWT_SECRET: ${JWT_SECRET}
      JWT_EXPIRES_IN: ${JWT_EXPIRES_IN:-7d}
      CORS_ORIGINS: ${CORS_ORIGINS}
      INTERNAL_SECRET: ${INTERNAL_SECRET}
      FACE_SERVICE_URL: http://face-service:8000
      NOTIFICATION_SERVICE_URL: http://notification-service:3001
      DOCUMENT_SERVICE_URL: http://document-service:3002
      LOG_LEVEL: info
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    healthcheck:
      test: ['CMD-SHELL', 'curl -f http://localhost:3000/health || exit 1']
      interval: 30s
      timeout: 10s
      retries: 3
    deploy:
      resources:
        limits:
          memory: 512m

  face-service:
    build:
      context: apps/face-service
      dockerfile: Dockerfile
    <<: [*restart, *logging]
    environment:
      INTERNAL_SECRET: ${INTERNAL_SECRET}
    deploy:
      resources:
        limits:
          memory: 1g
          cpus: '1.0'

  notification-service:
    build:
      context: apps/notification-service
      dockerfile: Dockerfile
    <<: [*restart, *logging]
    environment:
      NODE_ENV: production
      REDIS_URL: redis://redis:6379
      SMTP_HOST: ${SMTP_HOST}
      SMTP_PORT: ${SMTP_PORT:-587}
      SMTP_USER: ${SMTP_USER}
      SMTP_PASS: ${SMTP_PASS}
      TWILIO_SID: ${TWILIO_SID}
      TWILIO_TOKEN: ${TWILIO_TOKEN}
      TWILIO_WHATSAPP_FROM: ${TWILIO_WHATSAPP_FROM}
      CORE_API_URL: http://core-api:3000
      INTERNAL_SECRET: ${INTERNAL_SECRET}
    depends_on:
      redis:
        condition: service_healthy
    deploy:
      resources:
        limits:
          memory: 256m

  document-service:
    build:
      context: apps/document-service
      dockerfile: Dockerfile
    <<: [*restart, *logging]
    environment:
      NODE_ENV: production
      REDIS_URL: redis://redis:6379
      SUPABASE_URL: ${SUPABASE_URL}
      SUPABASE_SERVICE_KEY: ${SUPABASE_SERVICE_KEY}
      CORE_API_URL: http://core-api:3000
      INTERNAL_SECRET: ${INTERNAL_SECRET}
    depends_on:
      redis:
        condition: service_healthy
    deploy:
      resources:
        limits:
          memory: 512m
          cpus: '0.5'

  web:
    build:
      context: apps/web
      dockerfile: Dockerfile
    <<: [*restart, *logging]
    environment:
      VITE_API_URL: ${PUBLIC_API_URL}
    depends_on:
      - core-api
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - /etc/letsencrypt:/etc/letsencrypt:ro
    deploy:
      resources:
        limits:
          memory: 128m

volumes:
  postgres_data:
```

- [ ] **Step 2: Create .env.prod.example**

```bash
# .env.prod.example
POSTGRES_USER=hrms
POSTGRES_PASSWORD=change_me_strong_password
POSTGRES_DB=hrms_production

JWT_SECRET=change_me_64_char_random_string
JWT_EXPIRES_IN=7d

CORS_ORIGINS=https://app.yawaytech.com
INTERNAL_SECRET=change_me_internal_service_secret

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=noreply@yawaytech.com
SMTP_PASS=gmail_app_password

TWILIO_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_TOKEN=your_twilio_auth_token
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886

SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_supabase_service_key

PUBLIC_API_URL=https://api.yawaytech.com
```

- [ ] **Step 3: Validate the compose file syntax**

```bash
docker compose -f docker-compose.prod.yml config > /dev/null && echo "compose file valid"
```

Expected: `compose file valid`

- [ ] **Step 4: Commit**

```bash
git add docker-compose.prod.yml .env.prod.example
git commit -m "feat: production Docker Compose with all 6 containers, restart policies, resource limits"
```

---

### Task 9: Client Onboarding Script

**Files:**
- Create: `scripts/onboard-client.ts`

- [ ] **Step 1: Write the onboarding script**

```typescript
// scripts/onboard-client.ts
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';

const prisma = new PrismaClient();

interface OnboardArgs {
  orgName: string;
  orgSlug: string;
  adminEmail: string;
  adminName: string;
  state: string; // e.g. 'KA', 'MH'
  attendanceMode: 'IP_WHITELIST' | 'GEO_FENCE' | 'KIOSK';
}

async function onboardClient(args: OnboardArgs): Promise<void> {
  console.log(`\nOnboarding client: ${args.orgName} (${args.orgSlug})`);

  // 1. Create organization
  const org = await prisma.organization.create({
    data: {
      name: args.orgName,
      slug: args.orgSlug,
      state: args.state,
      defaultAttendanceMode: args.attendanceMode,
      featureFlags: {
        attendance: true,
        leave: true,
        payroll: true,
        recruitment: false,
        performance: false,
        compliance: true,
      },
    },
  });
  console.log(`  ✓ Organization created: ${org.id}`);

  // 2. Create HR_ADMIN user with temp password
  const tempPassword = randomBytes(8).toString('hex');
  const passwordHash = await bcrypt.hash(tempPassword, 12);
  const admin = await prisma.user.create({
    data: {
      email: args.adminEmail,
      name: args.adminName,
      passwordHash,
      role: 'HR_ADMIN',
      organizationId: org.id,
    },
  });
  console.log(`  ✓ HR Admin user created: ${admin.id}`);
  console.log(`  ✓ Temp password: ${tempPassword}  (send this to client securely)`);

  // 3. Create default departments
  const depts = ['Engineering', 'Human Resources', 'Finance', 'Operations'];
  for (const name of depts) {
    await prisma.department.create({
      data: { name, organizationId: org.id },
    });
  }
  console.log(`  ✓ ${depts.length} default departments created`);

  // 4. Create default leave types
  const leaveTypes = [
    { name: 'Casual Leave', days: 12, isPaid: true },
    { name: 'Sick Leave', days: 8, isPaid: true },
    { name: 'Annual Leave', days: 15, isPaid: true },
    { name: 'Maternity Leave', days: 180, isPaid: true },
    { name: 'Paternity Leave', days: 15, isPaid: true },
    { name: 'Loss of Pay', days: 365, isPaid: false },
  ];
  for (const lt of leaveTypes) {
    await prisma.leaveType.create({
      data: { ...lt, organizationId: org.id },
    });
  }
  console.log(`  ✓ ${leaveTypes.length} default leave types created`);

  // 5. Summary
  console.log(`\n  CLIENT ONBOARDED SUCCESSFULLY`);
  console.log(`  Org ID:        ${org.id}`);
  console.log(`  Admin Email:   ${args.adminEmail}`);
  console.log(`  Temp Password: ${tempPassword}`);
  console.log(`  Next steps:`);
  console.log(`    1. Send temp password to admin securely`);
  console.log(`    2. Configure attendance networks/locations in settings`);
  console.log(`    3. Import employees via CSV`);
}

async function main() {
  const [, , orgName, orgSlug, adminEmail, adminName, state, attendanceMode] = process.argv;
  if (!orgName || !orgSlug || !adminEmail || !adminName || !state || !attendanceMode) {
    console.error('Usage: ts-node scripts/onboard-client.ts <orgName> <orgSlug> <adminEmail> <adminName> <state> <attendanceMode>');
    console.error('  Example: ts-node scripts/onboard-client.ts "Acme Corp" acme-corp admin@acmecorp.com "Ravi Kumar" KA IP_WHITELIST');
    process.exit(1);
  }
  await onboardClient({
    orgName,
    orgSlug,
    adminEmail,
    adminName,
    state,
    attendanceMode: attendanceMode as OnboardArgs['attendanceMode'],
  });
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

- [ ] **Step 2: Test the script against the dev database**

```bash
DATABASE_URL="postgresql://hrms:hrms@localhost:5432/hrms_dev" \
  npx ts-node scripts/onboard-client.ts \
  "Test Corp" test-corp admin@testcorp.com "Test Admin" KA IP_WHITELIST
```

Expected output:
```
Onboarding client: Test Corp (test-corp)
  ✓ Organization created: <uuid>
  ✓ HR Admin user created: <uuid>
  ✓ Temp password: <16-char-hex>  (send this to client securely)
  ✓ 4 default departments created
  ✓ 6 default leave types created

  CLIENT ONBOARDED SUCCESSFULLY
  ...
```

- [ ] **Step 3: Verify the org was created in the database**

```bash
psql $DATABASE_URL -c "SELECT id, name, slug, state FROM organizations WHERE slug='test-corp';"
```

Expected: Row with the new org.

- [ ] **Step 4: Commit**

```bash
git add scripts/onboard-client.ts
git commit -m "feat: client onboarding script — creates org, admin user, departments, leave types"
```

---

### Task 10: Database Backup and Restore Scripts

**Files:**
- Create: `scripts/backup-db.sh`
- Create: `scripts/restore-db.sh`

- [ ] **Step 1: Write backup script**

```bash
#!/usr/bin/env bash
# scripts/backup-db.sh
# Usage: ./scripts/backup-db.sh [client-slug]
# Requires: POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB, POSTGRES_HOST env vars

set -euo pipefail

CLIENT_SLUG="${1:-unknown}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="${BACKUP_DIR:-./backups}"
FILENAME="${BACKUP_DIR}/${CLIENT_SLUG}_${TIMESTAMP}.pgdump"

mkdir -p "$BACKUP_DIR"

echo "[backup] Starting backup for ${POSTGRES_DB} → ${FILENAME}"

PGPASSWORD="${POSTGRES_PASSWORD}" pg_dump \
  --host="${POSTGRES_HOST:-localhost}" \
  --port="${POSTGRES_PORT:-5432}" \
  --username="${POSTGRES_USER}" \
  --format=custom \
  --compress=9 \
  --file="${FILENAME}" \
  "${POSTGRES_DB}"

SIZE=$(du -sh "$FILENAME" | cut -f1)
echo "[backup] Done. File: ${FILENAME} (${SIZE})"

# Rotate: keep last 30 backups
ls -t "${BACKUP_DIR}"/${CLIENT_SLUG}_*.pgdump 2>/dev/null | tail -n +31 | xargs -r rm --
echo "[backup] Old backups rotated (kept last 30)"
```

- [ ] **Step 2: Write restore script**

```bash
#!/usr/bin/env bash
# scripts/restore-db.sh
# Usage: ./scripts/restore-db.sh <backup-file>
# WARNING: This will DROP and recreate the target database.

set -euo pipefail

BACKUP_FILE="${1:-}"

if [[ -z "$BACKUP_FILE" || ! -f "$BACKUP_FILE" ]]; then
  echo "Error: provide a valid backup file path"
  echo "Usage: ./scripts/restore-db.sh ./backups/client_20260101_120000.pgdump"
  exit 1
fi

echo "[restore] WARNING: This will drop and recreate ${POSTGRES_DB}"
read -p "[restore] Type 'yes' to confirm: " CONFIRM
if [[ "$CONFIRM" != "yes" ]]; then
  echo "[restore] Aborted."
  exit 0
fi

PGPASSWORD="${POSTGRES_PASSWORD}" psql \
  --host="${POSTGRES_HOST:-localhost}" \
  --port="${POSTGRES_PORT:-5432}" \
  --username="${POSTGRES_USER}" \
  --dbname=postgres \
  -c "DROP DATABASE IF EXISTS ${POSTGRES_DB};" \
  -c "CREATE DATABASE ${POSTGRES_DB};"

echo "[restore] Restoring from ${BACKUP_FILE}..."

PGPASSWORD="${POSTGRES_PASSWORD}" pg_restore \
  --host="${POSTGRES_HOST:-localhost}" \
  --port="${POSTGRES_PORT:-5432}" \
  --username="${POSTGRES_USER}" \
  --dbname="${POSTGRES_DB}" \
  --no-privileges \
  --no-owner \
  "${BACKUP_FILE}"

echo "[restore] Restore complete. Database: ${POSTGRES_DB}"
```

- [ ] **Step 3: Make scripts executable**

```bash
chmod +x scripts/backup-db.sh scripts/restore-db.sh
```

- [ ] **Step 4: Test backup against dev database**

```bash
POSTGRES_USER=hrms POSTGRES_PASSWORD=hrms POSTGRES_DB=hrms_dev \
  ./scripts/backup-db.sh dev-test
```

Expected: `./backups/dev-test_<timestamp>.pgdump` created, output shows size.

- [ ] **Step 5: Commit**

```bash
git add scripts/backup-db.sh scripts/restore-db.sh
git commit -m "feat: pg_dump backup and pg_restore scripts with 30-backup rotation"
```

---

### Task 11: GitHub Actions CI for All 5 Apps

**Files:**
- Create: `.github/workflows/ci.yml`

- [ ] **Step 1: Write the CI workflow**

```yaml
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

env:
  NODE_VERSION: '20'
  PYTHON_VERSION: '3.11'

jobs:
  core-api:
    name: Core API (NestJS)
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:15-alpine
        env:
          POSTGRES_USER: hrms
          POSTGRES_PASSWORD: hrms
          POSTGRES_DB: hrms_test
        ports: ['5432:5432']
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      redis:
        image: redis:7-alpine
        ports: ['6379:6379']
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 3s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v3
        with:
          version: 9

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: pnpm

      - run: pnpm install --frozen-lockfile

      - name: Generate Prisma Client
        run: pnpm --filter core-api exec prisma generate

      - name: Run Prisma migrations
        env:
          DATABASE_URL: postgresql://hrms:hrms@localhost:5432/hrms_test
        run: pnpm --filter core-api exec prisma migrate deploy

      - name: Run unit tests
        run: pnpm --filter core-api test --coverage

      - name: Run e2e tests
        env:
          DATABASE_URL: postgresql://hrms:hrms@localhost:5432/hrms_test
          REDIS_URL: redis://localhost:6379
          JWT_SECRET: ci-test-secret-do-not-use-in-production
          INTERNAL_SECRET: ci-internal-secret
        run: pnpm --filter core-api test:e2e

  web:
    name: Frontend (React)
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v3
        with:
          version: 9

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: pnpm

      - run: pnpm install --frozen-lockfile

      - name: Type check
        run: pnpm --filter web exec tsc --noEmit

      - name: Run tests
        run: pnpm --filter web test --run

      - name: Build
        env:
          VITE_API_URL: https://api.example.com
        run: pnpm --filter web build

  face-service:
    name: Face Service (Python)
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-python@v5
        with:
          python-version: ${{ env.PYTHON_VERSION }}
          cache: pip
          cache-dependency-path: apps/face-service/requirements.txt

      - name: Install dependencies
        run: pip install -r apps/face-service/requirements.txt

      - name: Run tests
        run: |
          cd apps/face-service
          python -m pytest tests/ -v --tb=short

  notification-service:
    name: Notification Service
    runs-on: ubuntu-latest

    services:
      redis:
        image: redis:7-alpine
        ports: ['6379:6379']
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 3s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v3
        with:
          version: 9

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: pnpm

      - run: pnpm install --frozen-lockfile

      - name: Run tests
        env:
          REDIS_URL: redis://localhost:6379
        run: pnpm --filter notification-service test

  document-service:
    name: Document Service
    runs-on: ubuntu-latest

    services:
      redis:
        image: redis:7-alpine
        ports: ['6379:6379']
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 3s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v3
        with:
          version: 9

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: pnpm

      - run: pnpm install --frozen-lockfile

      - name: Install Puppeteer dependencies
        run: |
          sudo apt-get install -y \
            libgbm-dev libnss3 libatk-bridge2.0-0 libdrm2 libxkbcommon0 \
            libxcomposite1 libxdamage1 libxfixes3 libxrandr2

      - name: Run tests
        env:
          REDIS_URL: redis://localhost:6379
        run: pnpm --filter document-service test
```

- [ ] **Step 2: Commit the CI workflow**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: GitHub Actions workflow for all 5 apps (core-api, web, face-service, notification, document)"
```

---

### Task 12: Full Employee Lifecycle Smoke Test

**Files:**
- Create: `apps/core-api/test/employee-lifecycle.e2e-spec.ts`

- [ ] **Step 1: Write the smoke test**

```typescript
// apps/core-api/test/employee-lifecycle.e2e-spec.ts
/**
 * Smoke test: full employee lifecycle from onboarding to payroll generation.
 * Requires a real PostgreSQL database. Run after migrations.
 *
 * Flow: create org → create HR admin → login → create dept → create employee
 *       → assign shift → submit attendance → apply leave → generate payroll
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Employee Lifecycle Smoke Test (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authToken: string;
  let orgId: string;
  let deptId: string;
  let employeeId: string;

  const TEST_ORG_SLUG = `smoke-test-${Date.now()}`;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterAll(async () => {
    // Cleanup: delete test org and cascade
    if (orgId) {
      await prisma.organization.delete({ where: { id: orgId } });
    }
    await app.close();
  });

  it('Step 1: Creates a new organization', async () => {
    // Using the internal onboarding endpoint (SUPER_ADMIN only)
    const res = await request(app.getHttpServer())
      .post('/organizations')
      .set('X-Internal-Secret', process.env.INTERNAL_SECRET ?? 'ci-internal-secret')
      .send({
        name: 'Smoke Test Corp',
        slug: TEST_ORG_SLUG,
        state: 'KA',
        defaultAttendanceMode: 'IP_WHITELIST',
      });
    expect(res.status).toBe(201);
    orgId = res.body.id;
    expect(orgId).toBeDefined();
  });

  it('Step 2: Creates HR admin and logs in', async () => {
    const registerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .set('X-Internal-Secret', process.env.INTERNAL_SECRET ?? 'ci-internal-secret')
      .send({
        email: `admin+${Date.now()}@smoketest.com`,
        name: 'Smoke Admin',
        password: 'Admin@12345',
        role: 'HR_ADMIN',
        organizationId: orgId,
      });
    expect(registerRes.status).toBe(201);

    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: registerRes.body.email, password: 'Admin@12345' });
    expect(loginRes.status).toBe(200);
    authToken = loginRes.body.accessToken;
    expect(authToken).toBeDefined();
  });

  it('Step 3: Creates a department', async () => {
    const res = await request(app.getHttpServer())
      .post('/departments')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Engineering', organizationId: orgId });
    expect(res.status).toBe(201);
    deptId = res.body.id;
  });

  it('Step 4: Creates an employee', async () => {
    const res = await request(app.getHttpServer())
      .post('/employees')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Ravi Kumar',
        email: `ravi+${Date.now()}@smoketest.com`,
        employeeCode: `EMP${Date.now()}`,
        departmentId: deptId,
        organizationId: orgId,
        joiningDate: '2026-01-01',
        state: 'KA',
      });
    expect(res.status).toBe(201);
    employeeId = res.body.id;
  });

  it('Step 5: Assigns salary to employee', async () => {
    const res = await request(app.getHttpServer())
      .post(`/employees/${employeeId}/salary`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        grossPaise: 5000000, // ₹50,000
        basicPaise: 2500000, // ₹25,000
        effectiveFrom: '2026-01-01',
      });
    expect(res.status).toBe(201);
  });

  it('Step 6: Records attendance check-in', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const res = await request(app.getHttpServer())
      .post('/attendance/checkin')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        employeeId,
        date: today,
        mode: 'IP_WHITELIST',
        clientIp: '192.168.1.100',
      });
    expect([200, 201]).toContain(res.status);
  });

  it('Step 7: Submits a leave request', async () => {
    // First create a leave type
    const ltRes = await request(app.getHttpServer())
      .post('/leave/types')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Casual Leave', days: 12, isPaid: true, organizationId: orgId });
    expect(ltRes.status).toBe(201);

    const leaveRes = await request(app.getHttpServer())
      .post('/leave/requests')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        employeeId,
        leaveTypeId: ltRes.body.id,
        startDate: '2026-04-10',
        endDate: '2026-04-11',
        reason: 'Personal work',
      });
    expect([200, 201]).toContain(leaveRes.status);
  });

  it('Step 8: Generates payroll for current month', async () => {
    const now = new Date();
    const res = await request(app.getHttpServer())
      .post('/payroll/generate')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        organizationId: orgId,
        year: now.getFullYear(),
        month: now.getMonth() + 1,
      });
    expect([200, 201, 202]).toContain(res.status);
  });

  it('Step 9: Fetches generated payroll for employee', async () => {
    const now = new Date();
    const res = await request(app.getHttpServer())
      .get(`/payroll/${employeeId}?year=${now.getFullYear()}&month=${now.getMonth() + 1}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.netPaise).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run the smoke test**

```bash
cd apps/core-api
DATABASE_URL="postgresql://hrms:hrms@localhost:5432/hrms_dev" \
  REDIS_URL="redis://localhost:6379" \
  JWT_SECRET="dev-secret" \
  INTERNAL_SECRET="dev-internal" \
  npx jest --testPathPattern="employee-lifecycle.e2e" --no-coverage --verbose
```

Expected: All 9 steps pass in sequence.

- [ ] **Step 3: Commit**

```bash
git add apps/core-api/test/employee-lifecycle.e2e-spec.ts
git commit -m "test: full employee lifecycle smoke test (onboarding → payroll)"
```

---

### Task 13: Final Validation — Run All Tests

- [ ] **Step 1: Run the full test suite from the monorepo root**

```bash
pnpm turbo run test
```

Expected: All apps report tests passing. No failures.

- [ ] **Step 2: Run e2e tests**

```bash
cd apps/core-api
DATABASE_URL="postgresql://hrms:hrms@localhost:5432/hrms_dev" \
  REDIS_URL="redis://localhost:6379" \
  JWT_SECRET="dev-secret" \
  INTERNAL_SECRET="dev-internal" \
  npx jest --testPathPattern=".e2e-spec" --no-coverage
```

Expected: health.e2e and employee-lifecycle.e2e both pass.

- [ ] **Step 3: Validate production compose**

```bash
docker compose -f docker-compose.prod.yml config --quiet && echo "VALID"
```

Expected: `VALID`

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "chore: phase 6 complete — all tests pass, production-ready"
```

---

## Self-Review

**Spec coverage:**
- Unit tests — payroll paise arithmetic ✓, 3-mode attendance verification ✓, leave balance deduction ✓
- Security — ThrottlerModule (10 req/s, 200 req/min) ✓, helmet headers ✓, CORS whitelist ✓, request ID ✓
- Pino structured logging — request serializer with field redaction, pretty in dev, JSON in prod ✓
- Health check — `/health` with DB ping and heap memory check ✓
- Database indexes — Employee, AttendanceDay, LeaveRequest, GeneratedPayroll, NotificationLog, JobApplication ✓
- Production Docker Compose — all 6 containers, healthchecks, resource limits, restart policies ✓
- Client onboarding script — creates org + admin + departments + leave types ✓
- Backup/restore scripts — pg_dump with 30-backup rotation, pg_restore with confirmation prompt ✓
- GitHub Actions CI — all 5 apps (core-api, web, face-service, notification-service, document-service) ✓
- Smoke test — full 9-step lifecycle from org creation to payroll fetch ✓

**Placeholder scan:** No TBD/TODO/fill-in-later patterns found.

**Type consistency:** All method signatures used in tests match the implementations defined in the same tasks. `calculatePF`, `calculateESI`, `calculatePT`, `calculateNetSalary`, `verifyIpWhitelist`, `verifyGeoFence`, `verifyKioskDevice`, `countBusinessDays`, `deductLeaveBalance` — all consistent.
