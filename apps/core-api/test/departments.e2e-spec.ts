import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Departments (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let deptId: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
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

  it('POST /api/departments — creates a department', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Engineering', code: 'ENG' })
      .expect(201);

    expect(res.body.data.name).toBe('Engineering');
    expect(res.body.data.code).toBe('ENG');
    deptId = res.body.data.id;
  });

  it('GET /api/departments — lists departments', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('PATCH /api/departments/:id — updates department name', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/departments/${deptId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Software Engineering' })
      .expect(200);

    expect(res.body.data.name).toBe('Software Engineering');
  });

  it('DELETE /api/departments/:id — deletes department', async () => {
    await request(app.getHttpServer())
      .delete(`/api/departments/${deptId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});
