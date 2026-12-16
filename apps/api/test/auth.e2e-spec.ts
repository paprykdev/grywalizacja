import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterAll,
} from '@jest/globals';
import cookieParser from 'cookie-parser';
import request from 'supertest';

import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

// These users come from prisma/seed.ts, and all of them use this password
const PASSWORD = 'Password123!';
const SEEDED_EMAILS = [
  'student@example.com',
  'blocked@example.com',
  'pending@example.com',
];

describe('Auth (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  // Puts the seeded users back to "no failed attempts, not locked"
  async function resetLoginAttempts() {
    await prisma.user.updateMany({
      where: { email: { in: SEEDED_EMAILS } },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    // Same setup as src/main.ts
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();

    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetLoginAttempts();
  });

  afterAll(async () => {
    // Never leave a seeded account locked after the tests
    await resetLoginAttempts();
    await app.close();
  });

  it('logs in, reads /auth/me and logs out', async () => {
    // An agent remembers cookies between requests, like a browser does
    const agent = request.agent(app.getHttpServer());

    const loginResponse = await agent
      .post('/auth/login')
      .send({ email: 'student@example.com', password: PASSWORD })
      .expect(200);

    expect(loginResponse.body).toEqual({
      id: expect.any(Number),
      email: 'student@example.com',
      firstName: 'Student',
      lastName: 'User',
      role: 'STUDENT',
      status: 'ACTIVE',
    });

    const loginCookies = loginResponse.get('Set-Cookie') ?? [];
    expect(loginCookies[0]).toContain('access_token=');
    expect(loginCookies[0]).toContain('HttpOnly');

    const meResponse = await agent.get('/auth/me').expect(200);
    expect(meResponse.body.email).toBe('student@example.com');

    const logoutResponse = await agent.post('/auth/logout').expect(200);
    const logoutCookies = logoutResponse.get('Set-Cookie') ?? [];
    // An empty value with an old expiry date tells the browser to delete it
    expect(logoutCookies[0]).toContain('access_token=;');
    expect(logoutCookies[0]).toContain('Expires=Thu, 01 Jan 1970');

    await agent.get('/auth/me').expect(401);
  });

  it('returns 401 for a wrong password', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'student@example.com', password: 'wrong-password' })
      .expect(401);
  });

  it('returns 403 for a BLOCKED account', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'blocked@example.com', password: PASSWORD })
      .expect(403);
  });

  it('returns 403 for a PENDING_APPROVAL account', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'pending@example.com', password: PASSWORD })
      .expect(403);
  });

  it('locks the account after 5 wrong passwords', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'student@example.com', password: 'wrong-password' })
        .expect(401);
    }

    // The 6th try fails even with the right password, because the account is locked
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'student@example.com', password: PASSWORD })
      .expect(403);
  });
});
