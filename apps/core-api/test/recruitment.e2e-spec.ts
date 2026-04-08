import { randomUUID } from 'crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureTestApp } from './test-app';

describe('Recruitment (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let postingId: string;
  let applicationId: string;

  const runId = randomUUID().slice(0, 8);
  const departmentCode = `RC${runId}`.toUpperCase();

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
    await prisma.jobApplication.deleteMany({
      where: {
        organizationId: 'default-org-id',
        email: `candidate.${runId}@test.com`,
      },
    });
    await prisma.jobPosting.deleteMany({
      where: {
        organizationId: 'default-org-id',
        title: `Backend Engineer ${runId}`,
      },
    });
    await prisma.department.deleteMany({
      where: { organizationId: 'default-org-id', code: departmentCode },
    });
    await app.close();
  });

  it('creates a posting, adds an application, and updates its status', async () => {
    const deptRes = await request(app.getHttpServer())
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Recruitment Dept ${runId}`, code: departmentCode })
      .expect(201);

    const postingRes = await request(app.getHttpServer())
      .post('/api/recruitment/postings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: `Backend Engineer ${runId}`,
        description: 'Build internal HRMS systems.',
        requirements: 'NestJS, Prisma, PostgreSQL',
        departmentId: deptRes.body.data.id,
        salaryMin: 1200000,
        salaryMax: 1800000,
        closingDate: '2099-12-31',
      })
      .expect(201);

    postingId = postingRes.body.data.id;

    const listPostingsRes = await request(app.getHttpServer())
      .get('/api/recruitment/postings')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(
      listPostingsRes.body.data.some(
        (item: { id: string }) => item.id === postingId,
      ),
    ).toBe(true);

    const applicationRes = await request(app.getHttpServer())
      .post(`/api/recruitment/postings/${postingId}/applications`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        candidateName: `Candidate ${runId}`,
        email: `candidate.${runId}@test.com`,
        phone: '9876543210',
        notes: 'Strong backend background',
      })
      .expect(201);

    applicationId = applicationRes.body.data.id;

    const listApplicationsRes = await request(app.getHttpServer())
      .get(`/api/recruitment/postings/${postingId}/applications`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(
      listApplicationsRes.body.data.some(
        (item: { id: string }) => item.id === applicationId,
      ),
    ).toBe(true);

    const statusRes = await request(app.getHttpServer())
      .patch(`/api/recruitment/applications/${applicationId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'INTERVIEW',
        interviewDate: '2099-10-01',
        notes: 'Technical round scheduled',
      })
      .expect(200);

    expect(statusRes.body.data.status).toBe('INTERVIEW');

    const closeRes = await request(app.getHttpServer())
      .patch(`/api/recruitment/postings/${postingId}/close`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(closeRes.body.data.status).toBe('CLOSED');
  });
});
