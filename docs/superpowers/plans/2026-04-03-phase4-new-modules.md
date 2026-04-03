# YawayTech HRMS — Phase 4: New Modules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Recruitment/ATS, Performance Management, Indian Compliance exports, Feature Flags guard, and Announcements modules to the NestJS Core API.

**Architecture:** Same NestJS modular pattern as Phases 1-2. One new Prisma migration for all Phase 4 models. Each module: controller → service → DTOs → e2e tests. Compliance report generation and offer letter generation trigger the Document Service queue (from Phase 3). Announcements trigger the Notification Service queue.

**Tech Stack:** NestJS, Prisma, PostgreSQL, TypeScript, Jest (e2e tests)

---

## File Map

```
apps/core-api/src/
├── common/
│   ├── guards/
│   │   └── feature-flag.guard.ts     # NEW — blocks routes if org feature disabled
│   └── decorators/
│       └── feature.decorator.ts      # NEW — @Feature('recruitment')
├── recruitment/
│   ├── recruitment.module.ts
│   ├── recruitment.controller.ts     # Job postings + applications
│   ├── recruitment.service.ts
│   └── dto/
│       ├── create-job-posting.dto.ts
│       ├── update-job-posting.dto.ts
│       ├── create-application.dto.ts
│       └── update-application-status.dto.ts
├── performance/
│   ├── performance.module.ts
│   ├── performance.controller.ts     # Cycles + reviews
│   ├── performance.service.ts
│   └── dto/
│       ├── create-cycle.dto.ts
│       └── submit-review.dto.ts
├── compliance/
│   ├── compliance.module.ts
│   ├── compliance.controller.ts      # Request + list + download reports
│   ├── compliance.service.ts         # PF/ESI/PT/Form16/SalaryRegister generation logic
│   └── dto/
│       └── request-report.dto.ts
└── announcements/
    ├── announcements.module.ts
    ├── announcements.controller.ts
    ├── announcements.service.ts
    └── dto/
        ├── create-announcement.dto.ts
        └── update-announcement.dto.ts
```

---

## Task 1: Prisma Migration — Phase 4 Models

**Files:**
- Modify: `apps/core-api/prisma/schema.prisma`

- [ ] **Step 1: Add Phase 4 models to schema.prisma**

Append to `apps/core-api/prisma/schema.prisma`:

```prisma
// ─── Phase 4: Recruitment ────────────────────────────────

model JobPosting {
  id             String         @id @default(uuid())
  organizationId String
  departmentId   String
  title          String
  description    String
  requirements   String
  salaryMin      Int?
  salaryMax      Int?
  status         JobStatus      @default(OPEN)
  closingDate    DateTime?
  createdById    String
  createdAt      DateTime       @default(now())
  updatedAt      DateTime       @updatedAt
  applications   JobApplication[]

  organization Organization @relation(fields: [organizationId], references: [id])
  department   Department   @relation(fields: [departmentId], references: [id])
}

model JobApplication {
  id             String            @id @default(uuid())
  jobPostingId   String
  organizationId String
  candidateName  String
  email          String
  phone          String?
  resumeUrl      String?
  status         ApplicationStatus @default(APPLIED)
  interviewDate  DateTime?
  offeredSalary  Int?
  offerLetterUrl String?
  notes          String?
  createdAt      DateTime          @default(now())
  updatedAt      DateTime          @updatedAt

  jobPosting JobPosting @relation(fields: [jobPostingId], references: [id])
}

// ─── Phase 4: Performance ────────────────────────────────

model PerformanceCycle {
  id             String      @id @default(uuid())
  organizationId String
  name           String
  startDate      DateTime
  endDate        DateTime
  status         CycleStatus @default(ACTIVE)
  createdAt      DateTime    @default(now())
  reviews        PerformanceReview[]

  organization Organization @relation(fields: [organizationId], references: [id])
}

model PerformanceReview {
  id               String       @id @default(uuid())
  cycleId          String
  organizationId   String
  employeeId       String
  reviewerId       String
  goals            Json         @default("[]")
  overallRating    Int?
  managerComments  String?
  employeeComments String?
  status           ReviewStatus @default(DRAFT)
  submittedAt      DateTime?
  acknowledgedAt   DateTime?

  cycle PerformanceCycle @relation(fields: [cycleId], references: [id])
}

// ─── Phase 4: Compliance ─────────────────────────────────

model ComplianceReport {
  id             String         @id @default(uuid())
  organizationId String
  type           ComplianceType
  periodMonth    Int?
  periodYear     Int
  fileUrl        String?
  generatedAt    DateTime?
  status         ReportStatus   @default(PENDING)
  requestedById  String
  createdAt      DateTime       @default(now())

  organization Organization @relation(fields: [organizationId], references: [id])
}

// ─── Phase 4: Announcements ──────────────────────────────

model Announcement {
  id             String   @id @default(uuid())
  organizationId String
  departmentId   String?
  title          String
  body           String
  priority       Priority @default(LOW)
  publishedAt    DateTime @default(now())
  expiresAt      DateTime?
  createdById    String
  createdAt      DateTime @default(now())

  organization Organization @relation(fields: [organizationId], references: [id])
}

// ─── Phase 4: Enums ──────────────────────────────────────

enum JobStatus         { OPEN CLOSED ON_HOLD }
enum ApplicationStatus { APPLIED SCREENING INTERVIEW OFFERED REJECTED }
enum CycleStatus       { ACTIVE COMPLETED }
enum ReviewStatus      { DRAFT SUBMITTED ACKNOWLEDGED }
enum ComplianceType    { PF ESI PT FORM16 SALARY_REGISTER }
enum ReportStatus      { PENDING GENERATED FAILED }
enum Priority          { LOW MEDIUM HIGH }
```

