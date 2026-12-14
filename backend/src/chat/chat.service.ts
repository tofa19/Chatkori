import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma, Message, Conversation } from '@prisma/client';
import { Subject } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';

type ChatEvent = { recipients: string[]; conversationId: string };

@Injectable()
export class ChatService {
  readonly events = new Subject<ChatEvent>();
  constructor(private readonly prisma: PrismaService) {}

  async searchUsers(userId: string, query: string) {
    const q = typeof query === 'string' ? query.trim().slice(0, 100) : '';
    if (q.length < 2) return [];
    return this.prisma.user.findMany({
      where: {
        id: { not: userId },
        username: { contains: q, mode: 'insensitive' },
      },
      select: { id: true, username: true, avatar: true },
      take: 20,
      orderBy: { username: 'asc' },
    });
  }

  async list(userId: string) {
    const rows = await this.prisma.conversation.findMany({
      where: { type: 'direct', participants: { some: { userId } } },
      include: {
        participants: {
          where: { userId: { not: userId } },
          select: {
            user: { select: { id: true, username: true, avatar: true } },
          },
        },
        messages: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 1 },
      },
    });
    return rows
      .filter((row) => row.participants.length === 1)
      .map((row) => ({
        id: row.id,
        user: row.participants[0].user,
        lastMessage: row.messages[0] ?? null,
        createdAt: row.createdAt,
      }))
      .sort(
        (a, b) =>
          (b.lastMessage?.createdAt ?? b.createdAt).getTime() -
          (a.lastMessage?.createdAt ?? a.createdAt).getTime(),
      );
  }

  async requests(userId: string) {
    const requests = await this.prisma.friendRequest.findMany({
      where: {
        status: 'pending',
        OR: [{ senderId: userId }, { recipientId: userId }],
      },
      include: {
        sender: { select: { id: true, username: true, avatar: true } },
        recipient: { select: { id: true, username: true, avatar: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return requests.map((request) => ({
      id: request.id,
      direction: request.senderId === userId ? 'sent' : 'received',
      user: request.senderId === userId ? request.recipient : request.sender,
    }));
  }

  async request(userId: string, otherId: string) {
    if (userId === otherId)
      throw new BadRequestException('Choose another user');
    const other = await this.prisma.user.findUnique({
      where: { id: otherId },
      select: { id: true },
    });
    if (!other) throw new NotFoundException('User not found');
    const pairKey = [userId, otherId].sort().join(':');
    const existingChat = await this.prisma.conversation.findUnique({
      where: { directKey: pairKey },
    });
    if (existingChat)
      throw new ConflictException('You already have a conversation');
    const previous = await this.prisma.friendRequest.findUnique({
      where: { pairKey },
    });
    if (previous && previous.status !== 'declined')
      throw new ConflictException('A request already exists');
    try {
      if (previous) {
        const updated = await this.prisma.friendRequest.updateMany({
          where: { id: previous.id, status: 'declined' },
          data: { senderId: userId, recipientId: otherId, status: 'pending' },
        });
        if (!updated.count)
          throw new ConflictException('A request already exists');
      } else {
        await this.prisma.friendRequest.create({
          data: { pairKey, senderId: userId, recipientId: otherId },
        });
      }
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException('A request already exists');
      throw error;
    }
    this.events.next({ recipients: [userId, otherId], conversationId: '' });
    return { ok: true };
  }

  async respond(userId: string, requestId: string, accept: boolean) {
    const request = await this.prisma.friendRequest.findFirst({
      where: { id: requestId, recipientId: userId, status: 'pending' },
    });
    if (!request) throw new NotFoundException('Pending request not found');
    const conversation = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.friendRequest.updateMany({
        where: { id: requestId, recipientId: userId, status: 'pending' },
        data: { status: accept ? 'accepted' : 'declined' },
      });
      if (!updated.count)
        throw new ConflictException('Request has already been answered');
      if (!accept) return null;
      return tx.conversation.upsert({
        where: { directKey: request.pairKey },
        update: {},
        create: {
          directKey: request.pairKey,
          participants: {
            create: [
              { userId: request.senderId },
              { userId: request.recipientId },
            ],
          },
        },
      });
    });
    this.events.next({
      recipients: [request.senderId, request.recipientId],
      conversationId: conversation?.id ?? '',
    });
    return { conversationId: conversation?.id ?? null };
  }

  async start(userId: string, otherId: string) {
    if (userId === otherId)
      throw new BadRequestException('Choose another user');
    const other = await this.prisma.user.findUnique({
      where: { id: otherId },
      select: { id: true },
    });
    if (!other) throw new NotFoundException('User not found');
    const directKey = [userId, otherId].sort().join(':');
    const existing = await this.prisma.conversation.findUnique({
      where: { directKey },
    });
    if (!existing) {
      const accepted = await this.prisma.friendRequest.findUnique({
        where: { pairKey: directKey },
      });
      if (accepted?.status !== 'accepted')
        throw new ForbiddenException('An accepted request is required');
    }
    let conversation: Conversation;
    try {
      conversation = await this.prisma.conversation.upsert({
        where: { directKey },
        update: {},
        create: {
          directKey,
          participants: { create: [{ userId }, { userId: otherId }] },
        },
      });
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== 'P2002'
      )
        throw error;
      conversation = await this.prisma.conversation.findUniqueOrThrow({
        where: { directKey },
      });
    }
    this.events.next({
      recipients: [userId, otherId],
      conversationId: conversation.id,
    });
    return { id: conversation.id };
  }

  async participants(conversationId: string, userId: string) {
    const conversation = await this.prisma.conversation.findFirst({
      where: {
        id: conversationId,
        type: 'direct',
        participants: { some: { userId } },
      },
      select: { participants: { select: { userId: true } } },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');
    return conversation.participants.map((p) => p.userId);
  }

  async messages(conversationId: string, userId: string) {
    await this.participants(conversationId, userId);
    return this.prisma.message.findMany({
      where: { conversationId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  async send(
    conversationId: string,
    userId: string,
    content: string,
  ): Promise<Message> {
    const recipients = await this.participants(conversationId, userId);
    const text = content.trim();
    if (!text) throw new BadRequestException('Message cannot be empty');
    const message = await this.prisma.message.create({
      data: { conversationId, senderId: userId, content: text },
    });
    this.events.next({ recipients, conversationId });
    return message;
  }
}
