'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { cardContactSchema, type CardContactSettings } from '@vaqt/shared';
import { Button } from '@vaqt/ui/components/ui/button';
import { Input } from '@vaqt/ui/components/ui/input';
import { AppShell } from '@/components/app-shell';
import { cardMessagePost } from '@/lib/card-messaging';
import { useAuth } from '@/lib/auth-context';

const fields = [
  {
    key: 'contactEmail',
    show: 'showEmail',
    label: 'ایمیل کاری',
    type: 'email',
    example: 'name@example.com',
  },
  {
    key: 'bankCardNumber',
    show: 'showBankCard',
    label: 'شماره کارت بانکی',
    type: 'text',
    example: '۱۶ رقم',
  },
  {
    key: 'iban',
    show: 'showIban',
    label: 'شماره شبا',
    type: 'text',
    example: 'IR + ۲۴ رقم',
  },
] as const;

export default function CardContactPage() {
  const { user, loading } = useAuth();
  const [settings, setSettings] = useState<CardContactSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    cardMessagePost<CardContactSettings>('me/settings')
      .then((value) => {
        if (active) setSettings(value);
      })
      .catch(() => {
        if (active) setFeedback('بارگذاری تنظیمات ناموفق بود.');
      });
    return () => {
      active = false;
    };
  }, [user]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings || busy) return;
    const parsed = cardContactSchema.safeParse({
      ...settings,
      contactEmail: settings.contactEmail?.trim() || null,
      bankCardNumber: settings.bankCardNumber?.trim() || null,
      iban: settings.iban?.trim() || null,
      showEmail: !!settings.contactEmail?.trim() && settings.showEmail,
      showBankCard: !!settings.bankCardNumber?.trim() && settings.showBankCard,
      showIban: !!settings.iban?.trim() && settings.showIban,
    });
    if (!parsed.success) {
      setFeedback(
        parsed.error.issues[0]?.message ?? 'اطلاعات واردشده را بررسی کنید.',
      );
      return;
    }
    setBusy(true);
    setFeedback('');
    try {
      setSettings(
        await cardMessagePost<CardContactSettings>(
          'me/settings/update',
          parsed.data,
        ),
      );
      setFeedback('تنظیمات ذخیره شد.');
    } catch (error) {
      setFeedback(
        error instanceof Error ? error.message : 'ذخیره تنظیمات ناموفق بود.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="text-xl font-bold">اطلاعات تماس و بانکی</h1>
        {!loading && !user ? <Link href="/login">ورود به حساب</Link> : null}
        {user && !settings && !feedback ? <p>در حال بارگذاری…</p> : null}
        {user && settings ? (
          <form
            onSubmit={(event) => void save(event)}
            className="space-y-5 rounded-2xl border bg-card p-5"
          >
            <fieldset disabled={busy} className="space-y-5">
              {fields.map(({ key, show, label, type, example }) => (
                <div key={key} className="space-y-2">
                  <label htmlFor={key} className="block text-sm font-medium">
                    {label}
                  </label>
                  <Input
                    id={key}
                    dir="ltr"
                    type={type}
                    maxLength={key === 'contactEmail' ? 254 : 64}
                    inputMode={key === 'bankCardNumber' ? 'numeric' : undefined}
                    placeholder={example}
                    value={settings[key] ?? ''}
                    onChange={(event) => {
                      setFeedback('');
                      setSettings({ ...settings, [key]: event.target.value });
                    }}
                  />
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={settings[show]}
                      onChange={(event) => {
                        setFeedback('');
                        setSettings({
                          ...settings,
                          [show]: event.target.checked,
                        });
                      }}
                    />
                    نمایش {label} در کارت عمومی
                  </label>
                </div>
              ))}
              <div className="space-y-2 border-t pt-4">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={settings.messagingEnabled}
                    onChange={(event) => {
                      setFeedback('');
                      setSettings({
                        ...settings,
                        messagingEnabled: event.target.checked,
                      });
                    }}
                  />
                  اجازه ارسال پیام از کارت عمومی
                </label>
                <Link
                  href="/card/inbox"
                  className="text-sm text-primary underline"
                >
                  رفتن به صندوق پیام
                </Link>
              </div>
              <Button type="submit">
                {busy ? 'در حال ذخیره…' : 'ذخیره تنظیمات'}
              </Button>
            </fieldset>
          </form>
        ) : null}
        <p role="status" className="text-sm">
          {feedback}
        </p>
      </div>
    </AppShell>
  );
}
