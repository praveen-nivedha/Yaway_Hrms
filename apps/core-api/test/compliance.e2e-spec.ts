import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureTestApp } from './test-app';

describe('Compliance (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let reportId: string;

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
  });

  afterAll(async () => {
    await prisma.complianceReport.deleteMany({
      where: {
        organizationId: 'default-org-id',
        periodYear: 2099,
        periodMonth: 4,
      },
    });
    await app.close();
  });

  it('creates and lists compliance reports', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/compliance/reports')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ type: 'SALARY_REGISTER', periodMonth: 4, periodYear: 2099 })
      .expect(201);

    expect(createRes.body.data.type).toBe('SALARY_REGISTER');
    reportId = createRes.body.data.id;

    const listRes = await request(app.getHttpServer())
      .get('/api/compliance/reports')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(
      listRes.body.data.some((item: { id: string }) => item.id === reportId),
    ).toBe(true);
  });
});
