import { randomUUID } from 'crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureTestApp } from './test-app';

describe('Shifts (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let employeeId: string;
  let departmentId: string;
  let shiftTypeId: string;
  let assignmentId: string;

  const runId = randomUUID().slice(0, 8);
  const departmentCode = `SF${runId}`.toUpperCase();
  const employeeCode = `SHIFT${runId}`.toUpperCase();
  const employeeEmail = `shift.${runId}@test.com`;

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

    const departmentRes = await request(app.getHttpServer())
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Shift Dept ${runId}`, code: departmentCode })
      .expect(201);
    departmentId = departmentRes.body.data.id;

    const employeeRes = await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Shift',
        lastName: 'Tester',
        email: employeeEmail,
        employeeCode,
        departmentId,
        joiningDate: '2025-01-01',
        employmentType: 'FULL_TIME',
        password: 'Employee@123',
      })
      .expect(201);
    employeeId = employeeRes.body.data.id;
  });

  afterAll(async () => {
    await prisma.shiftAssignment.deleteMany({
      where: { organizationId: 'default-org-id', employeeId },
    });
    await prisma.shiftAssignment.deleteMany({
      where: { organizationId: 'default-org-id', departmentId },
    });
    await prisma.shiftType.deleteMany({
      where: {
        organizationId: 'default-org-id',
        name: `General Shift ${runId}`,
      },
    });
    await prisma.user.deleteMany({ where: { email: employeeEmail } });
    await prisma.employee.deleteMany({
      where: { organizationId: 'default-org-id', employeeCode },
    });
    await prisma.department.deleteMany({
      where: { organizationId: 'default-org-id', code: departmentCode },
    });
    await app.close();
  });

  it('manages shift types and resolves employee shift assignments', async () => {
    const shiftTypeRes = await request(app.getHttpServer())
      .post('/api/shifts/types')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `General Shift ${runId}`,
        startTime: '09:00',
        endTime: '18:00',
        totalHours: 9,
      })
      .expect(201);
    shiftTypeId = shiftTypeRes.body.data.id;

    const typeListRes = await request(app.getHttpServer())
      .get('/api/shifts/types')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      typeListRes.body.data.some(
        (item: { id: string }) => item.id === shiftTypeId,
      ),
    ).toBe(true);

    const singleTypeRes = await request(app.getHttpServer())
      .get(`/api/shifts/types/${shiftTypeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(singleTypeRes.body.data.id).toBe(shiftTypeId);

    const typeUpdateRes = await request(app.getHttpServer())
      .patch(`/api/shifts/types/${shiftTypeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalHours: 8.5 })
      .expect(200);
    expect(typeUpdateRes.body.data.totalHours).toBe(8.5);

    const assignmentRes = await request(app.getHttpServer())
      .post('/api/shifts/assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        shiftTypeId,
        departmentId,
        effectiveFrom: '2026-01-01',
      })
      .expect(201);
    assignmentId = assignmentRes.body.data.id;

    const assignmentsRes = await request(app.getHttpServer())
      .get('/api/shifts/assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      assignmentsRes.body.data.some(
        (item: { id: string }) => item.id === assignmentId,
      ),
    ).toBe(true);

    const assignmentUpdateRes = await request(app.getHttpServer())
      .patch(`/api/shifts/assignments/${assignmentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ effectiveTo: '2026-12-31' })
      .expect(200);
    expect(assignmentUpdateRes.body.data.effectiveTo).toContain('2026-12-31');

    const employeeShiftRes = await request(app.getHttpServer())
      .get(`/api/shifts/employee/${employeeId}`)
      .query({ date: '2026-06-01' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(employeeShiftRes.body.data.shiftTypeId).toBe(shiftTypeId);

    await request(app.getHttpServer())
      .delete(`/api/shifts/assignments/${assignmentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/shifts/types/${shiftTypeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    assignmentId = '';
    shiftTypeId = '';
  });
});
