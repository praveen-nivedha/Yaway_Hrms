import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureTestApp } from './test-app';

describe('Feature Flag (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let originalFeatureFlags: Record<string, boolean>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = configureTestApp(moduleFixture.createNestApplication());
    await app.init();

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@yaway.tech', password: 'Admin@123' })
      .expect(201);

    adminToken = loginRes.body.data.accessToken;

    const orgRes = await request(app.getHttpServer())
      .get('/api/organization')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    originalFeatureFlags = orgRes.body.data.featureFlags;
  });

  afterAll(async () => {
    await request(app.getHttpServer())
      .patch('/api/organization')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ featureFlags: originalFeatureFlags })
      .expect(200);

    await app.close();
  });

  it('blocks routes when a feature flag is disabled', async () => {
    await request(app.getHttpServer())
      .patch('/api/organization')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        featureFlags: {
          ...originalFeatureFlags,
          announcements: false,
        },
      })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/announcements')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch('/api/organization')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ featureFlags: originalFeatureFlags })
      .expect(200);
  });
});
