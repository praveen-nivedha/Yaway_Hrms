import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Worklog (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let worklogId: string;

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
  });

  afterAll(() => app.close());

  it('POST /api/worklog — creates entry in TODO status', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/worklog')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ taskType: 'FEATURE', title: 'Implement attendance module', date: '2026-04-03' })
      .expect(201);
    expect(res.body.data.status).toBe('TODO');
    worklogId = res.body.data.id;
  });

  it('GET /api/worklog?date=2026-04-03 — lists worklogs for date', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/worklog')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ date: '2026-04-03' })
      .expect(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('PATCH /api/worklog/:id — updates title', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/worklog/${worklogId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Attendance Module — Phase 2' })
      .expect(200);
    expect(res.body.data.title).toBe('Attendance Module — Phase 2');
  });

  it('PATCH /api/worklog/:id/start — sets status to IN_PROGRESS', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/worklog/${worklogId}/start`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(res.body.data.status).toBe('IN_PROGRESS');
    expect(res.body.data.startTime).toBeTruthy();
  });

  it('PATCH /api/worklog/:id/complete — sets status to DONE', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/worklog/${worklogId}/complete`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(res.body.data.status).toBe('DONE');
    expect(res.body.data.durationMinutes).toBeGreaterThanOrEqual(0);
  });

  it('DELETE /api/worklog/:id — removes entry', async () => {
    await request(app.getHttpServer())
      .delete(`/api/worklog/${worklogId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});
