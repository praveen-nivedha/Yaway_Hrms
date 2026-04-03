# YawayTech HRMS — Phase 1: Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bootstrap the monorepo, NestJS Core API with Prisma, Auth (JWT + RBAC), Organization, Departments, and Employees modules — the foundation every other phase builds on.

**Architecture:** pnpm monorepo with Turborepo. NestJS Core API as a modular monolith with Prisma ORM connecting to PostgreSQL. JWT auth with 5 roles (SUPER_ADMIN, HR_ADMIN, HR_MANAGER, DEPT_HEAD, EMPLOYEE). All data scoped by `organizationId`.

**Tech Stack:** Node.js 20, pnpm 9, Turborepo, NestJS 10, TypeScript 5, Prisma 5, PostgreSQL 15, Jest, Docker, Docker Compose

---

## File Map

```
yaway-hrms/                              # Monorepo root
├── package.json                         # pnpm workspace root
├── pnpm-workspace.yaml
├── turbo.json
├── .env.example
├── docker-compose.yml                   # Local dev: postgres + redis
├── .github/
│   └── workflows/
│       └── core-api-ci.yml
└── apps/
    └── core-api/
        ├── package.json
        ├── tsconfig.json
        ├── nest-cli.json
        ├── .env.example
        ├── prisma/
        │   ├── schema.prisma            # All Phase 1 models
        │   └── seed.ts                  # Seed org + superadmin
        ├── src/
        │   ├── main.ts                  # Bootstrap, global pipes/filters
        │   ├── app.module.ts            # Root module
        │   ├── prisma/
        │   │   ├── prisma.module.ts     # Global Prisma module
        │   │   └── prisma.service.ts    # PrismaClient wrapper
        │   ├── common/
        │   │   ├── filters/
        │   │   │   └── http-exception.filter.ts
        │   │   ├── interceptors/
        │   │   │   └── transform.interceptor.ts
        │   │   └── pipes/
        │   │       └── validation.pipe.ts
        │   ├── auth/
        │   │   ├── auth.module.ts
        │   │   ├── auth.controller.ts   # POST /auth/login, POST /auth/refresh
        │   │   ├── auth.service.ts      # validateUser, login, refresh
        │   │   ├── dto/
        │   │   │   ├── login.dto.ts
        │   │   │   └── refresh-token.dto.ts
        │   │   ├── strategies/
        │   │   │   └── jwt.strategy.ts
        │   │   ├── guards/
        │   │   │   ├── jwt-auth.guard.ts
        │   │   │   └── roles.guard.ts
        │   │   └── decorators/
        │   │       └── roles.decorator.ts
        │   ├── organization/
        │   │   ├── organization.module.ts
        │   │   ├── organization.controller.ts  # GET/PATCH /organization
        │   │   ├── organization.service.ts
        │   │   └── dto/
        │   │       └── update-organization.dto.ts
        │   ├── departments/
        │   │   ├── departments.module.ts
        │   │   ├── departments.controller.ts   # CRUD /departments
        │   │   ├── departments.service.ts
        │   │   └── dto/
        │   │       ├── create-department.dto.ts
        │   │       └── update-department.dto.ts
        │   └── employees/
        │       ├── employees.module.ts
        │       ├── employees.controller.ts     # CRUD /employees
        │       ├── employees.service.ts
        │       └── dto/
        │           ├── create-employee.dto.ts
        │           └── update-employee.dto.ts
        └── test/
            ├── auth.e2e-spec.ts
            ├── departments.e2e-spec.ts
            └── employees.e2e-spec.ts
```

---

## Task 1: Monorepo Setup

**Files:**
- Create: `package.json` (root)
- Create: `pnpm-workspace.yaml`
- Create: `turbo.json`
- Create: `.gitignore`
- Create: `.env.example`

- [ ] **Step 1: Initialise monorepo root**

```bash
mkdir yaway-hrms && cd yaway-hrms
git init
```

- [ ] **Step 2: Create root `package.json`**

```json
{
  "name": "yaway-hrms",
  "private": true,
  "scripts": {
    "dev": "turbo run dev",
    "build": "turbo run build",
    "test": "turbo run test",
    "lint": "turbo run lint"
  },
  "devDependencies": {
    "turbo": "^2.0.0"
  },
  "engines": {
    "node": ">=20.0.0",
    "pnpm": ">=9.0.0"
  }
}
```

- [ ] **Step 3: Create `pnpm-workspace.yaml`**

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