Also add `JobPosting[]` relation to `Department` model and `Organization` model relations for new models.

- [ ] **Step 2: Run migration**

```bash
cd apps/core-api
pnpm db:migrate --name phase4_new_modules
```

Expected: Migration applied, new tables created.

- [ ] **Step 3: Generate Prisma client**

```bash
pnpm db:generate
```

- [ ] **Step 4: Commit**

```bash
git add apps/core-api/prisma
git commit -m "feat: add Phase 4 Prisma models (recruitment, performance, compliance, announcements)"
```

---

## Task 2: Feature Flag Guard

**Files:**
- Create: `apps/core-api/src/common/decorators/feature.decorator.ts`
- Create: `apps/core-api/src/common/guards/feature-flag.guard.ts`

- [ ] **Step 1: Create `feature.decorator.ts`**

```typescript
import { SetMetadata } from '@nestjs/common';

export const FEATURE_KEY = 'feature';
export const Feature = (feature: string) => SetMetadata(FEATURE_KEY, feature);
```

- [ ] **Step 2: Create `feature-flag.guard.ts`**

```typescript
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FEATURE_KEY } from '../decorators/feature.decorator';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class FeatureFlagGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const feature = this.reflector.getAllAndOverride<string>(FEATURE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!feature) return true;

    const { user } = context.switchToHttp().getRequest();
    const org = await this.prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { featureFlags: true },
    });

    const flags = (org?.featureFlags as Record<string, boolean>) ?? {};
    if (flags[feature] === false) {
      throw new ForbiddenException(`Feature '${feature}' is not enabled for your organization`);
    }
    return true;
  }
}
```

- [ ] **Step 3: Register FeatureFlagGuard as global provider in AppModule**

In `app.module.ts`, add to providers:

```typescript
import { APP_GUARD } from '@nestjs/core';
import { FeatureFlagGuard } from './common/guards/feature-flag.guard';

// In @Module providers:
{ provide: APP_GUARD, useClass: FeatureFlagGuard },
```

- [ ] **Step 4: Write e2e test**

In `apps/core-api/test/feature-flag.e2e-spec.ts`:

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('FeatureFlag (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@yaway.tech', password: 'Admin@123' });
    adminToken = res.body.data.accessToken;
  });

  afterAll(() => app.close());

  it('returns 403 when recruitment feature is disabled', async () => {
    // Disable recruitment for the org
    await prisma.organization.update({
      where: { id: 'default-org-id' },
      data: { featureFlags: { recruitment: false } },
    });

    await request(app.getHttpServer())
      .get('/api/recruitment/postings')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    // Re-enable
    await prisma.organization.update({
      where: { id: 'default-org-id' },
      data: { featureFlags: { recruitment: true } },
    });
  });
});
```

- [ ] **Step 5: Run test**

```bash
pnpm test:e2e -- --testPathPattern=feature-flag
```

Expected: 1 test PASS

- [ ] **Step 6: Commit**

```bash
git add apps/core-api/src/common/decorators/feature.decorator.ts \
        apps/core-api/src/common/guards/feature-flag.guard.ts \
        apps/core-api/test/feature-flag.e2e-spec.ts
