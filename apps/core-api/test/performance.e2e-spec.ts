import { randomUUID } from 'crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureTestApp } from './test-app';

describe('Performance (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let employeeToken: string;
  let employeeId: string;
  let cycleId: string;
  let reviewId: string;

  const runId = randomUUID().slice(0, 8);
  const departmentCode = `PF${runId}`.toUpperCase();
  const employeeCode = `PERF${runId}`.toUpperCase();
  const employeeEmail = `performance.${runId}@test.com`;
  const employeePassword = 'Employee@123';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = configureTestApp(moduleFixture.createNestApplication());
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@yaway.tech', password: 'Admin@123' })
      .expect(201);

    adminToken = loginRes.body.data.accessToken;

    const deptRes = await request(app.getHttpServer())
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Performance Dept ${runId}`, code: departmentCode })
      .expect(201);

    const employeeRes = await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Performance',
        lastName: 'Tester',
        email: employeeEmail,
        employeeCode,
        departmentId: deptRes.body.data.id,
        joiningDate: '2025-01-01',
        employmentType: 'FULL_TIME',
        password: employeePassword,
      })
      .expect(201);

    employeeId = employeeRes.body.data.id;

    const employeeLoginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: employeeEmail, password: employeePassword })
      .expect(201);

    employeeToken = employeeLoginRes.body.data.accessToken;
  });

  afterAll(async () => {
    if (cycleId) {
      await prisma.performanceReview.deleteMany({ where: { cycleId } });
      await prisma.performanceCycle.deleteMany({ where: { id: cycleId } });
    }
    await prisma.user.deleteMany({ where: { email: employeeEmail } });
    await prisma.employee.deleteMany({
      where: { organizationId: 'default-org-id', employeeCode },
    });
    await prisma.department.deleteMany({
      where: { organizationId: 'default-org-id', code: departmentCode },
    });
    await app.close();
  });

  it('creates a cycle, submits a review, and acknowledges it', async () => {
    const cycleRes = await request(app.getHttpServer())
      .post('/api/performance/cycles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Q2 ${runId}`,
        startDate: '2026-04-01',
        endDate: '2026-06-30',
      })
      .expect(201);

    cycleId = cycleRes.body.data.id;

    const reviewListRes = await request(app.getHttpServer())
      .get('/api/performance/reviews')
      .query({ cycleId })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const review = reviewListRes.body.data.find(
      (item: { employeeId: string }) => item.employeeId === employeeId,
    );
    expect(review).toBeTruthy();
    reviewId = review.id;

    const submitRes = await request(app.getHttpServer())
      .patch(`/api/performance/reviews/${reviewId}/goals`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        goals: [{ title: 'Delivery', rating: 4, comment: 'Consistent output' }],
        overallRating: 4,
        managerComments: 'Strong quarter',
      })
      .expect(200);

    expect(submitRes.body.data.status).toBe('SUBMITTED');

    const acknowledgeRes = await request(app.getHttpServer())
      .patch(`/api/performance/reviews/${reviewId}/acknowledge`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ employeeComments: 'Reviewed and acknowledged.' })
      .expect(200);

    expect(acknowledgeRes.body.data.status).toBe('ACKNOWLEDGED');
  });
});