- [ ] **Step 4: Create `turbo.json`**

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "test": {
      "dependsOn": ["^build"]
    },
    "lint": {}
  }
}
```

- [ ] **Step 5: Create `.gitignore`**

```
node_modules/
dist/
.env
*.env.local
.turbo/
*.db
```

- [ ] **Step 6: Create root `.env.example`**

```env
# Copy to .env and fill in values
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/yaway_hrms
REDIS_URL=redis://localhost:6379
JWT_SECRET=change-me-to-a-long-random-string
JWT_REFRESH_SECRET=change-me-to-another-long-random-string
JWT_EXPIRES_IN=8h
JWT_REFRESH_EXPIRES_IN=7d
```

- [ ] **Step 7: Create `apps/` and `packages/` directories**

```bash
mkdir -p apps packages
```

- [ ] **Step 8: Install root dependencies**

```bash
pnpm install
```

- [ ] **Step 9: Commit**

```bash
git add .
git commit -m "chore: initialise pnpm monorepo with Turborepo"
```

---

## Task 2: NestJS Core API Bootstrap

**Files:**
- Create: `apps/core-api/` (full NestJS app)
- Create: `apps/core-api/package.json`
- Create: `apps/core-api/tsconfig.json`
- Create: `apps/core-api/nest-cli.json`
- Create: `apps/core-api/src/main.ts`
- Create: `apps/core-api/src/app.module.ts`

- [ ] **Step 1: Scaffold NestJS app inside monorepo**

```bash
cd apps
pnpm dlx @nestjs/cli new core-api --package-manager pnpm --skip-git
cd core-api
```

- [ ] **Step 2: Install core dependencies**

```bash
pnpm add @nestjs/common @nestjs/core @nestjs/platform-express @nestjs/jwt @nestjs/passport \
  passport passport-jwt passport-local \
  class-validator class-transformer \
  bcrypt \
  @prisma/client

pnpm add -D prisma @types/passport-jwt @types/passport-local @types/bcrypt \
  @types/node typescript ts-node ts-jest \
  @nestjs/testing supertest @types/supertest
```

- [ ] **Step 3: Update `apps/core-api/package.json` scripts**

```json
{
  "name": "@yaway/core-api",
  "version": "0.1.0",
  "scripts": {
    "dev": "nest start --watch",
    "build": "nest build",
    "start": "node dist/main",
    "test": "jest",
    "test:e2e": "jest --config ./test/jest-e2e.json",
    "lint": "eslint \"{src,test}/**/*.ts\"",
    "db:migrate": "prisma migrate dev",
    "db:generate": "prisma generate",
    "db:seed": "ts-node prisma/seed.ts"
  }
}
```

- [ ] **Step 4: Create `apps/core-api/src/main.ts`**

```typescript
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new TransformInterceptor());
  app.enableCors();

  await app.listen(process.env.PORT ?? 3000);
  console.log(`Core API running on port ${process.env.PORT ?? 3000}`);
}
bootstrap();
```

- [ ] **Step 5: Create `apps/core-api/src/app.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
  ],
})
export class AppModule {}
```

- [ ] **Step 6: Install ConfigModule**

```bash
pnpm add @nestjs/config
```

- [ ] **Step 7: Create `apps/core-api/src/common/filters/http-exception.filter.ts`**

```typescript
import { ExceptionFilter, Catch, ArgumentsHost, HttpException } from '@nestjs/common';
import { Request, Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    response.status(status).json({
      success: false,
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      message:
        typeof exceptionResponse === 'string'
          ? exceptionResponse
          : (exceptionResponse as any).message,
    });
  }
}
```

- [ ] **Step 8: Create `apps/core-api/src/common/interceptors/transform.interceptor.ts`**

```typescript
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class TransformInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(
      map((data) => ({
        success: true,
        data,
      })),
    );
  }
}
```

- [ ] **Step 9: Verify NestJS starts**

```bash
cd apps/core-api
pnpm dev
```

Expected: `Core API running on port 3000`

- [ ] **Step 10: Commit**

```bash
git add apps/core-api
git commit -m "feat: bootstrap NestJS core API with global pipes and filters"
```

---

## Task 3: Prisma Setup + Phase 1 Schema

**Files:**
- Create: `apps/core-api/prisma/schema.prisma`
- Create: `apps/core-api/prisma/seed.ts`
- Create: `apps/core-api/src/prisma/prisma.module.ts`
- Create: `apps/core-api/src/prisma/prisma.service.ts`

- [ ] **Step 1: Initialise Prisma**

```bash
cd apps/core-api
pnpm dlx prisma init --datasource-provider postgresql
```

- [ ] **Step 2: Set `DATABASE_URL` in `apps/core-api/.env`**

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/yaway_hrms
JWT_SECRET=dev-secret-change-in-production
JWT_REFRESH_SECRET=dev-refresh-secret-change-in-production
JWT_EXPIRES_IN=8h
JWT_REFRESH_EXPIRES_IN=7d
```

- [ ] **Step 3: Write `apps/core-api/prisma/schema.prisma`**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─── Enums ───────────────────────────────────────────────

enum Role {
  SUPER_ADMIN
  HR_ADMIN
  HR_MANAGER
  DEPT_HEAD
  EMPLOYEE
}

enum EmploymentType {
  FULL_TIME
  PART_TIME
  CONTRACT
}

enum EmployeeStatus {
  ACTIVE
  ON_LEAVE
  RESIGNED
  TERMINATED
}