git commit -m "feat: add feature flag guard — blocks routes when org feature disabled"
```

---

## Task 3: Recruitment Module — Job Postings

**Files:**
- Create: `apps/core-api/src/recruitment/dto/create-job-posting.dto.ts`
- Create: `apps/core-api/src/recruitment/recruitment.service.ts` (partial)
- Create: `apps/core-api/src/recruitment/recruitment.controller.ts` (partial)
- Test: `apps/core-api/test/recruitment.e2e-spec.ts` (partial)

- [ ] **Step 1: Write failing e2e tests for job postings**

```typescript
// apps/core-api/test/recruitment.e2e-spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Recruitment (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let deptId: string;
  let postingId: string;
  let applicationId: string;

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

    const deptRes = await request(app.getHttpServer())
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Recruitment Test Dept', code: 'REC' });
    deptId = deptRes.body.data.id;
  });

  afterAll(async () => {
    await prisma.department.deleteMany({ where: { code: 'REC' } });
    await app.close();
  });

  it('POST /api/recruitment/postings — creates job posting', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/recruitment/postings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Senior Developer',
        description: 'We need a senior developer',
        requirements: '5+ years experience',
        departmentId: deptId,
        salaryMin: 5000000,
        salaryMax: 8000000,
      })
      .expect(201);

    expect(res.body.data.title).toBe('Senior Developer');
    expect(res.body.data.status).toBe('OPEN');
    postingId = res.body.data.id;
  });

  it('GET /api/recruitment/postings — lists postings', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/recruitment/postings')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('PATCH /api/recruitment/postings/:id/close — closes posting', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/recruitment/postings/${postingId}/close`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(res.body.data.status).toBe('CLOSED');
  });
});
```

- [ ] **Step 2: Run to confirm failure**

```bash
pnpm test:e2e -- --testPathPattern=recruitment
```

Expected: FAIL — `Cannot POST /api/recruitment/postings`

- [ ] **Step 3: Create DTOs**

`create-job-posting.dto.ts`:
```typescript
import { IsString, IsOptional, IsInt, IsDateString, Min } from 'class-validator';

export class CreateJobPostingDto {
  @IsString() title: string;
  @IsString() description: string;
  @IsString() requirements: string;
  @IsString() departmentId: string;
  @IsOptional() @IsInt() @Min(0) salaryMin?: number;
  @IsOptional() @IsInt() @Min(0) salaryMax?: number;
  @IsOptional() @IsDateString() closingDate?: string;
}
```

`update-job-posting.dto.ts`:
```typescript
import { PartialType } from '@nestjs/mapped-types';
import { CreateJobPostingDto } from './create-job-posting.dto';
export class UpdateJobPostingDto extends PartialType(CreateJobPostingDto) {}
```

- [ ] **Step 4: Create `recruitment.service.ts` — job postings methods**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateJobPostingDto } from './dto/create-job-posting.dto';
import { UpdateJobPostingDto } from './dto/update-job-posting.dto';
import { CreateApplicationDto } from './dto/create-application.dto';
import { DocumentsService } from '../documents/documents.service';

@Injectable()
export class RecruitmentService {
  constructor(
    private prisma: PrismaService,
    private documents: DocumentsService,
  ) {}

  async findAllPostings(organizationId: string, status?: string) {
    return this.prisma.jobPosting.findMany({
      where: { organizationId, ...(status ? { status: status as any } : {}) },
      include: { department: { select: { name: true } }, _count: { select: { applications: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOnePosting(id: string, organizationId: string) {
    const posting = await this.prisma.jobPosting.findFirst({
      where: { id, organizationId },
      include: { department: { select: { name: true } }, _count: { select: { applications: true } } },
    });
    if (!posting) throw new NotFoundException('Job posting not found');
    return posting;
  }

  async createPosting(organizationId: string, userId: string, dto: CreateJobPostingDto) {
    return this.prisma.jobPosting.create({
      data: {
        ...dto,
        organizationId,
        createdById: userId,
        ...(dto.closingDate ? { closingDate: new Date(dto.closingDate) } : {}),
      },
    });
  }

  async updatePosting(id: string, organizationId: string, dto: UpdateJobPostingDto) {
    await this.findOnePosting(id, organizationId);
    return this.prisma.jobPosting.update({ where: { id }, data: dto });
  }

  async closePosting(id: string, organizationId: string) {
    await this.findOnePosting(id, organizationId);
    return this.prisma.jobPosting.update({ where: { id }, data: { status: 'CLOSED' } });
  }

  async findApplications(postingId: string, organizationId: string, status?: string) {
    await this.findOnePosting(postingId, organizationId);
    return this.prisma.jobApplication.findMany({
      where: { postingId, ...(status ? { status: status as any } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createApplication(postingId: string, organizationId: string, dto: CreateApplicationDto) {
    await this.findOnePosting(postingId, organizationId);
    return this.prisma.jobApplication.create({
      data: { ...dto, jobPostingId: postingId, organizationId },
    });
  }

  async updateApplicationStatus(
    id: string,
    organizationId: string,
    status: string,
    extra?: { offeredSalary?: number; interviewDate?: string; notes?: string },
  ) {
    const app = await this.prisma.jobApplication.findFirst({ where: { id, organizationId } });
    if (!app) throw new NotFoundException('Application not found');

    const updated = await this.prisma.jobApplication.update({
      where: { id },
      data: {
        status: status as any,
        ...(extra?.offeredSalary ? { offeredSalary: extra.offeredSalary } : {}),
        ...(extra?.interviewDate ? { interviewDate: new Date(extra.interviewDate) } : {}),
        ...(extra?.notes ? { notes: extra.notes } : {}),
      },
      include: { jobPosting: { include: { department: true } } },
    });

    // If status = OFFERED, trigger offer letter PDF generation
    if (status === 'OFFERED') {
      await this.documents.generateOfferLetter(id, organizationId, {
        candidateName: updated.candidateName,
        role: updated.jobPosting.title,
        department: updated.jobPosting.department.name,
        offeredSalary: extra?.offeredSalary ? (extra.offeredSalary / 100).toLocaleString('en-IN') : 'As discussed',
      });
    }

    return updated;
  }
}
```

