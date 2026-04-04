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
