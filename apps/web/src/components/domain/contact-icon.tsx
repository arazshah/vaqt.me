import type { LinkKind } from '@vaqt/shared';

const paths: Record<LinkKind, string> = {
  ble: 'M20 11a8 7 0 0 1-8 7H8l-4 3 1-5a7 7 0 1 1 15-5ZM8 11l3 3 5-6',
  eitaa: 'M12 3 3 11l9 9 9-9-9-8Zm-1 5-4 4 5 5m2-9 4 4-4 4',
  rubika: 'm12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 9 8-4.5M12 12 4 7.5m8 4.5v9',
  whatsapp: 'M20.5 11.6a8.5 8.5 0 0 1-12.4 7.6L4 20.4l1.1-4A8.5 8.5 0 1 1 20.5 11.6ZM9 8l-1 1c0 3 4 7 7 7l1-1-2-2-1 1c-1.6-.6-2.5-1.5-3-3l1-1-2-2Z',
  telegram: 'm3 11 18-7-4 16-6-5-3 3v-5l-5-2Zm5 2 9-6-6 8',
  instagram: 'M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Zm8 9a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm1-5h.01',
  linkedin: 'M5 10v9M5 5h.01M10 19v-9m0 4a4 4 0 0 1 8 0v5',
  aparat: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 8l7 4-7 4V8Z',
  website: 'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0ZM3 12h18m-9-9c-5 5-5 13 0 18m0-18c5 5 5 13 0 18',
};

export function ContactIcon({ kind }: { kind: LinkKind }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-[1em] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[kind]} />
    </svg>
  );
}
