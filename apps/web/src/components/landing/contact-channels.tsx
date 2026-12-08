import { LINK_KINDS, type LinkKind } from '@vaqt/shared';

import { ContactIcon } from '@/components/domain/contact-icon';
import { LINK_META } from '@/lib/link-meta';

const names: Record<LinkKind, string> = {
  ble: 'بله',
  eitaa: 'ایتا',
  rubika: 'روبیکا',
  whatsapp: 'واتس‌اپ',
  telegram: 'تلگرام',
  instagram: 'اینستاگرام',
  linkedin: 'لینکدین',
  aparat: 'آپارات',
  website: 'وب‌سایت',
};

export function ContactChannels() {
  return (
    <section
      id="contact-channels"
      className="scroll-mt-20 border-y bg-muted/30 py-10 sm:py-14"
      aria-labelledby="contact-channels-title"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2
          id="contact-channels-title"
          className="text-xl font-extrabold sm:text-2xl"
        >
          همه راه‌های ارتباطی شما در یک کارت
        </h2>
        <p className="mb-6 mt-2 text-sm leading-7 text-muted-foreground">
          هر کانالی را که استفاده می‌کنید، به کارت ویزیت دیجیتال خود اضافه کنید.
        </p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-9">
          {LINK_KINDS.map((kind) => (
            <li
              key={kind}
              className="flex items-center gap-2 rounded-2xl border bg-card p-3 lg:flex-col lg:text-center"
            >
              <span
                className="grid size-10 shrink-0 place-items-center rounded-xl text-xl text-white"
                style={{ backgroundColor: LINK_META[kind].bg }}
              >
                <ContactIcon kind={kind} />
              </span>
              <span className="text-sm font-semibold">{names[kind]}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