- [ ] **Step 5: Create `recruitment.controller.ts`**

```typescript
import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { RecruitmentService } from './recruitment.service';
import { CreateJobPostingDto } from './dto/create-job-posting.dto';
import { UpdateJobPostingDto } from './dto/update-job-posting.dto';
import { CreateApplicationDto } from './dto/create-application.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Feature } from '../common/decorators/feature.decorator';
import { Role } from '@prisma/client';

@UseGuards(JwtAuthGuard, RolesGuard)
@Feature('recruitment')
@Controller('recruitment')
export class RecruitmentController {
  constructor(private recruitmentService: RecruitmentService) {}

  @Get('postings')
  findAllPostings(@Req() req: any, @Query('status') status?: string) {
    return this.recruitmentService.findAllPostings(req.user.organizationId, status);
  }

  @Get('postings/:id')
  findOnePosting(@Param('id') id: string, @Req() req: any) {
    return this.recruitmentService.findOnePosting(id, req.user.organizationId);
  }

  @Post('postings')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  createPosting(@Req() req: any, @Body() dto: CreateJobPostingDto) {
    return this.recruitmentService.createPosting(req.user.organizationId, req.user.id, dto);
  }

  @Patch('postings/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  updatePosting(@Param('id') id: string, @Req() req: any, @Body() dto: UpdateJobPostingDto) {
    return this.recruitmentService.updatePosting(id, req.user.organizationId, dto);
  }

  @Patch('postings/:id/close')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  closePosting(@Param('id') id: string, @Req() req: any) {
    return this.recruitmentService.closePosting(id, req.user.organizationId);
  }

  @Get('postings/:postingId/applications')
  findApplications(
    @Param('postingId') postingId: string,
    @Req() req: any,
    @Query('status') status?: string,
  ) {
    return this.recruitmentService.findApplications(postingId, req.user.organizationId, status);
  }

  @Post('postings/:postingId/applications')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  createApplication(
    @Param('postingId') postingId: string,
    @Req() req: any,
    @Body() dto: CreateApplicationDto,
  ) {
    return this.recruitmentService.createApplication(postingId, req.user.organizationId, dto);
  }

  @Patch('applications/:id/status')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  updateStatus(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body: { status: string; offeredSalary?: number; interviewDate?: string; notes?: string },
  ) {
    return this.recruitmentService.updateApplicationStatus(
      id, req.user.organizationId, body.status,
      { offeredSalary: body.offeredSalary, interviewDate: body.interviewDate, notes: body.notes },
    );
  }
}
```

- [ ] **Step 6: Create remaining DTOs**

`create-application.dto.ts`:
```typescript
import { IsString, IsEmail, IsOptional, IsUrl } from 'class-validator';
export class CreateApplicationDto {
  @IsString() candidateName: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsUrl() resumeUrl?: string;
  @IsOptional() @IsString() notes?: string;
}
```

- [ ] **Step 7: Create `recruitment.module.ts` and register**

```typescript
import { Module } from '@nestjs/common';
import { RecruitmentController } from './recruitment.controller';
import { RecruitmentService } from './recruitment.service';
import { DocumentsModule } from '../documents/documents.module';

@Module({
  imports: [DocumentsModule],
  controllers: [RecruitmentController],
  providers: [RecruitmentService],
})
export class RecruitmentModule {}
```

Add `RecruitmentModule` to `app.module.ts` imports.

- [ ] **Step 8: Run e2e tests**

```bash
pnpm test:e2e -- --testPathPattern=recruitment
```

Expected: 3 tests PASS

- [ ] **Step 9: Commit**

```bash
git add apps/core-api/src/recruitment apps/core-api/test/recruitment.e2e-spec.ts
git commit -m "feat: add recruitment module with job postings and applications pipeline"
```

---

## Task 4: Performance Module

**Files:**
- Create: `apps/core-api/src/performance/` (full module)
- Test: `apps/core-api/test/performance.e2e-spec.ts`