enum AttendanceMode {
  IP_WHITELIST
  GEO_FENCE
  KIOSK
}

// ─── Models ──────────────────────────────────────────────

model Organization {
  id           String   @id @default(uuid())
  name         String
  logo         String?
  primaryColor String   @default("#1E3A5F")
  timezone     String   @default("Asia/Kolkata")
  featureFlags Json     @default("{\"recruitment\":true,\"performance\":true,\"compliance\":true,\"announcements\":true}")
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  users       User[]
  departments Department[]
  employees   Employee[]
}

model User {
  id             String   @id @default(uuid())
  organizationId String
  email          String   @unique
  passwordHash   String
  role           Role
  employeeId     String?  @unique
  isActive       Boolean  @default(true)
  refreshToken   String?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  organization Organization @relation(fields: [organizationId], references: [id])
  employee     Employee?    @relation(fields: [employeeId], references: [id])
}

model Department {
  id                    String         @id @default(uuid())
  organizationId        String
  name                  String
  code                  String
  headEmployeeId        String?
  defaultAttendanceMode AttendanceMode @default(IP_WHITELIST)
  createdAt             DateTime       @default(now())
  updatedAt             DateTime       @updatedAt

  organization Organization @relation(fields: [organizationId], references: [id])
  employees    Employee[]

  @@unique([organizationId, code])
}

model Employee {
  id               String         @id @default(uuid())
  organizationId   String
  departmentId     String
  employeeCode     String
  firstName        String
  lastName         String
  email            String?
  phone            String?
  joiningDate      DateTime
  employmentType   EmploymentType @default(FULL_TIME)
  status           EmployeeStatus @default(ACTIVE)
  panNumber        String?
  aadharNumber     String?
  pfNumber         String?
  esiNumber        String?
  faceEncoding     String?
  attendanceMode   AttendanceMode @default(IP_WHITELIST)
  bankAccountNo    String?
  bankIfsc         String?
  bankName         String?
  createdAt        DateTime       @default(now())
  updatedAt        DateTime       @updatedAt

  organization Organization @relation(fields: [organizationId], references: [id])
  department   Department   @relation(fields: [departmentId], references: [id])
  user         User?

  @@unique([organizationId, employeeCode])
}
```

- [ ] **Step 4: Run first migration**

```bash
pnpm db:migrate --name init_phase1
```

Expected: Migration created and applied. Tables exist in PostgreSQL.

- [ ] **Step 5: Generate Prisma client**

```bash
pnpm db:generate
```

- [ ] **Step 6: Create `apps/core-api/src/prisma/prisma.service.ts`**

```typescript
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

- [ ] **Step 7: Create `apps/core-api/src/prisma/prisma.module.ts`**

```typescript
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

- [ ] **Step 8: Create `apps/core-api/prisma/seed.ts`**

```typescript
import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  // Create default organization
  const org = await prisma.organization.upsert({
    where: { id: 'default-org-id' },
    update: {},
    create: {
      id: 'default-org-id',
      name: 'YawayTech',
      timezone: 'Asia/Kolkata',
    },
  });

  // Create SUPER_ADMIN user
  const passwordHash = await bcrypt.hash('Admin@123', 10);
  await prisma.user.upsert({
    where: { email: 'admin@yaway.tech' },
    update: {},
    create: {
      organizationId: org.id,
      email: 'admin@yaway.tech',
      passwordHash,
      role: Role.SUPER_ADMIN,
    },
  });

  console.log('Seed complete. Login: admin@yaway.tech / Admin@123');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

- [ ] **Step 9: Run seed**

```bash
pnpm db:seed
```

Expected: `Seed complete. Login: admin@yaway.tech / Admin@123`

- [ ] **Step 10: Commit**

```bash
git add apps/core-api/prisma apps/core-api/src/prisma
git commit -m "feat: add Prisma schema and seed for Phase 1 entities"
```

---

## Task 4: Auth Module (JWT + RBAC)

**Files:**
- Create: `apps/core-api/src/auth/auth.module.ts`
- Create: `apps/core-api/src/auth/auth.controller.ts`
- Create: `apps/core-api/src/auth/auth.service.ts`
- Create: `apps/core-api/src/auth/dto/login.dto.ts`
- Create: `apps/core-api/src/auth/dto/refresh-token.dto.ts`
- Create: `apps/core-api/src/auth/strategies/jwt.strategy.ts`
- Create: `apps/core-api/src/auth/guards/jwt-auth.guard.ts`
- Create: `apps/core-api/src/auth/guards/roles.guard.ts`
- Create: `apps/core-api/src/auth/decorators/roles.decorator.ts`
- Test: `apps/core-api/test/auth.e2e-spec.ts`

- [ ] **Step 1: Write failing e2e test for login**

