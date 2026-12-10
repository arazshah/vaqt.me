import { z } from 'zod';
import { toLatinDigits } from '../utils/normalize-phone';

const email = z.string().email('ایمیل معتبر نیست').max(254);
const bankValue = (pattern: RegExp, message: string) =>
  z
    .string()
    .max(64)
    .transform((value) =>
      toLatinDigits(value).replace(/[\s-]/g, '').toUpperCase(),
    )
    .pipe(z.string().regex(pattern, message));

export const cardContactSchema = z.object({
  contactEmail: email.nullable(),
  bankCardNumber: bankValue(
    /^\d{16}$/,
    'شماره کارت باید ۱۶ رقم باشد',
  ).nullable(),
  iban: bankValue(/^IR\d{24}$/, 'شبا باید با IR شروع شود و ۲۴ رقم داشته باشد')
    .pipe(
      z
        .string()
        .refine(
          (value) =>
            BigInt(value.slice(4) + '1827' + value.slice(2, 4)) % 97n === 1n,
          'شماره شبا معتبر نیست',
        ),
    )
    .nullable(),
  showEmail: z.boolean(),
  showBankCard: z.boolean(),
  showIban: z.boolean(),
  messagingEnabled: z.boolean(),
});
export type CardContactSettings = z.infer<typeof cardContactSchema>;

const guestToken = z.string().regex(/^[a-f0-9]{64}$/);
const messageBody = z.string().trim().min(1).max(2000);
const before = z.number().int().positive().max(2147483647).optional();

export const guestHistorySchema = z.object({ guestToken, before });
export const guestMessageSchema = z.object({
  guestToken,
  guestName: z.string().trim().min(1).max(60),
  body: messageBody,
});
export const ownerThreadSchema = z.object({
  threadId: z.string().cuid(),
  before,
});
export const ownerReadSchema = ownerThreadSchema
  .pick({ threadId: true })
  .extend({
    through: z.number().int().positive().max(2147483647),
  });
export const ownerReplySchema = ownerThreadSchema
  .pick({ threadId: true })
  .extend({
    body: messageBody,
  });
export const inboxPageSchema = z.object({
  page: z.number().int().min(0).max(10000).default(0),
});

export interface CardMessageView {
  id: number;
  fromOwner: boolean;
  body: string;
  createdAt: string;
}

export interface CardMessageHistory {
  messages: CardMessageView[];
  hasOlder: boolean;
}

export interface CardInboxPage {
  threads: {
    id: string;
    guestName: string;
    unread: number;
    updatedAt: string;
  }[];
  hasNext: boolean;
}
