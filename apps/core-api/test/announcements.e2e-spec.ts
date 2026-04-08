import { randomUUID } from 'crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureTestApp } from './test-app';

describe('Announcements (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let announcementId: string;

  const runId = randomUUID().slice(0, 8);
  const title = `Announcement ${runId}`;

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
    await prisma.announcement.deleteMany({ where: { title } });
    await app.close();
  });

  it('creates, lists, and expires an announcement', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/announcements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title,
        body: 'Platform maintenance is scheduled for tonight.',
        priority: 'HIGH',
        expiresAt: '2099-12-31',
      })
      .expect(201);

    expect(createRes.body.data.title).toBe(title);
    announcementId = createRes.body.data.id;

    const listRes = await request(app.getHttpServer())
      .get('/api/announcements')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(
      listRes.body.data.some(
        (item: { id: string }) => item.id === announcementId,
      ),
    ).toBe(true);

    const expireRes = await request(app.getHttpServer())
      .delete(`/api/announcements/${announcementId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(expireRes.body.data.id).toBe(announcementId);
  });
});
