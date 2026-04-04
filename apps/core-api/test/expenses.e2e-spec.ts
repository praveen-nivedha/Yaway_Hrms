import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Expenses (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let expenseId: string;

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

  it('POST /api/expenses — creates org-level expense', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ category: 'OFFICE_SUPPLIES', amount: 250000, date: '2026-04-01', description: 'Stationery for Q1' })
      .expect(201);
    expect(res.body.data.category).toBe('OFFICE_SUPPLIES');
    expect(res.body.data.status).toBe('PENDING');
    expenseId = res.body.data.id;
  });

  it('GET /api/expenses — lists expenses filtered by month', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ month: '2026-04' })
      .expect(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('GET /api/expenses/:id — retrieves single expense', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(res.body.data.id).toBe(expenseId);
  });

  it('PATCH /api/expenses/:id — updates description', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/expenses/${expenseId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'Updated stationery' })
      .expect(200);
    expect(res.body.data.description).toBe('Updated stationery');
  });

  it('PATCH /api/expenses/:id/approve — approves expense', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/expenses/${expenseId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(res.body.data.status).toBe('APPROVED');
  });

  it('DELETE /api/expenses/:id — deletes a PENDING expense', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ category: 'TRAVEL', amount: 100000, date: '2026-04-02' });
    await request(app.getHttpServer())
      .delete(`/api/expenses/${createRes.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});
