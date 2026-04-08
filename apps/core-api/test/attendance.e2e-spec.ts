import { randomUUID } from 'crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureTestApp } from './test-app';

describe('Attendance (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let ipEmployeeToken: string;
  let geoEmployeeToken: string;
  let kioskEmployeeToken: string;
  let ipEmployeeId: string;
  let geoEmployeeId: string;
  let kioskEmployeeId: string;
  let departmentId: string;
  let networkId: string;
  let locationId: string;
  let kioskId: string;
  let kioskSession: {
    sessionId: string;
    sessionSecret: string;
    clientDeviceId: string;
  } | null = null;

  const runId = randomUUID().slice(0, 8);
  const departmentCode = `AT${runId}`.toUpperCase();
  const ipEmployeeCode = `ATT${runId}`.toUpperCase();
  const geoEmployeeCode = `ATG${runId}`.toUpperCase();
  const kioskEmployeeCode = `ATK${runId}`.toUpperCase();
  const ipEmployeeEmail = `attendance.${runId}@test.com`;
  const geoEmployeeEmail = `attendance.geo.${runId}@test.com`;
  const kioskEmployeeEmail = `attendance.kiosk.${runId}@test.com`;
  const employeePassword = 'Employee@123';
  const kioskToken = `kiosk-${runId}`;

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
      .send({ name: `Attendance Dept ${runId}`, code: departmentCode })
      .expect(201);
    departmentId = departmentRes.body.data.id;

    const ipEmployeeRes = await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Attendance',
        lastName: 'IP Tester',
        email: ipEmployeeEmail,
        employeeCode: ipEmployeeCode,
        departmentId,
        joiningDate: '2025-01-01',
        employmentType: 'FULL_TIME',
        attendanceMode: 'IP_WHITELIST',
        password: employeePassword,
      })
      .expect(201);
    ipEmployeeId = ipEmployeeRes.body.data.id;

    const geoEmployeeRes = await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Attendance',
        lastName: 'Geo Tester',
        email: geoEmployeeEmail,
        employeeCode: geoEmployeeCode,
        departmentId,
        joiningDate: '2025-01-01',
        employmentType: 'FULL_TIME',
        attendanceMode: 'GEO_FENCE',
        password: employeePassword,
      })
      .expect(201);
    geoEmployeeId = geoEmployeeRes.body.data.id;

    const kioskEmployeeRes = await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Attendance',
        lastName: 'Kiosk Tester',
        email: kioskEmployeeEmail,
        employeeCode: kioskEmployeeCode,
        departmentId,
        joiningDate: '2025-01-01',
        employmentType: 'FULL_TIME',
        attendanceMode: 'IP_WHITELIST',
        password: employeePassword,
      })
      .expect(201);
    kioskEmployeeId = kioskEmployeeRes.body.data.id;

    await prisma.employee.update({
      where: { id: kioskEmployeeId },
      data: {
        attendanceMode: 'KIOSK',
        faceEncoding: 'test-face-encoding',
      },
    });

    const ipEmployeeLoginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: ipEmployeeEmail, password: employeePassword })
      .expect(201);
    ipEmployeeToken = ipEmployeeLoginRes.body.data.accessToken;

    const geoEmployeeLoginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: geoEmployeeEmail, password: employeePassword })
      .expect(201);
    geoEmployeeToken = geoEmployeeLoginRes.body.data.accessToken;

    const kioskEmployeeLoginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: kioskEmployeeEmail, password: employeePassword })
      .expect(201);
    kioskEmployeeToken = kioskEmployeeLoginRes.body.data.accessToken;
  });

  afterAll(async () => {
    await prisma.attendanceDay.deleteMany({
      where: {
        employeeId: {
          in: [ipEmployeeId, geoEmployeeId, kioskEmployeeId].filter(Boolean),
        },
      },
    });
    await prisma.kioskSession.deleteMany({
      where: {
        organizationId: 'default-org-id',
        clientDeviceId: kioskSession?.clientDeviceId,
      },
    });
    await prisma.kioskDevice.deleteMany({
      where: { organizationId: 'default-org-id', deviceToken: kioskToken },
    });
    await prisma.officeLocation.deleteMany({
      where: { organizationId: 'default-org-id', label: `HQ ${runId}` },
    });
    await prisma.officeNetwork.deleteMany({
      where: {
        organizationId: 'default-org-id',
        label: `Head Office ${runId}`,
      },
    });
    await prisma.user.deleteMany({
      where: {
        email: { in: [ipEmployeeEmail, geoEmployeeEmail, kioskEmployeeEmail] },
      },
    });
    await prisma.employee.deleteMany({
      where: {
        organizationId: 'default-org-id',
        employeeCode: {
          in: [ipEmployeeCode, geoEmployeeCode, kioskEmployeeCode],
        },
      },
    });
    await prisma.department.deleteMany({
      where: { organizationId: 'default-org-id', code: departmentCode },
    });
    await app.close();
  });

  it('manages attendance configuration entities', async () => {
    const networkRes = await request(app.getHttpServer())
      .post('/api/attendance/networks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        label: `Head Office ${runId}`,
        ipRangeStart: '10.10.10.1',
        ipRangeEnd: '10.10.10.255',
      })
      .expect(201);
    networkId = networkRes.body.data.id;

    const locationRes = await request(app.getHttpServer())
      .post('/api/attendance/locations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        label: `HQ ${runId}`,
        latitude: 12.9716,
        longitude: 77.5946,
        radiusMeters: 150,
      })
      .expect(201);
    locationId = locationRes.body.data.id;

    const kioskRes = await request(app.getHttpServer())
      .post('/api/attendance/kiosks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        label: `Front Desk ${runId}`,
        deviceToken: kioskToken,
      })
      .expect(201);
    kioskId = kioskRes.body.data.id;

    const networksListRes = await request(app.getHttpServer())
      .get('/api/attendance/networks')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      networksListRes.body.data.some(
        (item: { id: string }) => item.id === networkId,
      ),
    ).toBe(true);

    const locationsListRes = await request(app.getHttpServer())
      .get('/api/attendance/locations')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      locationsListRes.body.data.some(
        (item: { id: string }) => item.id === locationId,
      ),
    ).toBe(true);

    const kiosksListRes = await request(app.getHttpServer())
      .get('/api/attendance/kiosks')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      kiosksListRes.body.data.some(
        (item: { id: string }) => item.id === kioskId,
      ),
    ).toBe(true);

    const networkUpdateRes = await request(app.getHttpServer())
      .patch(`/api/attendance/networks/${networkId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true })
      .expect(200);
    expect(networkUpdateRes.body.data.isActive).toBe(true);

    const locationUpdateRes = await request(app.getHttpServer())
      .patch(`/api/attendance/locations/${locationId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ radiusMeters: 250 })
      .expect(200);
    expect(locationUpdateRes.body.data.radiusMeters).toBe(250);

    const kioskUpdateRes = await request(app.getHttpServer())
      .patch(`/api/attendance/kiosks/${kioskId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true })
      .expect(200);
    expect(kioskUpdateRes.body.data.isActive).toBe(true);
  });

  it('allows an employee to check in, check out, and view monthly attendance', async () => {
    const checkInRes = await request(app.getHttpServer())
      .post('/api/attendance/checkin')
      .set('Authorization', `Bearer ${ipEmployeeToken}`)
      .set('X-Forwarded-For', '10.10.10.20')
      .send({})
      .expect(201);

    expect(checkInRes.body.data.status).toBe('PRESENT');
    expect(checkInRes.body.data.checkInMode).toBe('IP_WHITELIST');

    const todayRes = await request(app.getHttpServer())
      .get('/api/attendance/today')
      .set('Authorization', `Bearer ${ipEmployeeToken}`)
      .expect(200);

    expect(todayRes.body.data.employeeId).toBe(ipEmployeeId);

    const checkOutRes = await request(app.getHttpServer())
      .post('/api/attendance/checkout')
      .set('Authorization', `Bearer ${ipEmployeeToken}`)
      .set('X-Forwarded-For', '10.10.10.20')
      .send({})
      .expect(201);

    expect(checkOutRes.body.data.checkOut).toBeTruthy();

    const month = new Date();
    const monthLabel = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;

    const monthRes = await request(app.getHttpServer())
      .get('/api/attendance/month')
      .query({ month: monthLabel })
      .set('Authorization', `Bearer ${ipEmployeeToken}`)
      .expect(200);

    expect(Array.isArray(monthRes.body.data)).toBe(true);
    expect(
      monthRes.body.data.some(
        (item: { employeeId: string }) => item.employeeId === ipEmployeeId,
      ),
    ).toBe(true);
  });

  it('allows geo-fence check-in when coordinates are within a configured location', async () => {
    const checkInRes = await request(app.getHttpServer())
      .post('/api/attendance/checkin')
      .set('Authorization', `Bearer ${geoEmployeeToken}`)
      .send({
        lat: 12.9716,
        lng: 77.5946,
      })
      .expect(201);

    expect(checkInRes.body.data.status).toBe('PRESENT');
    expect(checkInRes.body.data.checkInMode).toBe('GEO_FENCE');

    const todayRes = await request(app.getHttpServer())
      .get('/api/attendance/today')
      .set('Authorization', `Bearer ${geoEmployeeToken}`)
      .expect(200);

    expect(todayRes.body.data.employeeId).toBe(geoEmployeeId);
  });

  it('requires shared kiosk endpoints for kiosk-mode employees', async () => {
    await request(app.getHttpServer())
      .post('/api/attendance/checkin')
      .set('Authorization', `Bearer ${kioskEmployeeToken}`)
      .send({
        deviceToken: kioskToken,
      })
      .expect(403);

    const activateRes = await request(app.getHttpServer())
      .post('/api/attendance/kiosk/activate')
      .send({
        deviceToken: kioskToken,
        clientDeviceId: 'android-kiosk-1',
        clientLabel: 'Front Desk Tablet',
      })
      .expect(201);

    expect(activateRes.body.data.label).toContain('Front Desk');
    expect(activateRes.body.data.sessionId).toBeTruthy();
    expect(activateRes.body.data.sessionSecret).toBeTruthy();

    kioskSession = {
      sessionId: activateRes.body.data.sessionId,
      sessionSecret: activateRes.body.data.sessionSecret,
      clientDeviceId: activateRes.body.data.clientDeviceId,
    };

    const statusRes = await request(app.getHttpServer())
      .post('/api/attendance/kiosk/status')
      .send(kioskSession)
      .expect(201);

    expect(statusRes.body.data.label).toContain('Front Desk');

    const employeeRes = await request(app.getHttpServer())
      .post('/api/attendance/kiosk/employee')
      .send({
        ...kioskSession,
        employeeCode: kioskEmployeeCode,
      })
      .expect(201);

    expect(employeeRes.body.data.kioskReady).toBe(true);
    expect(employeeRes.body.data.guidance).toContain('Ready');
  });
});
