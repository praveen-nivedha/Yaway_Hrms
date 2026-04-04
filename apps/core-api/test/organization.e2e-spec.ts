import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Organization (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;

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

  it('GET /api/organization — returns organization details', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/organization')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.data).toHaveProperty('name');
    expect(res.body.data).toHaveProperty('featureFlags');
  });

  it('PATCH /api/organization — updates organization name', async () => {
    const res = await request(app.getHttpServer())
      .patch('/api/organization')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'YawayTech Updated' })
      .expect(200);

    expect(res.body.data.name).toBe('YawayTech Updated');
  });
});
