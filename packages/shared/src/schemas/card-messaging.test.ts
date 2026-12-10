import { describe, expect, it } from 'vitest';
import { cardContactSchema } from './card-messaging';

const unlisted = {
  contactEmail: null,
  bankCardNumber: null,
  iban: null,
  showEmail: false,
  showBankCard: false,
  showIban: false,
  messagingEnabled: false,
};

describe('card contact settings', () => {
  it('accepts Persian digits and normalizes bank identifiers', () => {
    expect(
      cardContactSchema.parse({
        ...unlisted,
        bankCardNumber: '۱۲۳۴-۵۶۷۸-۹۰۱۲-۳۴۵۶',
        iban: 'ir۰۶ ۲۹۶۰ ۰۰۰۰ ۰۰۱۰ ۰۳۲۴ ۲۰۰۰ ۰۱',
      }),
    ).toMatchObject({
      bankCardNumber: '1234567890123456',
      iban: 'IR062960000000100324200001',
    });
  });

  it.each(['invalid', 'IR002960000000100324200001'])(
    'rejects invalid IBAN %s without throwing',
    (iban) => {
      expect(cardContactSchema.safeParse({ ...unlisted, iban }).success).toBe(
        false,
      );
    },
  );
});
