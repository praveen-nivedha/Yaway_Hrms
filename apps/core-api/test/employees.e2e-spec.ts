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
  let deptId: string;
  let employeeId: string;
  const runId = randomUUID().slice(0, 8);
  const departmentCode = `T${runId}`.toUpperCase();
  const employeeCode = `EMP${runId}`.toUpperCase();
  const employeeEmail = `raj.${runId}@test.com`;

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
    await prisma.user.deleteMany({ where: { email: employeeEmail } });
    await prisma.employee.deleteMany({
      where: { organizationId: 'default-org-id', employeeCode },
    });
    await prisma.department.deleteMany({
      where: { organizationId: 'default-org-id', code: departmentCode },
    });
    await app.close();
  });

  it('POST /api/employees — creates employee', async () => {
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
