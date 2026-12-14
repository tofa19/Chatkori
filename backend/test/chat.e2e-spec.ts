import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomBytes } from 'crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Private messaging (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const suffix = randomBytes(5).toString('hex');
  const ids: string[] = [];
  const tokens: string[] = [];
  let conversationId: string;
  let groupId: string;
  let secondConversationId: string;
  const auth = (i: number) => `Bearer ${tokens[i]}`;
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
    await app.listen(0);
    for (let i = 0; i < 3; i++) {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          username: `chat_${suffix}_${i}`,
          email: `chat_${suffix}_${i}@example.com`,
          password: 'TestPass123!',
        })
        .expect(201);
      const body = response.body as { id: string; accessToken: string };
      ids.push(body.id);
      tokens.push(body.accessToken);
    }
  });
  afterAll(async () => {
    if (conversationId)
      await prisma.conversation.deleteMany({ where: { id: conversationId } });
    if (groupId)
      await prisma.conversation.deleteMany({ where: { id: groupId } });
    if (secondConversationId)
      await prisma.conversation.deleteMany({
        where: { id: secondConversationId },
      });
    if (ids.length)
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  });
  it('requires authentication and only returns public user details', async () => {
    await request(app.getHttpServer()).get('/chat/conversations').expect(401);
    const response = await request(app.getHttpServer())
      .get(`/chat/users?q=chat_${suffix}`)
      .set('Authorization', auth(0))
      .expect(200);
    const users = response.body as Array<Record<string, unknown>>;
    expect(users).toHaveLength(2);
    expect(users[0]).not.toHaveProperty('email');
    expect(users[0]).not.toHaveProperty('password');
  });
  it('requires a request and allows only its recipient to accept', async () => {
    await request(app.getHttpServer())
      .post('/chat/conversations')
      .set('Authorization', auth(0))
      .send({ userId: ids[1] })
      .expect(403);
    await request(app.getHttpServer())
      .post('/chat/requests')
      .set('Authorization', auth(0))
      .send({ userId: ids[0] })
      .expect(400);
    await request(app.getHttpServer())
      .post('/chat/requests')
      .set('Authorization', auth(0))
      .send({ userId: ids[1] })
      .expect(201);
    await request(app.getHttpServer())
      .post('/chat/requests')
      .set('Authorization', auth(1))
      .send({ userId: ids[0] })
      .expect(409);
    const incoming = await request(app.getHttpServer())
      .get('/chat/requests')
      .set('Authorization', auth(1))
      .expect(200);
    const item = (incoming.body as Array<{ id: string; direction: string }>)[0];
    expect(item.direction).toBe('received');
    await request(app.getHttpServer())
      .post(`/chat/requests/${item.id}/accept`)
      .set('Authorization', auth(0))
      .expect(404);
    await request(app.getHttpServer())
      .post(`/chat/requests/${item.id}/accept`)
      .set('Authorization', auth(2))
      .expect(404);
    const accepted = await request(app.getHttpServer())
      .post(`/chat/requests/${item.id}/accept`)
      .set('Authorization', auth(1))
      .expect(201);
    conversationId = (accepted.body as { conversationId: string })
      .conversationId;
    expect(conversationId).toBeTruthy();
    await request(app.getHttpServer())
      .post(`/chat/requests/${item.id}/accept`)
      .set('Authorization', auth(1))
      .expect(404);
    const again = await request(app.getHttpServer())
      .post('/chat/conversations')
      .set('Authorization', auth(0))
      .send({ userId: ids[1] })
      .expect(201);
    expect((again.body as { id: string }).id).toBe(conversationId);
  });
  it('declines requests without allowing a conversation and permits a new request', async () => {
    await request(app.getHttpServer())
      .post('/chat/requests')
      .set('Authorization', auth(0))
      .send({ userId: ids[2] })
      .expect(201);
    const incoming = await request(app.getHttpServer())
      .get('/chat/requests')
      .set('Authorization', auth(2))
      .expect(200);
    const item = (incoming.body as Array<{ id: string }>)[0];
    await request(app.getHttpServer())
      .post(`/chat/requests/${item.id}/decline`)
      .set('Authorization', auth(2))
      .expect(201);
    await request(app.getHttpServer())
      .post('/chat/conversations')
      .set('Authorization', auth(0))
      .send({ userId: ids[2] })
      .expect(403);
    await request(app.getHttpServer())
      .post('/chat/requests')
      .set('Authorization', auth(2))
      .send({ userId: ids[0] })
      .expect(201);
  });
  it('persists messages in both directions and prevents outsider access', async () => {
    const path = `/chat/conversations/${conversationId}/messages`;
    await request(app.getHttpServer())
      .post(path)
      .set('Authorization', auth(0))
      .send({ content: ' Hello! ' })
      .expect(201);
    await request(app.getHttpServer())
      .post(path)
      .set('Authorization', auth(1))
      .send({ content: 'Hi back!' })
      .expect(201);
    const response = await request(app.getHttpServer())
      .get(path)
      .set('Authorization', auth(1))
      .expect(200);
    expect(
      (response.body as Array<{ content: string }>).map((m) => m.content),
    ).toEqual(['Hello!', 'Hi back!']);
    await request(app.getHttpServer())
      .get(path)
      .set('Authorization', auth(2))
      .expect(404);
    await request(app.getHttpServer())
      .post(path)
      .set('Authorization', auth(2))
      .send({ content: 'intrusion' })
      .expect(404);
    await request(app.getHttpServer())
      .post(path)
      .set('Authorization', auth(0))
      .send({ content: '  ' })
      .expect(400);
    await request(app.getHttpServer())
      .post(path)
      .set('Authorization', auth(0))
      .send({ content: 'x'.repeat(4001) })
      .expect(400);
    const list = await request(app.getHttpServer())
      .get('/chat/conversations')
      .set('Authorization', auth(1))
      .expect(200);
    expect(
      (list.body as Array<{ id: string }>).some((c) => c.id === conversationId),
    ).toBe(true);
  });
  it('creates protected groups with contacts, replies, reactions and unread counts', async () => {
    await request(app.getHttpServer())
      .post('/chat/groups')
      .set('Authorization', auth(0))
      .send({ name: 'Team', memberIds: [ids[2]] })
      .expect(403);
    const incoming = await request(app.getHttpServer())
      .get('/chat/requests')
      .set('Authorization', auth(0))
      .expect(200);
    const requestId = (incoming.body as Array<{ id: string }>)[0].id;
    const accepted = await request(app.getHttpServer())
      .post(`/chat/requests/${requestId}/accept`)
      .set('Authorization', auth(0))
      .expect(201);
    secondConversationId = (accepted.body as { conversationId: string })
      .conversationId;
    const group = await request(app.getHttpServer())
      .post('/chat/groups')
      .set('Authorization', auth(0))
      .send({ name: 'Team', memberIds: [ids[1]] })
      .expect(201);
    groupId = (group.body as { id: string }).id;
    const path = `/chat/conversations/${groupId}/messages`;
    await request(app.getHttpServer())
      .get(path)
      .set('Authorization', auth(2))
      .expect(404);
    await request(app.getHttpServer())
      .post(`/chat/groups/${groupId}/members`)
      .set('Authorization', auth(1))
      .send({ userId: ids[2] })
      .expect(404);
    await request(app.getHttpServer())
      .post(`/chat/groups/${groupId}/members`)
      .set('Authorization', auth(0))
      .send({ userId: ids[2] })
      .expect(201);
    const sent = await request(app.getHttpServer())
      .post(path)
      .set('Authorization', auth(0))
      .send({ content: 'Hello group' })
      .expect(201);
    const messageId = (sent.body as { id: string }).id;
    await request(app.getHttpServer())
      .post(path)
      .set('Authorization', auth(1))
      .send({ content: 'Hello back', replyToId: messageId })
      .expect(201);
    await request(app.getHttpServer())
      .post(`${path}/${messageId}/reactions`)
      .set('Authorization', auth(2))
      .send({ emoji: '\u{1F44D}' })
      .expect(201);
    const messages = await request(app.getHttpServer())
      .get(path)
      .set('Authorization', auth(2))
      .expect(200);
    const body = messages.body as Array<{
      reactions: Array<{ emoji: string }>;
      replyTo: { id: string } | null;
    }>;
    expect(body[0].reactions[0].emoji).toBe('\u{1F44D}');
    expect(body[1].replyTo?.id).toBe(messageId);
    await request(app.getHttpServer())
      .post(`/chat/conversations/${groupId}/highlight`)
      .set('Authorization', auth(2))
      .send({ messageId })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/chat/conversations/${groupId}/theme`)
      .set('Authorization', auth(2))
      .send({ theme: 'ocean' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/chat/conversations/${groupId}/pin`)
      .set('Authorization', auth(2))
      .send({ pinned: true })
      .expect(201);

    const list = await request(app.getHttpServer())
      .get('/chat/conversations')
      .set('Authorization', auth(2))
      .expect(200);
    expect(
      (list.body as Array<{ id: string; unreadCount: number }>).find(
        (c) => c.id === groupId,
      )?.unreadCount,
    ).toBe(2);
    expect(
      (
        list.body as Array<{
          id: string;
          theme: string;
          pinned: boolean;
          highlight: { id: string };
        }>
      ).find((c) => c.id === groupId),
    ).toMatchObject({
      theme: 'ocean',
      pinned: true,
      highlight: { id: messageId },
    });
    await request(app.getHttpServer())
      .post(`/chat/conversations/${groupId}/read`)
      .set('Authorization', auth(2))
      .expect(201);
    const read = await request(app.getHttpServer())
      .get('/chat/conversations')
      .set('Authorization', auth(2))
      .expect(200);
    expect(
      (read.body as Array<{ id: string; unreadCount: number }>).find(
        (c) => c.id === groupId,
      )?.unreadCount,
    ).toBe(0);
    await request(app.getHttpServer())
      .post(`/chat/groups/${groupId}/leave`)
      .set('Authorization', auth(2))
      .expect(201);
    await request(app.getHttpServer())
      .get(path)
      .set('Authorization', auth(2))
      .expect(404);
  });
  it('updates profiles safely and restricts group administration', async () => {
    await request(app.getHttpServer())
      .patch('/chat/profile')
      .set('Authorization', auth(0))
      .send({ bio: 'Hello there', avatar: '\u{1F98A}' })
      .expect(200);
    const profile = await request(app.getHttpServer())
      .get(`/chat/profile/${ids[0]}`)
      .set('Authorization', auth(1))
      .expect(200);
    expect(profile.body).toMatchObject({
      bio: 'Hello there',
      avatar: '\u{1F98A}',
    });
    expect(profile.body).not.toHaveProperty('email');
    expect(profile.body).not.toHaveProperty('password');
    await request(app.getHttpServer())
      .post(`/chat/groups/${groupId}/remove`)
      .set('Authorization', auth(1))
      .send({ userId: ids[0] })
      .expect(404);
    await request(app.getHttpServer())
      .post(`/chat/groups/${groupId}/remove`)
      .set('Authorization', auth(0))
      .send({ userId: ids[1] })
      .expect(201);
    await request(app.getHttpServer())
      .get(`/chat/conversations/${groupId}/messages`)
      .set('Authorization', auth(1))
      .expect(404);
  });
  it('delivers a live event to the other participant', async () => {
    const url = await app.getUrl();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(`${url}/chat/events`, {
        headers: { Authorization: auth(1) },
        signal: controller.signal,
      });
      expect(response.status).toBe(200);
      const reader = response.body!.getReader();
      const online = await request(app.getHttpServer())
        .get('/chat/conversations')
        .set('Authorization', auth(0))
        .expect(200);
      expect(
        (online.body as Array<{ id: string; online: boolean }>).find(
          (c) => c.id === conversationId,
        )?.online,
      ).toBe(true);
      await request(app.getHttpServer())
        .post(`/chat/conversations/${conversationId}/typing`)
        .set('Authorization', auth(0))
        .expect(201);
      const decoder = new TextDecoder();
      let typingEvent = '';
      while (!typingEvent.includes('typing')) {
        const chunk = await reader.read();
        if (chunk.done) break;
        typingEvent += decoder.decode(chunk.value);
      }
      expect(typingEvent).toContain('typing');

      await request(app.getHttpServer())
        .post(`/chat/conversations/${conversationId}/messages`)
        .set('Authorization', auth(0))
        .send({ content: 'Live update' })
        .expect(201);
      let received = '';
      while (!received.includes(conversationId)) {
        const chunk = await reader.read();
        if (chunk.done) break;
        received += decoder.decode(chunk.value);
      }
      expect(received).toContain(conversationId);
    } finally {
      clearTimeout(timeout);
      controller.abort();
    }
  });
});
