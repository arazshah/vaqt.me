import type { CardCategory } from '@vaqt/shared';

import type { BusinessCardLink } from '@/components/domain/business-card';

/** Latin-only demo identity per category (Persian names live in fa.ts). */
export const DEMO_USERNAME: Record<CardCategory, string> = {
  health: 'sara_ahmadi',
  legal: 'mehdi_kiani',
  counseling: 'negar_mousavi',
  education: 'parastoo_r',
  tech: 'amir_naderi',
  creative: 'melika_s',
  beauty: 'elham_karimi',
  realestate: 'kamran_h',
  business: 'shahram_f',
  fitness: 'yeganeh_a',
};

export const DEMO_PHONE = '0912 345 6789';

export const DEMO_LINKS: BusinessCardLink[] = [
  { kind: 'ble', value: 'vaqt_me' },
  { kind: 'whatsapp', value: '9123456789' },
  { kind: 'instagram', value: 'vaqt.me' },
  { kind: 'website', value: 'vaqt.me' },
];

export const QR_DEMO_URL = 'https://vaqt.me';
