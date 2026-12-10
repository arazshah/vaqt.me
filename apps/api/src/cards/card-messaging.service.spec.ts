import { randomBytes } from 'node:crypto';
import { prisma } from '@vaqt/db';
import { KvService } from '../common/kv/kv.service';
import { CardMessagingService } from './card-messaging.service';
import { CardsService } from './cards.service';

describe('card contact and messaging (real Postgres)', () => {
  const messaging = new CardMessagingService(new KvService());
  const cards = new CardsService();
  const ids: string[] = [];
  const settings = {
    contactEmail: 'contact@example.com',
    bankCardNumber: '1234567890123456',
    iban: 'IR062960000000100324200001',
    showEmail: false,
    showBankCard: false,
    showIban: false,
    messagingEnabled: false,
  };

  async function createOwner() {
    const username = `t${randomBytes(8).toString('hex')}`;
    const user = await prisma.user.create({
      data: { displayName: 'Owner', username },
    });
    ids.push(user.id);
    return { id: user.id, username };
  }

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });

  it('only publishes explicitly selected values and revokes them on update', async () => {
    const owner = await createOwner();
    await messaging.updateSettings(owner.id, settings);
    expect(await cards.getPublic(owner.username)).toMatchObject({
      contactEmail: null,
      bankCardNumber: null,
      iban: null,
    });
    expect(await messaging.settings(owner.id)).toMatchObject(settings);
    await messaging.updateSettings(owner.id, {
      ...settings,
      showEmail: true,
      showIban: true,
    });
    expect(await cards.getPublic(owner.username)).toMatchObject({
      contactEmail: settings.contactEmail,
      bankCardNumber: null,
      iban: settings.iban,
    });
    const url = `https://vaqt.me/${owner.username}`;
    expect(await cards.getVCard(owner.username, url)).toContain(
      'EMAIL:contact@example.com',
    );
    await messaging.updateSettings(owner.id, settings);
    expect(await cards.getVCard(owner.username, url)).not.toContain(
      'contact@example.com',
    );
  });

  it('keeps offline and online messages in one private conversation', async () => {
    const owner = await createOwner();
    const other = await createOwner();
    const guestToken = randomBytes(32).toString('hex');
    const ip = `test-${guestToken}`;
    const input = { guestToken, guestName: 'Visitor', body: 'Offline message' };
    await expect(
      messaging.guestSend(owner.username, ip, input),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await messaging.updateSettings(owner.id, {
      ...settings,
      messagingEnabled: true,
    });
    expect(await messaging.presence(owner.username)).toEqual({
      enabled: true,
      online: false,
    });
    await messaging.guestSend(owner.username, ip, input);
    await messaging.heartbeat(owner.id);
    expect(await messaging.presence(owner.username)).toEqual({
      enabled: true,
      online: true,
    });
    await Promise.all(
      ['Live one', 'Live two'].map((body) =>
        messaging.guestSend(owner.username, ip, { ...input, body }),
      ),
    );
    const { threads } = await messaging.inbox(owner.id, 0);
    expect(threads).toHaveLength(1);
    expect(threads[0].unread).toBe(3);
    const id = threads[0].id;
    await expect(messaging.ownerHistory(other.id, id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(
      messaging.ownerReply(other.id, id, 'Invalid'),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const { messages } = await messaging.ownerHistory(owner.id, id);
    expect(messages).toHaveLength(3);
    expect(await messaging.unreadCount(owner.id)).toEqual({ count: 1 });
    await messaging.ownerRead(owner.id, id, messages[1].id);
    expect((await messaging.inbox(owner.id, 0)).threads[0].unread).toBe(1);
    await messaging.ownerRead(owner.id, id, messages[2].id);
    await messaging.ownerRead(owner.id, id, messages[1].id);
    expect(await messaging.unreadCount(owner.id)).toEqual({ count: 0 });
    await messaging.ownerReply(owner.id, id, 'Reply');
    expect(
      (await messaging.guestHistory(owner.username, guestToken)).messages.at(
        -1,
      ),
    ).toMatchObject({ body: 'Reply', fromOwner: true });
    expect(
      (
        await messaging.guestHistory(
          owner.username,
          randomBytes(32).toString('hex'),
        )
      ).messages,
    ).toEqual([]);
    const previousCard = await cards.getPublic(owner.username);
    const renamed = `t${randomBytes(8).toString('hex')}`;
    await cards.setUsername(owner.id, renamed);
    expect((await cards.getPublic(renamed)).cardId).toBe(previousCard.cardId);
    expect((await cards.getPublic(owner.username)).cardId).toBe(
      previousCard.cardId,
    );
    expect(
      (await messaging.guestHistory(renamed, guestToken)).messages,
    ).toHaveLength(4);
    await messaging.updateSettings(owner.id, settings);
    expect(await messaging.presence(owner.username)).toEqual({
      enabled: false,
      online: false,
    });
    await expect(
      messaging.guestSend(owner.username, ip, input),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(
      (await messaging.guestHistory(owner.username, guestToken)).messages,
    ).toHaveLength(4);
  });
});
