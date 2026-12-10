import { createHash } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { prisma } from '@vaqt/db';
import type { CardContactSettings, CardMessageHistory } from '@vaqt/shared';
import { AppError } from '../common/errors/app-error';
import { ErrorCode } from '../common/errors/error-codes';
import { KvService } from '../common/kv/kv.service';

const contactFields = {
  contactEmail: true,
  bankCardNumber: true,
  iban: true,
  showEmail: true,
  showBankCard: true,
  showIban: true,
  messagingEnabled: true,
} as const;
const PAGE_SIZE = 30;

function missing(): never {
  throw new AppError(ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND);
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class CardMessagingService {
  constructor(private readonly kv: KvService) {}

  async settings(userId: string): Promise<CardContactSettings> {
    return (
      (await prisma.card.findUnique({
        where: { userId },
        select: contactFields,
      })) ?? {
        contactEmail: null,
        bankCardNumber: null,
        iban: null,
        showEmail: false,
        showBankCard: false,
        showIban: false,
        messagingEnabled: false,
      }
    );
  }

  updateSettings(userId: string, input: CardContactSettings) {
    return prisma.card.upsert({
      where: { userId },
      create: { userId, ...input },
      update: input,
      select: contactFields,
    });
  }

  private presenceKey(userId: string) {
    return this.kv.key('card-inbox', 'presence', userId);
  }

  async heartbeat(userId: string) {
    const card = await prisma.card.findUnique({
      where: { userId },
      select: { messagingEnabled: true },
    });
    if (card?.messagingEnabled) {
      await this.kv.set(this.presenceKey(userId), 'online', 35);
    }
    return { enabled: card?.messagingEnabled ?? false };
  }

  private async publicCard(username: string) {
    const card = await prisma.card.findFirst({
      where: {
        user: {
          status: 'ACTIVE',
          username: { not: null },
          cardAddresses: { some: { username: username.toLowerCase() } },
        },
      },
      select: { id: true, userId: true, messagingEnabled: true },
    });
    return card ?? missing();
  }

  async presence(username: string) {
    const card = await this.publicCard(username);
    return {
      enabled: card.messagingEnabled,
      online:
        card.messagingEnabled &&
        !!(await this.kv.get(this.presenceKey(card.userId))),
    };
  }

  private async limit(key: string, seconds: number, max: number) {
    if ((await this.kv.increment(key, seconds)) > max) {
      throw new AppError(
        ErrorCode.TOO_MANY_ATTEMPTS,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async guestSend(
    username: string,
    ip: string,
    input: {
      guestToken: string;
      guestName: string;
      body: string;
    },
  ) {
    const card = await this.publicCard(username);
    if (!card.messagingEnabled) missing();
    const guestHash = hashToken(input.guestToken);
    await this.limit(this.kv.key('card-inbox', 'send-ip', ip), 60, 30);
    await this.limit(
      this.kv.key('card-inbox', 'send-guest', card.id, guestHash),
      60,
      15,
    );
    return prisma.$transaction(async (tx) => {
      // Serialize against a concurrent update of the public messaging switch.
      const [current] = await tx.$queryRaw<[{ messagingEnabled: boolean }?]>`
        SELECT "messagingEnabled" FROM cards WHERE id = ${card.id} FOR SHARE
      `;
      if (!current?.messagingEnabled) missing();
      const thread = await tx.cardMessageThread.upsert({
        where: { cardId_guestHash: { cardId: card.id, guestHash } },
        create: {
          cardId: card.id,
          guestHash,
          guestName: input.guestName,
          unread: 1,
        },
        update: { unread: { increment: 1 } },
        select: { id: true },
      });
      return tx.cardMessage.create({
        data: { threadId: thread.id, body: input.body, fromOwner: false },
        select: { id: true, fromOwner: true, body: true, createdAt: true },
      });
    });
  }

  private async history(
    threadId: string,
    before?: number,
  ): Promise<CardMessageHistory> {
    const rows = await prisma.cardMessage.findMany({
      where: { threadId, id: before ? { lt: before } : undefined },
      select: { id: true, fromOwner: true, body: true, createdAt: true },
      orderBy: { id: 'desc' },
      take: PAGE_SIZE + 1,
    });
    return {
      messages: rows
        .slice(0, PAGE_SIZE)
        .reverse()
        .map((row) => ({
          ...row,
          createdAt: row.createdAt.toISOString(),
        })),
      hasOlder: rows.length > PAGE_SIZE,
    };
  }

  async guestHistory(username: string, token: string, before?: number) {
    const card = await this.publicCard(username);
    const thread = await prisma.cardMessageThread.findUnique({
      where: {
        cardId_guestHash: { cardId: card.id, guestHash: hashToken(token) },
      },
      select: { id: true },
    });
    return thread
      ? this.history(thread.id, before)
      : { messages: [], hasOlder: false };
  }

  async unreadCount(userId: string) {
    return {
      count: await prisma.cardMessageThread.count({
        where: { card: { userId }, unread: { gt: 0 } },
      }),
    };
  }

  async inbox(userId: string, page: number) {
    const threads = await prisma.cardMessageThread.findMany({
      where: { card: { userId } },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      select: { id: true, guestName: true, unread: true, updatedAt: true },
      skip: page * PAGE_SIZE,
      take: PAGE_SIZE + 1,
    });
    return {
      threads: threads.slice(0, PAGE_SIZE),
      hasNext: threads.length > PAGE_SIZE,
    };
  }

  private async ownerThread(userId: string, id: string) {
    const thread = await prisma.cardMessageThread.findFirst({
      where: { id, card: { userId } },
      select: { id: true },
    });
    return thread ?? missing();
  }

  async ownerHistory(userId: string, id: string, before?: number) {
    await this.ownerThread(userId, id);
    return this.history(id, before);
  }

  async ownerRead(userId: string, id: string, through: number) {
    await this.ownerThread(userId, id);
    await prisma.$transaction(async (tx) => {
      // Guest sends take this row lock before inserting the message.
      const [thread] = await tx.$queryRaw<[{ unread: number }?]>`
        SELECT unread FROM card_message_threads WHERE id = ${id} FOR UPDATE
      `;
      if (!thread?.unread) return;
      const newer = await tx.cardMessage.count({
        where: { threadId: id, fromOwner: false, id: { gt: through } },
      });
      // A late acknowledgement from another tab must not restore unread messages.
      await tx.$executeRaw`
        UPDATE card_message_threads SET unread = LEAST(unread, ${newer}::integer)
        WHERE id = ${id}
      `;
    });
    return { ok: true };
  }

  async ownerReply(userId: string, id: string, body: string) {
    await this.ownerThread(userId, id);
    await this.limit(this.kv.key('card-inbox', 'reply', userId), 60, 60);
    return prisma.cardMessageThread.update({
      where: { id },
      data: {
        updatedAt: new Date(),
        messages: { create: { body, fromOwner: true } },
      },
      select: { id: true },
    });
  }
}