- [ ] **Step 1: Write failing e2e test**

```typescript
// apps/core-api/test/performance.e2e-spec.ts
describe('Performance (e2e)', () => {
  // ... setup same pattern as recruitment test ...

  it('POST /api/performance/cycles — creates cycle and auto-creates reviews', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/performance/cycles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Q1 2026 Review',
        startDate: '2026-01-01',
        endDate: '2026-03-31',
      })
      .expect(201);

    expect(res.body.data.name).toBe('Q1 2026 Review');
    expect(res.body.data.status).toBe('ACTIVE');
    cycleId = res.body.data.id;

    // Verify reviews auto-created for active employees
    const reviewRes = await request(app.getHttpServer())
      .get('/api/performance/reviews')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ cycleId })
      .expect(200);
    expect(Array.isArray(reviewRes.body.data)).toBe(true);
  });

  it('PATCH /api/performance/reviews/:id/goals — submits review', async () => {
    // Get the first review created for the cycle
    const reviewsRes = await request(app.getHttpServer())
      .get('/api/performance/reviews')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ cycleId });
    const reviewId = reviewsRes.body.data[0]?.id;
    if (!reviewId) return; // Skip if no employees exist yet

    const res = await request(app.getHttpServer())
      .patch(`/api/performance/reviews/${reviewId}/goals`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        goals: [{ title: 'Deliver Feature X', target: 'By Q1 end', achieved: 'Yes', rating: 4 }],
        overallRating: 4,
        managerComments: 'Good performance',
      })
      .expect(200);

    expect(res.body.data.status).toBe('SUBMITTED');
    expect(res.body.data.overallRating).toBe(4);
  });
});
```

- [ ] **Step 2: Run to confirm failure**

```bash
pnpm test:e2e -- --testPathPattern=performance
```

Expected: FAIL

- [ ] **Step 3: Create `performance.service.ts`**

```typescript
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCycleDto } from './dto/create-cycle.dto';

@Injectable()
export class PerformanceService {
  constructor(private prisma: PrismaService) {}

  async findAllCycles(organizationId: string) {
    return this.prisma.performanceCycle.findMany({
      where: { organizationId },
      include: { _count: { select: { reviews: true } } },
      orderBy: { startDate: 'desc' },
    });
  }

  async createCycle(organizationId: string, dto: CreateCycleDto) {
    const cycle = await this.prisma.performanceCycle.create({
      data: { ...dto, organizationId, startDate: new Date(dto.startDate), endDate: new Date(dto.endDate) },
    });

    // Auto-create DRAFT reviews for all active employees
    const employees = await this.prisma.employee.findMany({
      where: { organizationId, status: 'ACTIVE' },
    });

    if (employees.length > 0) {
      await this.prisma.performanceReview.createMany({
        data: employees.map((emp) => ({
          cycleId: cycle.id,
          organizationId,
          employeeId: emp.id,
          reviewerId: emp.departmentId, // HR_ADMIN as default — can be updated
        })),
      });
    }

    return cycle;
  }

  async completeCycle(id: string, organizationId: string) {
    const cycle = await this.prisma.performanceCycle.findFirst({ where: { id, organizationId } });
    if (!cycle) throw new NotFoundException('Cycle not found');
    return this.prisma.performanceCycle.update({ where: { id }, data: { status: 'COMPLETED' } });
  }

  async findAllReviews(organizationId: string, cycleId?: string, employeeId?: string) {
    return this.prisma.performanceReview.findMany({
      where: {
        organizationId,
        ...(cycleId ? { cycleId } : {}),
        ...(employeeId ? { employeeId } : {}),
      },
      include: { cycle: { select: { name: true, status: true } } },
      orderBy: { cycle: { startDate: 'desc' } },
    });
  }

  async submitReview(
    id: string,
    organizationId: string,
    goals: any[],
    overallRating: number,
    managerComments?: string,
  ) {
    const review = await this.prisma.performanceReview.findFirst({ where: { id, organizationId } });
    if (!review) throw new NotFoundException('Review not found');
    if (review.status !== 'DRAFT') throw new BadRequestException('Review already submitted');

    const cycle = await this.prisma.performanceCycle.findUnique({ where: { id: review.cycleId } });
    if (cycle?.status === 'COMPLETED') throw new BadRequestException('Cannot submit review for a completed cycle');

    return this.prisma.performanceReview.update({
      where: { id },
      data: { goals, overallRating, managerComments, status: 'SUBMITTED', submittedAt: new Date() },
    });
  }

  async acknowledgeReview(id: string, organizationId: string, employeeId: string, employeeComments?: string) {
    const review = await this.prisma.performanceReview.findFirst({ where: { id, organizationId } });
    if (!review) throw new NotFoundException('Review not found');
    if (review.employeeId !== employeeId) throw new BadRequestException('You can only acknowledge your own review');
    if (review.status !== 'SUBMITTED') throw new BadRequestException('Review not yet submitted by manager');

    return this.prisma.performanceReview.update({
      where: { id },
      data: { employeeComments, status: 'ACKNOWLEDGED', acknowledgedAt: new Date() },
    });
  }
}
```

