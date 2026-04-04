import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Payroll (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let policyId: string;
  let employeeId: string;
  let generatedPayrollId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@yaway.tech', password: 'Admin@123' });
    adminToken = res.body.data.accessToken;

    const deptRes = await request(app.getHttpServer())
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Payroll Dept', code: 'PAY' });

    const empRes = await request(app.getHttpServer())
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Payroll',
        lastName: 'Tester',
        employeeCode: 'EMP-PAY-01',
        departmentId: deptRes.body.data.id,
        designation: 'Engineer',
        dateOfJoining: '2025-01-01',
        attendanceMode: 'IP_WHITELIST',
      });
    employeeId = empRes.body.data.id;
  });

  afterAll(() => app.close());

  it('POST /api/payroll/policies — creates a payroll policy with rules', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/payroll/policies')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Standard Policy',
        rules: [
          { name: 'HRA', ruleType: 'ALLOWANCE', appliesTo: 'basic', isPercentage: true, value: 4000 },
          { name: 'Medical Allowance', ruleType: 'ALLOWANCE', appliesTo: 'fixed', isPercentage: false, value: 125000 },
        ],
      })
      .expect(201);

    expect(res.body.data.name).toBe('Standard Policy');
    expect(res.body.data.rules).toHaveLength(2);
    policyId = res.body.data.id;
  });

  it('GET /api/payroll/policies — lists policies', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/payroll/policies')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('GET /api/payroll/policies/:id — gets policy with rules', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/payroll/policies/${policyId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(res.body.data.rules).toHaveLength(2);
  });

  it('POST /api/payroll/salary/:employeeId — sets employee salary', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/payroll/salary/${employeeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        basicSalary: 3000000,
        grossSalary: 5000000,
        payrollPolicyId: policyId,
        tdsRegime: 'NEW',
        ptState: 'MH',
      })
      .expect(201);

    expect(res.body.data.basicSalary).toBe(3000000);
    expect(res.body.data.ptState).toBe('MH');
  });

  it('GET /api/payroll/salary/:employeeId — gets employee salary', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/payroll/salary/${employeeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(res.body.data.basicSalary).toBe(3000000);
    expect(res.body.data.grossSalary).toBe(5000000);
  });
});