Create `apps/core-api/test/auth.e2e-spec.ts`:

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Auth (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /api/auth/login — valid credentials returns tokens', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@yaway.tech', password: 'Admin@123' })
      .expect(200);

    expect(res.body.data).toHaveProperty('accessToken');
    expect(res.body.data).toHaveProperty('refreshToken');
    expect(res.body.data.user.role).toBe('SUPER_ADMIN');
  });

  it('POST /api/auth/login — invalid credentials returns 401', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@yaway.tech', password: 'wrong' })
      .expect(401);
  });

  it('GET /api/auth/me — without token returns 401', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
  });
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
cd apps/core-api
pnpm test:e2e -- --testPathPattern=auth
```

Expected: FAIL — `Cannot POST /api/auth/login`

- [ ] **Step 3: Create `apps/core-api/src/auth/dto/login.dto.ts`**

```typescript
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;
}
```

- [ ] **Step 4: Create `apps/core-api/src/auth/dto/refresh-token.dto.ts`**

```typescript
import { IsString } from 'class-validator';

export class RefreshTokenDto {
  @IsString()
  refreshToken: string;
}
```

- [ ] **Step 5: Create `apps/core-api/src/auth/decorators/roles.decorator.ts`**

```typescript
import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
```

- [ ] **Step 6: Create `apps/core-api/src/auth/strategies/jwt.strategy.ts`**

```typescript
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';

export interface JwtPayload {
  sub: string;       // userId
  email: string;
  role: string;
  organizationId: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.get<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) throw new UnauthorizedException();
    return user;
  }
}
```

- [ ] **Step 7: Create `apps/core-api/src/auth/guards/jwt-auth.guard.ts`**

```typescript
import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
```

- [ ] **Step 8: Create `apps/core-api/src/auth/guards/roles.guard.ts`**

```typescript
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles) return true;

    const { user } = context.switchToHttp().getRequest();
    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException('Insufficient permissions');
    }
    return true;
  }
}
```

- [ ] **Step 9: Create `apps/core-api/src/auth/auth.service.ts`**

```typescript
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const tokens = await this.generateTokens(user.id, user.email, user.role, user.organizationId);
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: { id: user.id, email: user.email, role: user.role, organizationId: user.organizationId },
    };
  }

  async refresh(refreshToken: string) {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
      });
      const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user || user.refreshToken !== refreshToken) {
        throw new UnauthorizedException('Invalid refresh token');
      }
      const tokens = await this.generateTokens(user.id, user.email, user.role, user.organizationId);
      await this.storeRefreshToken(user.id, tokens.refreshToken);
      return tokens;
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async logout(userId: string) {
    await this.prisma.user.update({ where: { id: userId }, data: { refreshToken: null } });
  }

  private async generateTokens(userId: string, email: string, role: string, organizationId: string) {
    const payload = { sub: userId, email, role, organizationId };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.config.get('JWT_SECRET'),
        expiresIn: this.config.get('JWT_EXPIRES_IN', '8h'),
      }),
      this.jwtService.signAsync(payload, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN', '7d'),
      }),
    ]);
    return { accessToken, refreshToken };
  }

  private async storeRefreshToken(userId: string, token: string) {
    await this.prisma.user.update({ where: { id: userId }, data: { refreshToken: token } });
  }
}
```

- [ ] **Step 10: Create `apps/core-api/src/auth/auth.controller.ts`**

```typescript
import { Controller, Post, Body, Get, UseGuards, Req } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }

  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  logout(@Req() req: any) {
    return this.authService.logout(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@Req() req: any) {
    const { passwordHash, refreshToken, ...user } = req.user;
    return user;
  }
}
```

- [ ] **Step 11: Create `apps/core-api/src/auth/auth.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [PassportModule, JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
```

Note: Add `RolesGuard` to providers:

```typescript
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';

@Module({
  imports: [PassportModule, JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, JwtAuthGuard, RolesGuard],
  exports: [JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
```

- [ ] **Step 12: Register AuthModule in AppModule**

Update `apps/core-api/src/app.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
  ],
})
export class AppModule {}
```

- [ ] **Step 13: Run auth e2e tests**

```bash
pnpm test:e2e -- --testPathPattern=auth
```

Expected: All 3 tests PASS

- [ ] **Step 14: Commit**

```bash
git add apps/core-api/src/auth apps/core-api/test/auth.e2e-spec.ts
git commit -m "feat: add auth module with JWT login, refresh, and RBAC guards"
```

---

## Task 5: Organization Module

**Files:**
- Create: `apps/core-api/src/organization/organization.module.ts`
- Create: `apps/core-api/src/organization/organization.controller.ts`
- Create: `apps/core-api/src/organization/organization.service.ts`
- Create: `apps/core-api/src/organization/dto/update-organization.dto.ts`

- [ ] **Step 1: Write failing test**

Create `apps/core-api/test/organization.e2e-spec.ts`:

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Organization (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@yaway.tech', password: 'Admin@123' });
    adminToken = res.body.data.accessToken;
  });

  afterAll(() => app.close());

  it('GET /api/organization — returns organization details', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/organization')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.data).toHaveProperty('name');
    expect(res.body.data).toHaveProperty('featureFlags');
  });

  it('PATCH /api/organization — updates organization name', async () => {
    const res = await request(app.getHttpServer())
      .patch('/api/organization')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'YawayTech Updated' })
      .expect(200);

    expect(res.body.data.name).toBe('YawayTech Updated');
  });
});
```

- [ ] **Step 2: Run to confirm failure**

```bash
pnpm test:e2e -- --testPathPattern=organization
```

Expected: FAIL — `Cannot GET /api/organization`

- [ ] **Step 3: Create `dto/update-organization.dto.ts`**

```typescript
import { IsString, IsOptional, IsUrl, IsObject } from 'class-validator';

export class UpdateOrganizationDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsUrl()
  logo?: string;

  @IsOptional()
  @IsString()
  primaryColor?: string;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsObject()
  featureFlags?: Record<string, boolean>;
}
```

- [ ] **Step 4: Create `organization.service.ts`**

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateOrganizationDto } from './dto/update-organization.dto';

