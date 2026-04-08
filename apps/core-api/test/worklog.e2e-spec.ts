import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureTestApp } from './test-app';

describe('Worklog (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let employeeToken: string;
  let employeeId: string;
  let worklogId: string;

  const runId = randomUUID().slice(0, 8);
  const departmentCode = `W${runId}`.toUpperCase();
  const employeeCode = `WL${runId}`.toUpperCase();
  const employeeEmail = `worklog.${runId}@test.com`;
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
      .send({ name: `Worklog Dept ${runId}`, code: departmentCode })
      .expect(201);

    const employeeRes = await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Worklog',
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
    await prisma.worklogEntry.deleteMany({ where: { employeeId } });
    await prisma.user.deleteMany({ where: { email: employeeEmail } });
    await prisma.employee.deleteMany({
      where: { organizationId: 'default-org-id', employeeCode },
    });
    await prisma.department.deleteMany({
      where: { organizationId: 'default-org-id', code: departmentCode },
    });
    await app.close();
  });

  it('POST /api/worklog creates entry in TODO status', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/worklog')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        taskType: 'FEATURE',
        title: 'Implement attendance module',
        date: '2026-04-03',
      })
      .expect(201);

    expect(res.body.data.status).toBe('TODO');
    worklogId = res.body.data.id;
  });

  it('GET /api/worklog lists worklogs for date', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/worklog')
      .set('Authorization', `Bearer ${employeeToken}`)
      .query({ date: '2026-04-03' })
      .expect(200);

    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('PATCH /api/worklog/:id updates title', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/worklog/${worklogId}`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ title: 'Attendance Module Phase 2' })
      .expect(200);

    expect(res.body.data.title).toBe('Attendance Module Phase 2');
  });

  it('PATCH /api/worklog/:id/start sets status to IN_PROGRESS', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/worklog/${worklogId}/start`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .expect(200);

    expect(res.body.data.status).toBe('IN_PROGRESS');
    expect(res.body.data.startTime).toBeTruthy();
  });

  it('PATCH /api/worklog/:id/complete sets status to DONE', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/worklog/${worklogId}/complete`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .expect(200);

    expect(res.body.data.status).toBe('DONE');
    expect(res.body.data.durationMinutes).toBeGreaterThanOrEqual(0);
  });

  it('DELETE /api/worklog/:id removes entry', async () => {
    await request(app.getHttpServer())
      .delete(`/api/worklog/${worklogId}`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .expect(200);
  });
});
