import { randomUUID } from 'crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureTestApp } from './test-app';

describe('Leave (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let employeeToken: string;
  let employeeId: string;
  let leaveTypeId: string;
  let leaveRequestId: string;
  let holidayId: string;
  let originalWorkweek: Array<{ dayOfWeek: number; isWorkday: boolean }>;

  const runId = randomUUID().slice(0, 8);
  const departmentCode = `LV${runId}`.toUpperCase();
  const employeeCode = `LEAVE${runId}`.toUpperCase();
  const employeeEmail = `leave.${runId}@test.com`;
  const employeePassword = 'Employee@123';
  const leaveCode = `CL${runId.slice(0, 4)}`.toUpperCase();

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

    originalWorkweek = await prisma.workweekPolicy.findMany({
      where: { organizationId: 'default-org-id' },
      select: { dayOfWeek: true, isWorkday: true },
      orderBy: { dayOfWeek: 'asc' },
    });

    const departmentRes = await request(app.getHttpServer())
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Leave Dept ${runId}`, code: departmentCode })
      .expect(201);

    const employeeRes = await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Leave',
        lastName: 'Tester',
        email: employeeEmail,
        employeeCode,
        departmentId: departmentRes.body.data.id,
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
    await prisma.attendanceDay.deleteMany({ where: { employeeId } });
    await prisma.leaveBalance.deleteMany({ where: { employeeId } });
    await prisma.leaveRequest.deleteMany({ where: { employeeId } });
    await prisma.holiday.deleteMany({
      where: {
        organizationId: 'default-org-id',
        name: `Founders Day ${runId}`,
      },
    });
    await prisma.leaveType.deleteMany({
      where: { organizationId: 'default-org-id', code: leaveCode },
    });
    await prisma.workweekPolicy.deleteMany({
      where: { organizationId: 'default-org-id' },
    });
    if (originalWorkweek.length > 0) {
      await prisma.workweekPolicy.createMany({
        data: originalWorkweek.map((day) => ({
          organizationId: 'default-org-id',
          dayOfWeek: day.dayOfWeek,
          isWorkday: day.isWorkday,
        })),
      });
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

  it('manages leave policy entities', async () => {
    const leaveTypeRes = await request(app.getHttpServer())
      .post('/api/leave/types')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Casual Leave ${runId}`,
        code: leaveCode,
        isPaid: true,
        maxDaysPerYear: 12,
      })
      .expect(201);
    leaveTypeId = leaveTypeRes.body.data.id;

    const typeListRes = await request(app.getHttpServer())
      .get('/api/leave/types')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      typeListRes.body.data.some(
        (item: { id: string }) => item.id === leaveTypeId,
      ),
    ).toBe(true);

    const leaveTypeUpdateRes = await request(app.getHttpServer())
      .patch(`/api/leave/types/${leaveTypeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ maxDaysPerYear: 15 })
      .expect(200);
    expect(leaveTypeUpdateRes.body.data.maxDaysPerYear).toBe(15);

    const holidayRes = await request(app.getHttpServer())
      .post('/api/leave/holidays')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Founders Day ${runId}`,
        date: '2099-12-25',
      })
      .expect(201);
    holidayId = holidayRes.body.data.id;

    const holidayListRes = await request(app.getHttpServer())
      .get('/api/leave/holidays')
      .query({ year: 2099 })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      holidayListRes.body.data.some(
        (item: { id: string }) => item.id === holidayId,
      ),
    ).toBe(true);

    const workweekRes = await request(app.getHttpServer())
      .put('/api/leave/workweek')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        days: [
          { dayOfWeek: 0, isWorkday: false },
          { dayOfWeek: 1, isWorkday: true },
          { dayOfWeek: 2, isWorkday: true },
          { dayOfWeek: 3, isWorkday: true },
          { dayOfWeek: 4, isWorkday: true },
          { dayOfWeek: 5, isWorkday: true },
          { dayOfWeek: 6, isWorkday: false },
        ],
      })
      .expect(200);

    expect(workweekRes.body.data).toHaveLength(7);
  });

  it('submits, approves, and reflects leave balances', async () => {
    const currentYear = new Date().getFullYear();
    const startDate = new Date(Date.UTC(currentYear, 5, 1));
    while (startDate.getUTCDay() !== 1) {
      startDate.setUTCDate(startDate.getUTCDate() + 1);
    }
    const endDate = new Date(startDate);
    endDate.setUTCDate(endDate.getUTCDate() + 1);
    const toDateString = (value: Date) => value.toISOString().slice(0, 10);

    const leaveRequestRes = await request(app.getHttpServer())
      .post('/api/leave/request')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        leaveTypeId,
        startDate: toDateString(startDate),
        endDate: toDateString(endDate),
        reason: 'Family travel',
      })
      .expect(201);

    leaveRequestId = leaveRequestRes.body.data.id;
    expect(leaveRequestRes.body.data.status).toBe('PENDING');

    const employeeRequestsRes = await request(app.getHttpServer())
      .get('/api/leave/requests')
      .set('Authorization', `Bearer ${employeeToken}`)
      .expect(200);
    expect(
      employeeRequestsRes.body.data.some(
        (item: { id: string }) => item.id === leaveRequestId,
      ),
    ).toBe(true);

    const approveRes = await request(app.getHttpServer())
      .patch(`/api/leave/requests/${leaveRequestId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(approveRes.body.data.status).toBe('APPROVED');

    const balancesRes = await request(app.getHttpServer())
      .get('/api/leave/balances')
      .set('Authorization', `Bearer ${employeeToken}`)
      .expect(200);

    const balance = balancesRes.body.data.find(
      (item: { leaveTypeId: string }) => item.leaveTypeId === leaveTypeId,
    );
    expect(balance).toBeTruthy();
    expect(balance.used).toBeGreaterThan(0);
  });
});