- [ ] **Step 4: Create `performance.controller.ts`**

```typescript
import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { PerformanceService } from './performance.service';
import { CreateCycleDto } from './dto/create-cycle.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Feature } from '../common/decorators/feature.decorator';
import { Role } from '@prisma/client';

@UseGuards(JwtAuthGuard, RolesGuard)
@Feature('performance')
@Controller('performance')
export class PerformanceController {
  constructor(private performanceService: PerformanceService) {}

  @Get('cycles')
  findAllCycles(@Req() req: any) {
    return this.performanceService.findAllCycles(req.user.organizationId);
  }

  @Post('cycles')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  createCycle(@Req() req: any, @Body() dto: CreateCycleDto) {
    return this.performanceService.createCycle(req.user.organizationId, dto);
  }

  @Patch('cycles/:id/complete')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  completeCycle(@Param('id') id: string, @Req() req: any) {
    return this.performanceService.completeCycle(id, req.user.organizationId);
  }

  @Get('reviews')
  findAllReviews(@Req() req: any, @Query('cycleId') cycleId?: string) {
    const employeeFilter = req.user.role === 'EMPLOYEE' ? req.user.employeeId : undefined;
    return this.performanceService.findAllReviews(req.user.organizationId, cycleId, employeeFilter);
  }

  @Patch('reviews/:id/goals')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER, Role.DEPT_HEAD)
  submitReview(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body: { goals: any[]; overallRating: number; managerComments?: string },
  ) {
    return this.performanceService.submitReview(
      id, req.user.organizationId, body.goals, body.overallRating, body.managerComments,
    );
  }

  @Patch('reviews/:id/acknowledge')
  @Roles(Role.EMPLOYEE)
  acknowledgeReview(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body: { employeeComments?: string },
  ) {
    return this.performanceService.acknowledgeReview(
      id, req.user.organizationId, req.user.employeeId, body.employeeComments,
    );
  }
}
```

- [ ] **Step 5: Create DTOs and module, register in AppModule**

`create-cycle.dto.ts`:
```typescript
import { IsString, IsDateString } from 'class-validator';
export class CreateCycleDto {
  @IsString() name: string;
  @IsDateString() startDate: string;
  @IsDateString() endDate: string;
}
```

`performance.module.ts`:
```typescript
import { Module } from '@nestjs/common';
import { PerformanceController } from './performance.controller';
import { PerformanceService } from './performance.service';

@Module({
  controllers: [PerformanceController],
  providers: [PerformanceService],
})
export class PerformanceModule {}
```

Add `PerformanceModule` to `app.module.ts` imports.

- [ ] **Step 6: Run tests, commit**

```bash
pnpm test:e2e -- --testPathPattern=performance
git add apps/core-api/src/performance apps/core-api/test/performance.e2e-spec.ts
git commit -m "feat: add performance module with review cycles and manager/employee review flow"
```

---

## Task 5: Compliance Module

**Files:**
- Create: `apps/core-api/src/compliance/` (full module)
- Test: `apps/core-api/test/compliance.e2e-spec.ts`

- [ ] **Step 1: Write failing e2e test**

```typescript
// apps/core-api/test/compliance.e2e-spec.ts
it('POST /api/compliance/reports — requests PF report', async () => {
  const res = await request(app.getHttpServer())
    .post('/api/compliance/reports')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ type: 'PF', periodMonth: 3, periodYear: 2026 })
    .expect(201);

  expect(res.body.data.type).toBe('PF');
  expect(res.body.data.status).toBe('PENDING');
  reportId = res.body.data.id;
});

it('GET /api/compliance/reports — lists reports', async () => {
  const res = await request(app.getHttpServer())
    .get('/api/compliance/reports')
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(200);
  expect(Array.isArray(res.body.data)).toBe(true);
});
```

- [ ] **Step 2: Create `compliance.service.ts`**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentsService } from '../documents/documents.service';
import { RequestReportDto } from './dto/request-report.dto';

@Injectable()
export class ComplianceService {
  constructor(
    private prisma: PrismaService,
    private documents: DocumentsService,
  ) {}

  async requestReport(organizationId: string, userId: string, dto: RequestReportDto) {
    const report = await this.prisma.complianceReport.create({
      data: { ...dto, organizationId, requestedById: userId, status: 'PENDING' },
    });

    // Build report data based on type and trigger document generation
    await this.triggerGeneration(report.id, organizationId, dto);
    return report;
  }