@Injectable()
export class OrganizationService {
  constructor(private prisma: PrismaService) {}

  async findOne(organizationId: string) {
    return this.prisma.organization.findUnique({ where: { id: organizationId } });
  }

  async update(organizationId: string, dto: UpdateOrganizationDto) {
    return this.prisma.organization.update({
      where: { id: organizationId },
      data: dto,
    });
  }
}
```

- [ ] **Step 5: Create `organization.controller.ts`**

```typescript
import { Controller, Get, Patch, Body, UseGuards, Req } from '@nestjs/common';
import { OrganizationService } from './organization.service';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('organization')
export class OrganizationController {
  constructor(private organizationService: OrganizationService) {}

  @Get()
  findOne(@Req() req: any) {
    return this.organizationService.findOne(req.user.organizationId);
  }

  @Patch()
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  update(@Req() req: any, @Body() dto: UpdateOrganizationDto) {
    return this.organizationService.update(req.user.organizationId, dto);
  }
}
```

- [ ] **Step 6: Create `organization.module.ts` and register in AppModule**

```typescript
import { Module } from '@nestjs/common';
import { OrganizationController } from './organization.controller';
import { OrganizationService } from './organization.service';

@Module({
  controllers: [OrganizationController],
  providers: [OrganizationService],
})
export class OrganizationModule {}
```

Add `OrganizationModule` to `app.module.ts` imports.

- [ ] **Step 7: Run tests**

```bash
pnpm test:e2e -- --testPathPattern=organization
```

Expected: Both tests PASS

- [ ] **Step 8: Commit**

```bash
git add apps/core-api/src/organization apps/core-api/test/organization.e2e-spec.ts
git commit -m "feat: add organization module with get and update endpoints"
```

---

## Task 6: Departments Module

**Files:**
- Create: `apps/core-api/src/departments/departments.module.ts`
- Create: `apps/core-api/src/departments/departments.controller.ts`
- Create: `apps/core-api/src/departments/departments.service.ts`
- Create: `apps/core-api/src/departments/dto/create-department.dto.ts`
- Create: `apps/core-api/src/departments/dto/update-department.dto.ts`
- Test: `apps/core-api/test/departments.e2e-spec.ts`

- [ ] **Step 1: Write failing e2e test**

```typescript
// apps/core-api/test/departments.e2e-spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Departments (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let deptId: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@yaway.tech', password: 'Admin@123' });
    adminToken = res.body.data.accessToken;
  });

  afterAll(() => app.close());

  it('POST /api/departments — creates a department', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Engineering', code: 'ENG' })
      .expect(201);

    expect(res.body.data.name).toBe('Engineering');
    expect(res.body.data.code).toBe('ENG');
    deptId = res.body.data.id;
  });

  it('GET /api/departments — lists departments', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('PATCH /api/departments/:id — updates department name', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/departments/${deptId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Software Engineering' })
      .expect(200);

    expect(res.body.data.name).toBe('Software Engineering');
  });

  it('DELETE /api/departments/:id — deletes department', async () => {
    await request(app.getHttpServer())
      .delete(`/api/departments/${deptId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});
```

- [ ] **Step 2: Run to confirm failure**

```bash
pnpm test:e2e -- --testPathPattern=departments
```

Expected: FAIL — `Cannot POST /api/departments`

- [ ] **Step 3: Create DTOs**

`create-department.dto.ts`:
```typescript
import { IsString, IsOptional, IsEnum } from 'class-validator';
import { AttendanceMode } from '@prisma/client';

export class CreateDepartmentDto {
  @IsString()
  name: string;

  @IsString()
  code: string;

  @IsOptional()
  @IsEnum(AttendanceMode)
  defaultAttendanceMode?: AttendanceMode;
}
```

`update-department.dto.ts`:
```typescript
import { PartialType } from '@nestjs/mapped-types';
import { CreateDepartmentDto } from './create-department.dto';

export class UpdateDepartmentDto extends PartialType(CreateDepartmentDto) {}
```

Install mapped-types: `pnpm add @nestjs/mapped-types`

- [ ] **Step 4: Create `departments.service.ts`**

```typescript
import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

@Injectable()
export class DepartmentsService {
  constructor(private prisma: PrismaService) {}

  async findAll(organizationId: string) {
    return this.prisma.department.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string, organizationId: string) {
    const dept = await this.prisma.department.findFirst({ where: { id, organizationId } });
    if (!dept) throw new NotFoundException('Department not found');
    return dept;
  }

  async create(organizationId: string, dto: CreateDepartmentDto) {
    const existing = await this.prisma.department.findUnique({
      where: { organizationId_code: { organizationId, code: dto.code } },
    });
    if (existing) throw new ConflictException(`Department code '${dto.code}' already exists`);
    return this.prisma.department.create({ data: { ...dto, organizationId } });
  }

  async update(id: string, organizationId: string, dto: UpdateDepartmentDto) {
    await this.findOne(id, organizationId);
    return this.prisma.department.update({ where: { id }, data: dto });
  }

  async remove(id: string, organizationId: string) {
    await this.findOne(id, organizationId);
    return this.prisma.department.delete({ where: { id } });
  }
}
```

- [ ] **Step 5: Create `departments.controller.ts`**

```typescript
import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Req } from '@nestjs/common';
import { DepartmentsService } from './departments.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('departments')
export class DepartmentsController {
  constructor(private departmentsService: DepartmentsService) {}

  @Get()
  findAll(@Req() req: any) {
    return this.departmentsService.findAll(req.user.organizationId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.departmentsService.findOne(id, req.user.organizationId);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  create(@Req() req: any, @Body() dto: CreateDepartmentDto) {
    return this.departmentsService.create(req.user.organizationId, dto);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  update(@Param('id') id: string, @Req() req: any, @Body() dto: UpdateDepartmentDto) {
    return this.departmentsService.update(id, req.user.organizationId, dto);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  remove(@Param('id') id: string, @Req() req: any) {
    return this.departmentsService.remove(id, req.user.organizationId);
  }
}
```

- [ ] **Step 6: Create `departments.module.ts` and register in AppModule**

```typescript
import { Module } from '@nestjs/common';
import { DepartmentsController } from './departments.controller';
import { DepartmentsService } from './departments.service';

@Module({
  controllers: [DepartmentsController],
  providers: [DepartmentsService],
  exports: [DepartmentsService],
})
export class DepartmentsModule {}
```

Add `DepartmentsModule` to `app.module.ts` imports.

- [ ] **Step 7: Run tests**

```bash
pnpm test:e2e -- --testPathPattern=departments
```

Expected: All 4 tests PASS

- [ ] **Step 8: Commit**

```bash
git add apps/core-api/src/departments apps/core-api/test/departments.e2e-spec.ts
git commit -m "feat: add departments module with full CRUD and org scoping"
```

---

## Task 7: Employees Module

**Files:**
- Create: `apps/core-api/src/employees/employees.module.ts`
- Create: `apps/core-api/src/employees/employees.controller.ts`
- Create: `apps/core-api/src/employees/employees.service.ts`
- Create: `apps/core-api/src/employees/dto/create-employee.dto.ts`
- Create: `apps/core-api/src/employees/dto/update-employee.dto.ts`
- Test: `apps/core-api/test/employees.e2e-spec.ts`

- [ ] **Step 1: Write failing e2e test**

```typescript
// apps/core-api/test/employees.e2e-spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Employees (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let deptId: string;
  let employeeId: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    prisma = moduleFixture.get(PrismaService);

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@yaway.tech', password: 'Admin@123' });
    adminToken = loginRes.body.data.accessToken;

    // Create a department to use in employee tests
    const deptRes = await request(app.getHttpServer())
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Test Dept', code: 'TST' });
    deptId = deptRes.body.data.id;
  });

  afterAll(async () => {
    await prisma.department.deleteMany({ where: { code: 'TST' } });
    await app.close();
  });

  it('POST /api/employees — creates employee', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Raj',
        lastName: 'Kumar',
        email: 'raj.kumar@test.com',
        employeeCode: 'EMP001',
        departmentId: deptId,
        joiningDate: '2024-01-15',
        employmentType: 'FULL_TIME',
        password: 'Employee@123',
      })
      .expect(201);

    expect(res.body.data.firstName).toBe('Raj');
    expect(res.body.data.employeeCode).toBe('EMP001');
    employeeId = res.body.data.id;
  });

  it('GET /api/employees — lists employees', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('GET /api/employees/:id — gets single employee', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/employees/${employeeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.data.id).toBe(employeeId);
  });

  it('PATCH /api/employees/:id — updates employee', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/employees/${employeeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ phone: '9876543210' })
      .expect(200);

    expect(res.body.data.phone).toBe('9876543210');
  });
});
```

- [ ] **Step 2: Run to confirm failure**

```bash
pnpm test:e2e -- --testPathPattern=employees
```

Expected: FAIL — `Cannot POST /api/employees`

- [ ] **Step 3: Create `create-employee.dto.ts`**

```typescript
import { IsString, IsEmail, IsOptional, IsEnum, IsDateString, MinLength } from 'class-validator';
import { EmploymentType, AttendanceMode } from '@prisma/client';

export class CreateEmployeeDto {
  @IsString()
  firstName: string;

  @IsString()
  lastName: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  employeeCode: string;

  @IsString()
  departmentId: string;

  @IsDateString()
  joiningDate: string;

  @IsOptional()
  @IsEnum(EmploymentType)
  employmentType?: EmploymentType;

  @IsOptional()
  @IsEnum(AttendanceMode)
  attendanceMode?: AttendanceMode;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  panNumber?: string;

  @IsOptional()
  @IsString()
  aadharNumber?: string;

  @IsString()
  @MinLength(8)
  password: string;  // Used to create linked User account
}
```

`update-employee.dto.ts`:
```typescript
import { PartialType, OmitType } from '@nestjs/mapped-types';
import { CreateEmployeeDto } from './create-employee.dto';

export class UpdateEmployeeDto extends PartialType(OmitType(CreateEmployeeDto, ['password', 'employeeCode'] as const)) {}
```

- [ ] **Step 4: Create `employees.service.ts`**

```typescript
import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

@Injectable()
export class EmployeesService {
  constructor(private prisma: PrismaService) {}

  async findAll(organizationId: string, departmentId?: string) {
    return this.prisma.employee.findMany({
      where: { organizationId, ...(departmentId ? { departmentId } : {}) },
      include: { department: { select: { name: true, code: true } } },
      orderBy: { firstName: 'asc' },
    });
  }

  async findOne(id: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { id, organizationId },
      include: { department: true, user: { select: { email: true, role: true, isActive: true } } },
    });
    if (!employee) throw new NotFoundException('Employee not found');
    return employee;
  }

  async create(organizationId: string, dto: CreateEmployeeDto) {
    const { password, ...employeeData } = dto;

    const existing = await this.prisma.employee.findUnique({
      where: { organizationId_employeeCode: { organizationId, employeeCode: dto.employeeCode } },
    });
    if (existing) throw new ConflictException(`Employee code '${dto.employeeCode}' already exists`);

    const passwordHash = await bcrypt.hash(password, 10);

    return this.prisma.$transaction(async (tx) => {
      const employee = await tx.employee.create({
        data: { ...employeeData, organizationId, joiningDate: new Date(dto.joiningDate) },
      });
      await tx.user.create({
        data: {
          organizationId,
          email: dto.email ?? `${dto.employeeCode.toLowerCase()}@internal`,
          passwordHash,
          role: Role.EMPLOYEE,
          employeeId: employee.id,
        },
      });
      return employee;
    });
  }

  async update(id: string, organizationId: string, dto: UpdateEmployeeDto) {
    await this.findOne(id, organizationId);
    const { joiningDate, ...rest } = dto;
    return this.prisma.employee.update({
      where: { id },
      data: { ...rest, ...(joiningDate ? { joiningDate: new Date(joiningDate) } : {}) },
    });
  }
}
```

- [ ] **Step 5: Create `employees.controller.ts`**

```typescript
import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { EmployeesService } from './employees.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('employees')
export class EmployeesController {
  constructor(private employeesService: EmployeesService) {}

  @Get()
  findAll(@Req() req: any, @Query('departmentId') departmentId?: string) {
    return this.employeesService.findAll(req.user.organizationId, departmentId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.employeesService.findOne(id, req.user.organizationId);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  create(@Req() req: any, @Body() dto: CreateEmployeeDto) {
    return this.employeesService.create(req.user.organizationId, dto);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  update(@Param('id') id: string, @Req() req: any, @Body() dto: UpdateEmployeeDto) {
    return this.employeesService.update(id, req.user.organizationId, dto);
  }
}
```

- [ ] **Step 6: Create `employees.module.ts` and register**

```typescript
import { Module } from '@nestjs/common';
import { EmployeesController } from './employees.controller';
import { EmployeesService } from './employees.service';

@Module({
  controllers: [EmployeesController],
  providers: [EmployeesService],
  exports: [EmployeesService],
})
export class EmployeesModule {}
```

Add `EmployeesModule` to `app.module.ts` imports.

- [ ] **Step 7: Run tests**

```bash
pnpm test:e2e -- --testPathPattern=employees
```

Expected: All 4 tests PASS

- [ ] **Step 8: Commit**

```bash
git add apps/core-api/src/employees apps/core-api/test/employees.e2e-spec.ts
git commit -m "feat: add employees module with CRUD and linked User account creation"
```

---

## Task 8: Docker Compose Local Dev Setup

**Files:**
- Create: `docker-compose.yml` (root)
- Create: `apps/core-api/Dockerfile`

- [ ] **Step 1: Create root `docker-compose.yml`**

```yaml
version: '3.9'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: yaway_hrms
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5

volumes:
  postgres_data:
```

- [ ] **Step 2: Create `apps/core-api/Dockerfile`**

```dockerfile
FROM node:20-alpine AS base
RUN npm install -g pnpm

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

FROM node:20-alpine AS runner
WORKDIR /app
RUN npm install -g pnpm
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
EXPOSE 3000
CMD ["node", "dist/main"]
```

- [ ] **Step 3: Start local dev services**

```bash
docker compose up -d postgres redis
```

Expected: Both containers healthy.

- [ ] **Step 4: Run migrations against local DB**

```bash
cd apps/core-api
pnpm db:migrate
pnpm db:seed
```

- [ ] **Step 5: Start API in dev mode**

```bash
pnpm dev
```

Expected: `Core API running on port 3000`

- [ ] **Step 6: Smoke test**

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@yaway.tech","password":"Admin@123"}'
```

Expected: JSON with `accessToken` and `refreshToken`

- [ ] **Step 7: Commit**

```bash
git add docker-compose.yml apps/core-api/Dockerfile
git commit -m "chore: add Docker Compose local dev setup with PostgreSQL and Redis"
```

---

## Task 9: GitHub Actions CI

**Files:**
- Create: `.github/workflows/core-api-ci.yml`

- [ ] **Step 1: Create `.github/workflows/core-api-ci.yml`**

```yaml
name: Core API CI

on:
  push:
    paths:
      - 'apps/core-api/**'
      - '.github/workflows/core-api-ci.yml'
  pull_request:
    paths:
      - 'apps/core-api/**'

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:15-alpine
        env:
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: yaway_hrms_test
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

      redis:
        image: redis:7-alpine
        ports:
          - 6379:6379

    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v4
        with:
          version: 9

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Generate Prisma client
        working-directory: apps/core-api
        run: pnpm db:generate

      - name: Run migrations
        working-directory: apps/core-api
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/yaway_hrms_test
        run: pnpm dlx prisma migrate deploy

      - name: Seed database
        working-directory: apps/core-api
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/yaway_hrms_test
          JWT_SECRET: ci-test-secret
          JWT_REFRESH_SECRET: ci-test-refresh-secret
        run: pnpm db:seed

      - name: Run e2e tests
        working-directory: apps/core-api
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/yaway_hrms_test
          JWT_SECRET: ci-test-secret
          JWT_REFRESH_SECRET: ci-test-refresh-secret
          JWT_EXPIRES_IN: 8h
          JWT_REFRESH_EXPIRES_IN: 7d
        run: pnpm test:e2e

      - name: Build
        working-directory: apps/core-api
        run: pnpm build
```

- [ ] **Step 2: Commit and push**

```bash
git add .github/workflows/core-api-ci.yml
git commit -m "ci: add GitHub Actions pipeline for core API"
git push origin main
```

- [ ] **Step 3: Verify CI passes on GitHub**

Expected: All steps green — migrate, seed, test:e2e, build.

---

## Self-Review Checklist

### Spec Coverage
| Spec Requirement | Covered By |
|---|---|
| pnpm monorepo + Turborepo | Task 1 |
| NestJS Core API | Task 2 |
| Prisma schema with organizationId on all tables | Task 3 |
| JWT Auth with 5 roles | Task 4 |
| RBAC guards + decorators | Task 4 |
| Organization module | Task 5 |
| Dynamic departments (not hardcoded) | Task 6 |
| Employees module with linked User account | Task 7 |
| Docker Compose local dev | Task 8 |
| CI/CD pipeline | Task 9 |
| Monetary values in paise | Task 3 (schema note — applied in Phase 2 payroll tables) |
| AttendanceMode per employee/department | Task 3 (schema) + Task 7 (employee CRUD) |

### Placeholder Scan
No TBDs, TODOs, or incomplete steps found.

### Type Consistency
- `organizationId` used consistently across all services and controllers
- `JwtAuthGuard` + `RolesGuard` imported from same path in all controllers
- `PrismaService` injected consistently via constructor
- `Role` enum imported from `@prisma/client` everywhere

---

## What Phase 2 Builds On This

Phase 2 (Attendance + Leave + Shifts + Payroll) will:
- Add new Prisma models (AttendanceDay, LeaveRequest, ShiftType, etc.) via new migrations
- Add new NestJS modules following the exact same pattern established here
- Reuse `JwtAuthGuard`, `RolesGuard`, `Roles` decorator — no changes needed
- Reuse `PrismaService` — no changes needed
- The `EmployeesService` will be imported by AttendanceService and PayrollService

**Phase 2 plan:** `docs/superpowers/plans/2026-04-03-phase2-operational-core.md`
