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

type ChatEvent = {
  recipients: string[];
  conversationId: string;
  typing?: { userId: string; username: string };
};

export function isEmojiReaction(value: string): boolean {
  return (
    Array.from(new Intl.Segmenter().segment(value)).length === 1 &&
    /(\p{Extended_Pictographic}|\p{Regional_Indicator}|[0-9#*]\uFE0F?\u20E3)/u.test(value)
  );
}

@Injectable()
export class ChatService {
  readonly events = new Subject<ChatEvent>();
  private readonly presence = new Map<string, number>();

  connect(userId: string) {
    const previous = this.presence.get(userId) ?? 0;
    this.presence.set(userId, previous + 1);
    if (!previous) void this.announcePresence(userId);
    let disconnected = false;
    return () => {
      if (disconnected) return;
      disconnected = true;
      const count = this.presence.get(userId) ?? 0;
      if (count <= 1) {
        this.presence.delete(userId);
        void this.announcePresence(userId);
      } else this.presence.set(userId, count - 1);
    };
  }

  private async announcePresence(userId: string) {
    try {
      const participants = await this.prisma.participant.findMany({
        where: { conversation: { participants: { some: { userId } } } },
        select: { userId: true },
      });
      this.events.next({
        recipients: [...new Set(participants.map((p) => p.userId))],
        conversationId: '',
      });
    } catch {
      /* Presence is best-effort and refreshed on reconnect. */
    }
  }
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
      where: { participants: { some: { userId } } },
      include: {
        participants: {
          select: {
            userId: true,
            role: true,
            lastReadAt: true,
            isPinned: true,
            theme: true,
            user: { select: { id: true, username: true, avatar: true } },
          },
        },
        messages: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 1 },
        highlight: {
          select: {
            id: true,
            content: true,
            sender: { select: { username: true } },
          },
        },
      },
    });
    const result = await Promise.all(
      rows.map(async (row) => {
        const me = row.participants.find((p) => p.userId === userId)!;
        const others = row.participants.filter((p) => p.userId !== userId);
        if (row.type === 'direct' && others.length !== 1) return null;
        const unreadCount = await this.prisma.message.count({
          where: {
            conversationId: row.id,
            senderId: { not: userId },
            ...(me.lastReadAt ? { createdAt: { gt: me.lastReadAt } } : {}),
          },
        });
        return {
          id: row.id,
          type: row.type,
          name: row.name,
          user: others[0]?.user ?? {
            id: row.id,
            username: row.name ?? 'Group',
            avatar: null,
          },
          members: row.participants.map((p) => ({ ...p.user, role: p.role })),
          role: me.role,
          online:
            row.type === 'direct' &&
            !!others[0] &&
            this.presence.has(others[0].userId),
          pinned: me.isPinned,
          theme: me.theme,
          highlight: row.highlight,
          unreadCount,
          lastMessage: row.messages[0] ?? null,
          createdAt: row.createdAt,
          otherReadAt:
            row.type === 'direct' ? (others[0]?.lastReadAt ?? null) : null,
        };
      }),
    );
    return result
      .filter((row) => row !== null)
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) ||
          (b.lastMessage?.createdAt ?? b.createdAt).getTime() -
            (a.lastMessage?.createdAt ?? a.createdAt).getTime(),
      );
  }

  async contacts(userId: string) {
    const rows = await this.prisma.conversation.findMany({
      where: { type: 'direct', participants: { some: { userId } } },
      select: {
        participants: {
          where: { userId: { not: userId } },
          select: {
            user: { select: { id: true, username: true, avatar: true } },
          },
        },
      },
    });
    return rows.flatMap((row) => row.participants.map((p) => p.user));
  }

  async createGroup(userId: string, name: string, memberIds: string[]) {
    const title = name.trim();
    if (!title) throw new BadRequestException('Group name is required');
    const ids = [...new Set(memberIds)].filter((id) => id !== userId);
    if (!ids.length || ids.length > 19)
      throw new BadRequestException('Choose 1 to 19 contacts');
    const contacts = await this.contacts(userId);
    if (ids.some((id) => !contacts.some((contact) => contact.id === id)))
      throw new ForbiddenException('You can only add your contacts');
    const group = await this.prisma.conversation.create({
      data: {
        type: 'group',
        name: title,
        participants: {
          create: [
            { userId, role: 'admin' },
            ...ids.map((id) => ({ userId: id })),
          ],
        },
      },
    });
    this.events.next({
      recipients: [userId, ...ids],
      conversationId: group.id,
    });
    return { id: group.id };
  }

  async addMember(conversationId: string, userId: string, otherId: string) {
    const group = await this.prisma.conversation.findFirst({
      where: {
        id: conversationId,
        type: 'group',
        participants: { some: { userId, role: 'admin' } },
      },
      include: { participants: true },
    });
    if (!group)
      throw new NotFoundException('Group not found or you are not an admin');
    if (group.participants.length >= 20)
      throw new BadRequestException('Group is full');
    if (group.participants.some((p) => p.userId === otherId))
      throw new ConflictException('Already a member');
    const contacts = await this.contacts(userId);
    if (!contacts.some((contact) => contact.id === otherId))
      throw new ForbiddenException('You can only add your contacts');
    try {
      await this.prisma.participant.create({
        data: { conversationId, userId: otherId },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException('Already a member');
      throw error;
    }
    this.events.next({
      recipients: [...group.participants.map((p) => p.userId), otherId],
      conversationId,
    });
    return { ok: true };
  }

  async removeMember(conversationId: string, userId: string, otherId: string) {
    if (userId === otherId)
      throw new BadRequestException('Use leave group to remove yourself');
    const group = await this.prisma.conversation.findFirst({
      where: {
        id: conversationId,
        type: 'group',
        participants: { some: { userId, role: 'admin' } },
      },
      include: { participants: true },
    });
    if (!group)
      throw new NotFoundException('Group not found or you are not an admin');
    const removed = await this.prisma.participant.deleteMany({
      where: { conversationId, userId: otherId },
    });
    if (!removed.count) throw new NotFoundException('Member not found');
    this.events.next({
      recipients: group.participants.map((p) => p.userId),
      conversationId,
    });
    return { ok: true };
  }

  async profile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, avatar: true, bio: true },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateProfile(userId: string, bio: string, avatar: string) {
    if (
      ![
        '',
        '\u{1F331}',
        '\u{1F33B}',
        '\u{1F319}',
        '\u{1F43C}',
        '\u{1F98A}',
        '\u{1F438}',
      ].includes(avatar)
    )
      throw new BadRequestException('Choose an available avatar');
    return this.prisma.user.update({
      where: { id: userId },
      data: { bio: bio.trim() || null, avatar: avatar || null },
      select: { id: true, username: true, avatar: true, bio: true },
    });
  }

  async leaveGroup(conversationId: string, userId: string) {
    const group = await this.prisma.conversation.findFirst({
      where: {
        id: conversationId,
        type: 'group',
        participants: { some: { userId } },
      },
      include: { participants: { orderBy: { joinedAt: 'asc' } } },
    });
    if (!group) throw new NotFoundException('Group not found');
    const me = group.participants.find((p) => p.userId === userId)!;
    const remaining = group.participants.filter((p) => p.userId !== userId);
    if (!remaining.length)
      throw new BadRequestException('The last member cannot leave this group');
    await this.prisma.$transaction(async (tx) => {
      if (me.role === 'admin' && !remaining.some((p) => p.role === 'admin'))
        await tx.participant.update({
          where: { id: remaining[0].id },
          data: { role: 'admin' },
        });
      await tx.participant.delete({ where: { id: me.id } });
    });
    this.events.next({
      recipients: group.participants.map((p) => p.userId),
      conversationId,
    });
    return { ok: true };
  }

  async markRead(conversationId: string, userId: string) {
    const recipients = await this.participants(conversationId, userId);
    await this.prisma.participant.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadAt: new Date() },
    });
    this.events.next({ recipients, conversationId });
    return { ok: true };
  }

  async pin(conversationId: string, userId: string, pinned: boolean) {
    await this.participants(conversationId, userId);
    await this.prisma.participant.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { isPinned: pinned },
    });
    return { ok: true };
  }

  async setTheme(conversationId: string, userId: string, theme: string) {
    if (!['sage', 'peach', 'lavender', 'ocean'].includes(theme))
      throw new BadRequestException('Unsupported theme');
    await this.participants(conversationId, userId);
    await this.prisma.participant.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { theme },
    });
    return { ok: true };
  }

  async highlight(
    conversationId: string,
    userId: string,
    messageId: string | null,
  ) {
    const recipients = await this.participants(conversationId, userId);
    if (
      messageId &&
      !(await this.prisma.message.findFirst({
        where: { id: messageId, conversationId },
        select: { id: true },
      }))
    )
      throw new NotFoundException('Message not found');
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { highlightId: messageId },
    });
    this.events.next({ recipients, conversationId });
    return { ok: true };
  }

  async typing(conversationId: string, userId: string, username: string) {
    const recipients = await this.participants(conversationId, userId);
    this.events.next({
      recipients: recipients.filter((id) => id !== userId),
      conversationId,
      typing: { userId, username },
    });
    return { ok: true };
  }

  async react(
    conversationId: string,
    messageId: string,
    userId: string,
    emoji: string,
  ) {
    const recipients = await this.participants(conversationId, userId);
    if (!isEmojiReaction(emoji))
      throw new BadRequestException('Unsupported reaction');
    const message = await this.prisma.message.findFirst({
      where: { id: messageId, conversationId },
      select: { id: true },
    });
    if (!message) throw new NotFoundException('Message not found');
    const where = { messageId_userId_emoji: { messageId, userId, emoji } };
    const existing = await this.prisma.reaction.findUnique({ where });
    if (existing)
      await this.prisma.reaction.deleteMany({
        where: { messageId, userId, emoji },
      });
    else
      await this.prisma.reaction.upsert({
        where,
        create: { messageId, userId, emoji },
        update: {},
      });
    this.events.next({ recipients, conversationId });
    return { ok: true };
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
      include: {
        sender: { select: { id: true, username: true } },
        reactions: { select: { userId: true, emoji: true } },
        replyTo: {
          select: {
            id: true,
            content: true,
            sender: { select: { username: true } },
          },
        },
      },
    });
  }

  async send(
    conversationId: string,
    userId: string,
    content: string,
    replyToId?: string,
  ): Promise<Message> {
    const recipients = await this.participants(conversationId, userId);
    const text = content.trim();
    if (!text) throw new BadRequestException('Message cannot be empty');
    if (
      replyToId &&
      !(await this.prisma.message.findFirst({
        where: { id: replyToId, conversationId },
        select: { id: true },
      }))
    )
      throw new BadRequestException('Reply message not found');
    const message = await this.prisma.message.create({
      data: { conversationId, senderId: userId, content: text, replyToId },
    });
    this.events.next({ recipients, conversationId });
    return message;
  }
}