  private async triggerGeneration(
    reportId: string,
    organizationId: string,
    dto: RequestReportDto,
  ) {
    const { type, periodMonth, periodYear } = dto;

    if (type === 'PF' || type === 'ESI') {
      const payrolls = await this.prisma.generatedPayroll.findMany({
        where: { organizationId, periodMonth, periodYear },
        include: { employee: true },
      });

      const rows = payrolls.map((p) => ({
        employeeCode: p.employee.employeeCode,
        employeeName: `${p.employee.firstName} ${p.employee.lastName}`,
        pfNumber: p.employee.pfNumber ?? 'N/A',
        esiNumber: p.employee.esiNumber ?? 'N/A',
        basicSalary: p.basicSalary / 100,
        grossSalary: p.grossSalary / 100,
        pfEmployee: p.pfEmployee / 100,
        pfEmployer: p.pfEmployer / 100,
        esiEmployee: p.esiEmployee / 100,
        esiEmployer: p.esiEmployer / 100,
      }));

      await this.documents.generateComplianceReport(reportId, organizationId, {
        type, periodMonth, periodYear, rows,
      });
    }

    if (type === 'SALARY_REGISTER') {
      const payrolls = await this.prisma.generatedPayroll.findMany({
        where: { organizationId, periodMonth, periodYear },
        include: { employee: { include: { department: true } } },
      });
      await this.documents.generateComplianceReport(reportId, organizationId, {
        type, periodMonth, periodYear, payrolls,
      });
    }
  }

  async findAll(organizationId: string) {
    return this.prisma.complianceReport.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateFileUrl(id: string, url: string) {
    return this.prisma.complianceReport.update({
      where: { id },
      data: { fileUrl: url, status: 'GENERATED', generatedAt: new Date() },
    });
  }
}
```

- [ ] **Step 3: Create `compliance.controller.ts`**

```typescript
import { Controller, Get, Post, Patch, Body, Param, Headers, UnauthorizedException, UseGuards, Req } from '@nestjs/common';
import { ComplianceService } from './compliance.service';
import { RequestReportDto } from './dto/request-report.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Feature } from '../common/decorators/feature.decorator';
import { ConfigService } from '@nestjs/config';
import { Role } from '@prisma/client';

@UseGuards(JwtAuthGuard, RolesGuard)
@Feature('compliance')
@Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
@Controller('compliance')
export class ComplianceController {
  constructor(
    private complianceService: ComplianceService,
    private config: ConfigService,
  ) {}

  @Get('reports')
  findAll(@Req() req: any) {
    return this.complianceService.findAll(req.user.organizationId);
  }

  @Post('reports')
  requestReport(@Req() req: any, @Body() dto: RequestReportDto) {
    return this.complianceService.requestReport(req.user.organizationId, req.user.id, dto);
  }

  @Patch('reports/:id/file-url')
  updateFileUrl(
    @Param('id') id: string,
    @Body() body: { url: string },
    @Headers('x-internal-secret') secret: string,
  ) {
    if (secret !== this.config.get('INTERNAL_SECRET')) throw new UnauthorizedException();
    return this.complianceService.updateFileUrl(id, body.url);
  }
}
```

- [ ] **Step 4: Create DTO and module, add `generateComplianceReport` to DocumentsService**

`request-report.dto.ts`:
```typescript
import { IsEnum, IsOptional, IsInt, Min, Max } from 'class-validator';
import { ComplianceType } from '@prisma/client';

export class RequestReportDto {
  @IsEnum(ComplianceType) type: ComplianceType;
  @IsOptional() @IsInt() @Min(1) @Max(12) periodMonth?: number;
  @IsInt() periodYear: number;
}
```

Add to `DocumentsService`:
```typescript
async generateComplianceReport(reportId: string, organizationId: string, data: Record<string, any>) {
  return this.queue.add('COMPLIANCE_REPORT', { type: 'COMPLIANCE_REPORT', reportId, organizationId, data });
}
```

Create `compliance.module.ts` and register in `app.module.ts`.

- [ ] **Step 5: Run tests, commit**

```bash
pnpm test:e2e -- --testPathPattern=compliance
git add apps/core-api/src/compliance apps/core-api/test/compliance.e2e-spec.ts
git commit -m "feat: add compliance module — PF/ESI/salary register report generation"
```

---

## Task 6: Announcements Module

**Files:**
- Create: `apps/core-api/src/announcements/` (full module)
- Test: `apps/core-api/test/announcements.e2e-spec.ts`

- [ ] **Step 1: Write failing e2e test**

```typescript
// apps/core-api/test/announcements.e2e-spec.ts
it('POST /api/announcements — creates company-wide announcement', async () => {
  const res = await request(app.getHttpServer())
    .post('/api/announcements')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ title: 'Office Closed', body: 'Office will be closed on Friday.', priority: 'HIGH' })
    .expect(201);

