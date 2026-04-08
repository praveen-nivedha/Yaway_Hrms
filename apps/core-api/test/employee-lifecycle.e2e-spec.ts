import { randomUUID } from 'crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureTestApp } from './test-app';

describe('Employee Lifecycle (e2e smoke test)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let organizationId: string;
  let hrAdminToken: string;
  let employeeToken: string;
  let departmentId: string;
  let employeeId: string;
  let shiftTypeId: string;
  let payrollPolicyId: string;

  const runId = randomUUID().slice(0, 8);
  const internalSecret = process.env.INTERNAL_SECRET ?? 'ci-internal-secret';
  const organizationName = `Smoke Org ${runId}`;
  const hrAdminEmail = `hr-admin.${runId}@test.com`;
  const hrAdminPassword = 'Admin@123';
  const employeeEmail = `employee.${runId}@test.com`;
  const employeePassword = 'Employee@123';
  const departmentCode = `LC${runId}`.toUpperCase();
  const employeeCode = `LIFE${runId}`.toUpperCase();

  beforeAll(async () => {
    process.env.INTERNAL_SECRET = internalSecret;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = configureTestApp(moduleFixture.createNestApplication());
    await app.init();
    prisma = moduleFixture.get(PrismaService);
  });

  afterAll(async () => {
    if (organizationId) {
      await prisma.generatedPayroll.deleteMany({ where: { organizationId } });
      await prisma.employeeSalary.deleteMany({ where: { organizationId } });
      await prisma.payrollPolicy.deleteMany({ where: { organizationId } });
      await prisma.leaveBalance.deleteMany({ where: { organizationId } });
      await prisma.leaveRequest.deleteMany({ where: { organizationId } });
      await prisma.leaveType.deleteMany({ where: { organizationId } });
      await prisma.attendanceDay.deleteMany({ where: { organizationId } });
      await prisma.officeNetwork.deleteMany({ where: { organizationId } });
      await prisma.shiftAssignment.deleteMany({ where: { organizationId } });
      await prisma.shiftType.deleteMany({ where: { organizationId } });
      await prisma.notificationLog.deleteMany({ where: { organizationId } });
      await prisma.user.deleteMany({ where: { organizationId } });
      await prisma.employee.deleteMany({ where: { organizationId } });
      await prisma.department.deleteMany({ where: { organizationId } });
      await prisma.organization.deleteMany({ where: { id: organizationId } });
    }

    await app.close();
  });

  it('runs the onboarding to payroll smoke flow', async () => {
    const organizationRes = await request(app.getHttpServer())
      .post('/api/organizations')
      .set('X-Internal-Secret', internalSecret)
      .send({
        name: organizationName,
        timezone: 'Asia/Kolkata',
      })
      .expect(201);
    organizationId = organizationRes.body.data.id;

    const hrAdminRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('X-Internal-Secret', internalSecret)
      .send({
        email: hrAdminEmail,
        password: hrAdminPassword,
        role: 'HR_ADMIN',
        organizationId,
      })
      .expect(201);

    expect(hrAdminRes.body.data.email).toBe(hrAdminEmail);

    const hrLoginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: hrAdminEmail, password: hrAdminPassword })
      .expect(201);
    hrAdminToken = hrLoginRes.body.data.accessToken;

    const departmentRes = await request(app.getHttpServer())
      .post('/api/departments')
      .set('Authorization', `Bearer ${hrAdminToken}`)
      .send({
        name: `Lifecycle Dept ${runId}`,
        code: departmentCode,
      })
      .expect(201);
    departmentId = departmentRes.body.data.id;

    const employeeRes = await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${hrAdminToken}`)
      .send({
        firstName: 'Lifecycle',
        lastName: 'Employee',
        email: employeeEmail,
        employeeCode,
        departmentId,
        joiningDate: '2025-01-01',
        employmentType: 'FULL_TIME',
        attendanceMode: 'IP_WHITELIST',
        password: employeePassword,
      })
      .expect(201);
    employeeId = employeeRes.body.data.id;

    const employeeLoginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: employeeEmail, password: employeePassword })
      .expect(201);
    employeeToken = employeeLoginRes.body.data.accessToken;

    const shiftTypeRes = await request(app.getHttpServer())
      .post('/api/shifts/types')
      .set('Authorization', `Bearer ${hrAdminToken}`)
      .send({
        name: `Lifecycle Shift ${runId}`,
        startTime: '09:00',
        endTime: '18:00',
        totalHours: 9,
      })
      .expect(201);
    shiftTypeId = shiftTypeRes.body.data.id;

    await request(app.getHttpServer())
      .post('/api/shifts/assignments')
      .set('Authorization', `Bearer ${hrAdminToken}`)
      .send({
        shiftTypeId,
        employeeId,
        effectiveFrom: '2026-01-01',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/attendance/networks')
      .set('Authorization', `Bearer ${hrAdminToken}`)
      .send({
        label: `Smoke Network ${runId}`,
        ipRangeStart: '10.20.30.1',
        ipRangeEnd: '10.20.30.255',
      })
      .expect(201);

    const checkInRes = await request(app.getHttpServer())
      .post('/api/attendance/checkin')
      .set('Authorization', `Bearer ${employeeToken}`)
      .set('X-Forwarded-For', '10.20.30.40')
      .send({})
      .expect(201);
    expect(checkInRes.body.data.status).toBe('PRESENT');

    await request(app.getHttpServer())
      .post('/api/attendance/checkout')
      .set('Authorization', `Bearer ${employeeToken}`)
      .set('X-Forwarded-For', '10.20.30.40')
      .send({})
      .expect(201);

    const leaveTypeRes = await request(app.getHttpServer())
      .post('/api/leave/types')
      .set('Authorization', `Bearer ${hrAdminToken}`)
      .send({
        name: `Lifecycle Leave ${runId}`,
        code: `LF${runId.slice(0, 4)}`.toUpperCase(),
        isPaid: true,
        maxDaysPerYear: 12,
      })
      .expect(201);

    const currentYear = new Date().getFullYear();
    const leaveStart = new Date(Date.UTC(currentYear, 6, 1));
    while (leaveStart.getUTCDay() !== 1) {
      leaveStart.setUTCDate(leaveStart.getUTCDate() + 1);
    }
    const leaveEnd = new Date(leaveStart);
    leaveEnd.setUTCDate(leaveEnd.getUTCDate() + 1);
    const toDateString = (value: Date) => value.toISOString().slice(0, 10);

    const leaveRequestRes = await request(app.getHttpServer())
      .post('/api/leave/request')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        leaveTypeId: leaveTypeRes.body.data.id,
        startDate: toDateString(leaveStart),
        endDate: toDateString(leaveEnd),
        reason: 'Lifecycle smoke leave',
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/leave/requests/${leaveRequestRes.body.data.id}/approve`)
      .set('Authorization', `Bearer ${hrAdminToken}`)
      .expect(200);

    const payrollPolicyRes = await request(app.getHttpServer())
      .post('/api/payroll/policies')
      .set('Authorization', `Bearer ${hrAdminToken}`)
      .send({
        name: `Lifecycle Policy ${runId}`,
        rules: [
          {
            name: 'HRA',
            ruleType: 'ALLOWANCE',
            appliesTo: 'basic',
            isPercentage: true,
            value: 4000,
          },
        ],
      })
      .expect(201);
    payrollPolicyId = payrollPolicyRes.body.data.id;

    await request(app.getHttpServer())
      .post(`/api/payroll/salary/${employeeId}`)
      .set('Authorization', `Bearer ${hrAdminToken}`)
      .send({
        basicSalary: 3000000,
        grossSalary: 5000000,
        payrollPolicyId,
        tdsRegime: 'NEW',
        ptState: 'KA',
      })
      .expect(201);

    const payrollMonth = `${currentYear}-07`;

    const generatePayrollRes = await request(app.getHttpServer())
      .post('/api/payroll/generate')
      .query({ month: payrollMonth, employeeId })
      .set('Authorization', `Bearer ${hrAdminToken}`)
      .expect(201);

    expect(generatePayrollRes.body.data.employeeId).toBe(employeeId);
    expect(generatePayrollRes.body.data.netSalary).toBeGreaterThan(0);

    const generatedPayrollRes = await request(app.getHttpServer())
      .get(`/api/payroll/${employeeId}`)
      .query({ month: payrollMonth })
      .set('Authorization', `Bearer ${hrAdminToken}`)
      .expect(200);

    expect(generatedPayrollRes.body.data.employeeId).toBe(employeeId);
    expect(generatedPayrollRes.body.data.netSalary).toBeGreaterThan(0);

    const employeePayrollRes = await request(app.getHttpServer())
      .get('/api/payroll/my')
      .set('Authorization', `Bearer ${employeeToken}`)
      .expect(200);

    expect(
      employeePayrollRes.body.data.some(
        (item: { employeeId: string }) => item.employeeId === employeeId,
      ),
    ).toBe(true);
  });
});
