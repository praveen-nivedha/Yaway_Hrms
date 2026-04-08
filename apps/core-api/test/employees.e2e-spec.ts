import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureTestApp } from './test-app';

describe('Employees (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let employeeToken: string;
  let deptId: string;
  let employeeId: string;
  const runId = randomUUID().slice(0, 8);
  const departmentCode = `T${runId}`.toUpperCase();
  const employeeCode = `EMP${runId}`.toUpperCase();
  const employeeEmail = `raj.${runId}@test.com`;
  const onboardCode = `ONB${runId}`.toUpperCase();
  const onboardEmail = `onboard.${runId}@test.com`;
  const blockedKioskCode = `KB${runId}`.toUpperCase();
  const blockedKioskEmail = `blocked.${runId}@test.com`;
  const reassignmentCode = `MGR${runId}`.toUpperCase();
  const reassignmentEmail = `manager.${runId}@test.com`;
  const reportCode = `RPT${runId}`.toUpperCase();
  const reportEmail = `report.${runId}@test.com`;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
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
      .send({ name: `Test Dept ${runId}`, code: departmentCode })
      .expect(201);
    deptId = deptRes.body.data.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [
            employeeEmail,
            onboardEmail,
            blockedKioskEmail,
            reassignmentEmail,
            reportEmail,
          ],
        },
      },
    });
    await prisma.employeeSeparation.deleteMany({
      where: {
        organizationId: 'default-org-id',
        employee: {
          employeeCode: {
            in: [
              employeeCode,
              onboardCode,
              blockedKioskCode,
              reassignmentCode,
              reportCode,
            ],
          },
        },
      },
    });
    await prisma.employee.deleteMany({
      where: {
        organizationId: 'default-org-id',
        employeeCode: {
          in: [
            employeeCode,
            onboardCode,
            blockedKioskCode,
            reassignmentCode,
            reportCode,
          ],
        },
      },
    });
    await prisma.department.deleteMany({
      where: { organizationId: 'default-org-id', code: departmentCode },
    });
    await app.close();
  });

  it('creates an employee', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Raj',
        lastName: 'Kumar',
        email: employeeEmail,
        employeeCode,
        departmentId: deptId,
        joiningDate: '2024-01-15',
        employmentType: 'FULL_TIME',
        password: 'Employee@123',
      })
      .expect(201);

    expect(res.body.data.firstName).toBe('Raj');
    expect(res.body.data.employeeCode).toBe(employeeCode);
    employeeId = res.body.data.id;

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: employeeEmail, password: 'Employee@123' })
      .expect(201);
    employeeToken = loginRes.body.data.accessToken;
  });

  it('onboards a non-kiosk employee through the wizard endpoint', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/employees/onboard')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Onboard',
        lastName: 'Employee',
        email: onboardEmail,
        employeeCode: onboardCode,
        departmentId: deptId,
        joiningDate: '2024-01-20',
        attendanceMode: 'GEO_FENCE',
        employmentType: 'FULL_TIME',
        password: 'Employee@123',
      })
      .expect(201);

    expect(res.body.data.employeeCode).toBe(onboardCode);
    expect(res.body.data.attendanceMode).toBe('GEO_FENCE');
  });

  it('rejects kiosk onboarding without a face image on the wizard endpoint', async () => {
    await request(app.getHttpServer())
      .post('/api/employees/onboard')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Kiosk',
        lastName: 'Missing Face',
        email: blockedKioskEmail,
        employeeCode: blockedKioskCode,
        departmentId: deptId,
        joiningDate: '2024-01-15',
        attendanceMode: 'KIOSK',
        employmentType: 'FULL_TIME',
        password: 'Employee@123',
      })
      .expect(400);
  });

  it('rejects kiosk assignment before face registration on create', async () => {
    await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Kiosk',
        lastName: 'Blocked',
        email: blockedKioskEmail,
        employeeCode: blockedKioskCode,
        departmentId: deptId,
        joiningDate: '2024-01-15',
        attendanceMode: 'KIOSK',
        employmentType: 'FULL_TIME',
        password: 'Employee@123',
      })
      .expect(400);
  });

  it('lists employees', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('gets a single employee', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/employees/${employeeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.data.id).toBe(employeeId);
  });

  it('updates employee details', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/employees/${employeeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ phone: '9876543210' })
      .expect(200);

    expect(res.body.data.phone).toBe('9876543210');
  });

  it('rejects switching to kiosk before face registration on update', async () => {
    await request(app.getHttpServer())
      .patch(`/api/employees/${employeeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ attendanceMode: 'KIOSK' })
      .expect(400);
  });

  it('filters employees by status', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/employees')
      .query({ status: 'ACTIVE' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(
      res.body.data.some((employee: { id: string }) => employee.id === employeeId),
    ).toBe(true);
    expect(
      res.body.data.every((employee: { status: string }) => employee.status === 'ACTIVE'),
    ).toBe(true);
  });

  it('requires the dedicated offboarding flow for termination statuses', async () => {
    await request(app.getHttpServer())
      .patch(`/api/employees/${employeeId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'TERMINATED', reason: 'Contract ended' })
      .expect(400);
  });

  it('offboards a terminated employee, reassigns reports, and disables access', async () => {
    const reassignmentRes = await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Reassign',
        lastName: 'Manager',
        email: reassignmentEmail,
        employeeCode: reassignmentCode,
        departmentId: deptId,
        joiningDate: '2024-01-15',
        employmentType: 'FULL_TIME',
        password: 'Employee@123',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Direct',
        lastName: 'Report',
        email: reportEmail,
        employeeCode: reportCode,
        departmentId: deptId,
        joiningDate: '2024-01-16',
        employmentType: 'FULL_TIME',
        managerId: employeeId,
        password: 'Employee@123',
      })
      .expect(201);

    const offboardingRes = await request(app.getHttpServer())
      .get(`/api/employees/${employeeId}/offboarding`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(offboardingRes.body.data.directReports).toHaveLength(1);

    const statusRes = await request(app.getHttpServer())
      .post(`/api/employees/${employeeId}/offboarding`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'TERMINATED',
        effectiveDate: '2026-04-08',
        lastWorkingDate: '2026-04-08',
        reason: 'Contract ended',
        settlementStatus: 'IN_PROGRESS',
        assetsReturned: true,
        reassignReportsToEmployeeId: reassignmentRes.body.data.id,
      })
      .expect(201);

    expect(statusRes.body.data.employee.status).toBe('TERMINATED');
    expect(statusRes.body.data.employee.user.isActive).toBe(false);
    expect(statusRes.body.data.separation.type).toBe('TERMINATED');

    const reassignedReport = await prisma.employee.findFirst({
      where: {
        organizationId: 'default-org-id',
        employeeCode: reportCode,
      },
      select: { managerId: true },
    });
    expect(reassignedReport?.managerId).toBe(reassignmentRes.body.data.id);

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${employeeToken}`)
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: employeeEmail, password: 'Employee@123' })
      .expect(401);
  });

  it('lists separation records and allows reinstatement through the dedicated flow', async () => {
    const separationsRes = await request(app.getHttpServer())
      .get('/api/employees/offboarding/records')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(
      separationsRes.body.data.some(
        (record: { employee: { id: string }; type: string }) =>
          record.employee.id === employeeId && record.type === 'TERMINATED',
      ),
    ).toBe(true);

    const reinstateRes = await request(app.getHttpServer())
      .post(`/api/employees/${employeeId}/reinstate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        reason: 'Approved to rejoin after contract renewal',
        effectiveDate: '2026-04-09',
      })
      .expect(201);

    expect(reinstateRes.body.data.status).toBe('ACTIVE');
    expect(reinstateRes.body.data.user.isActive).toBe(true);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: employeeEmail, password: 'Employee@123' })
      .expect(201);
  });
});
