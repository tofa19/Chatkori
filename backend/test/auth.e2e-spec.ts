import { ValidationPipe, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { randomBytes } from 'crypto';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Authentication (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let userId: string;
  let token: string;
  const suffix = randomBytes(6).toString('hex');
  const credentials = {
    username: `test_${suffix}`,
    email: `test_${suffix}@example.com`,
    password: 'SecurePass123!',
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    prisma = app.get(PrismaService);
    await app.init();
  });
  afterAll(async () => {
    if (userId) await prisma.user.deleteMany({ where: { id: userId } });
    await app.close();
  });

  it('registers a user and returns a token without a password', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send(credentials)
      .expect(201);
    const body = response.body as {
      id: string;
      accessToken: string;
      password?: string;
    };
    expect(body.id).toBeDefined();
    expect(body.accessToken).toBeTruthy();
    expect(body.password).toBeUndefined();
    userId = body.id;
    token = body.accessToken;
    const stored = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    expect(stored.password).not.toBe(credentials.password);
  });
  it('restores a session with the returned token', async () => {
    const response = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(response.body).toMatchObject({
      id: userId,
      email: credentials.email,
    });
    expect((response.body as { password?: string }).password).toBeUndefined();
  });
  it('logs in with valid credentials', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: credentials.email, password: credentials.password })
      .expect(200);
    expect((response.body as { accessToken: string }).accessToken).toBeTruthy();
  });
  it('rejects duplicate email and username', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ ...credentials, username: `other_${suffix}` })
      .expect(409);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ ...credentials, email: `other_${suffix}@example.com` })
      .expect(409);
  });
  it('rejects usernames that differ only by case or surrounding spaces', async () => {
    for (const username of [
      credentials.username.toUpperCase(),
      `  ${credentials.username}  `,
    ]) {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ ...credentials, username, email: `case_${suffix}@example.com` })
        .expect(409);
    }
    await expect(
      prisma.user.create({
        data: {
          username: credentials.username.toUpperCase(),
          email: `index_${suffix}@example.com`,
          password: 'unused',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });
  it('rejects whitespace-only usernames and passwords bcrypt would truncate', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ ...credentials, username: '    ' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        ...credentials,
        username: `long_${suffix}`,
        email: `long_${suffix}@example.com`,
        password: 'a'.repeat(73),
      })
      .expect(400);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        ...credentials,
        username: `multi_${suffix}`,
        email: `multi_${suffix}@example.com`,
        password: '\u00e9'.repeat(37),
      })
      .expect(400);
  });
  it('rejects invalid credentials and invalid registration input', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: credentials.email, password: 'wrong-password' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: `missing_${suffix}@example.com`,
        password: credentials.password,
      })
      .expect(401);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ username: 'x', email: 'invalid', password: 'short' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ ...credentials, extra: true })
      .expect(400);
  });
  it('rejects missing, invalid and expired tokens', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', 'Bearer invalid')
      .expect(401);
    const expired = app
      .get(JwtService)
      .sign({ sub: userId }, { expiresIn: -1 });
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${expired}`)
      .expect(401);
  });
});