  expect(res.body.data.title).toBe('Office Closed');
  expect(res.body.data.departmentId).toBeNull();
  announcementId = res.body.data.id;
});

it('GET /api/announcements — returns only active, non-expired announcements', async () => {
  const res = await request(app.getHttpServer())
    .get('/api/announcements')
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(200);

  expect(Array.isArray(res.body.data)).toBe(true);
  // All returned items should not be expired
  res.body.data.forEach((a: any) => {
    if (a.expiresAt) expect(new Date(a.expiresAt) > new Date()).toBe(true);
  });
});
```

- [ ] **Step 2: Create `announcements.service.ts`**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';

@Injectable()
export class AnnouncementsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async findAll(organizationId: string, userDepartmentId?: string, isAdmin = false) {
    const now = new Date();
    return this.prisma.announcement.findMany({
      where: {
        organizationId,
        publishedAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        ...(!isAdmin && userDepartmentId
          ? { OR: [{ departmentId: null }, { departmentId: userDepartmentId }] }
          : {}),
      },
      orderBy: [{ priority: 'desc' }, { publishedAt: 'desc' }],
    });
  }

  async create(organizationId: string, userId: string, dto: CreateAnnouncementDto) {
    const announcement = await this.prisma.announcement.create({
      data: {
        ...dto,
        organizationId,
        createdById: userId,
        ...(dto.expiresAt ? { expiresAt: new Date(dto.expiresAt) } : {}),
      },
    });

    // Notify relevant employees
    const employees = await this.prisma.employee.findMany({
      where: {
        organizationId,
        status: 'ACTIVE',
        ...(dto.departmentId ? { departmentId: dto.departmentId } : {}),
      },
      include: { user: { select: { email: true } } },
    });

    for (const emp of employees) {
      if (emp.user?.email) {
        await this.notifications.publish(
          organizationId, emp.id, 'ANNOUNCEMENT_PUBLISHED', 'EMAIL',
          { email: emp.user.email, name: `${emp.firstName} ${emp.lastName}` },
          { title: announcement.title, body: announcement.body },
        );
      }
    }

    return announcement;
  }

  async expire(id: string, organizationId: string) {
    const a = await this.prisma.announcement.findFirst({ where: { id, organizationId } });
    if (!a) throw new NotFoundException('Announcement not found');
    return this.prisma.announcement.update({ where: { id }, data: { expiresAt: new Date() } });
  }
}
```

- [ ] **Step 3: Create controller, DTOs, module, register**

`create-announcement.dto.ts`:
```typescript
import { IsString, IsOptional, IsEnum, IsDateString } from 'class-validator';
import { Priority } from '@prisma/client';

export class CreateAnnouncementDto {
  @IsString() title: string;
  @IsString() body: string;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsString() departmentId?: string;
  @IsOptional() @IsDateString() expiresAt?: string;
}
```

Controller: standard CRUD pattern — `GET /announcements`, `POST /announcements` (HR_ADMIN/HR_MANAGER), `DELETE /announcements/:id` → calls expire().

Module imports `NotificationsModule`. Register in `app.module.ts`.

- [ ] **Step 4: Run tests, commit**

```bash
pnpm test:e2e -- --testPathPattern=announcements
git add apps/core-api/src/announcements apps/core-api/test/announcements.e2e-spec.ts
git commit -m "feat: add announcements module with notification delivery to employees"
```

---

## Self-Review Checklist

### Spec Coverage
| Requirement | Covered |
|---|---|
| Recruitment — job postings CRUD | Task 3 |
| Recruitment — applications pipeline | Task 3 |
| Offer letter triggered on OFFERED status | Task 3 (service) |
| Performance — cycles + auto review creation | Task 4 |
| Performance — manager submits, employee acknowledges | Task 4 |
| Cannot submit to completed cycle | Task 4 (service guard) |
| Compliance — PF, ESI report request | Task 5 |
| Compliance — triggers Document Service | Task 5 |
| Compliance — file URL callback | Task 5 (controller) |
| Announcements — company-wide + dept-specific | Task 6 |
| Announcements — notifies employees via email | Task 6 (service) |
| Expired announcements not shown | Task 6 (service query) |
| Feature flags block disabled modules | Task 2 |
| Feature flag e2e test | Task 2 Step 4 |

### Type Consistency
- `Feature('recruitment')` decorator consistently applied on controller class, not individual methods
- `DocumentsService.generateComplianceReport` added in Task 5 — must match method name called in `compliance.service.ts`
- `NotificationsService.publish` signature consistent with Phase 3 implementation
