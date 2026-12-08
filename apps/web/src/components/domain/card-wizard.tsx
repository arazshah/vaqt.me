'use client';

import Link from 'next/link';
import { useState } from 'react';
import { normalizeContactPhone, usernameSchema } from '@vaqt/shared';
import { Button } from '@vaqt/ui/components/ui/button';
import { Input } from '@vaqt/ui/components/ui/input';
import { Label } from '@vaqt/ui/components/ui/label';
import { CardPreview } from '@/components/domain/card-preview';
import { QrCode } from '@/components/domain/qr-code';
import { useOrigin } from '@/lib/use-origin';
import type { useCardDraft } from '@/lib/use-card-draft';
import { fa } from '@/messages/fa';

export function CardWizard({
  form,
  onDone,
}: {
  form: ReturnType<typeof useCardDraft>;
  onDone: () => void;
}) {
  const { draft, patch } = form;
  const origin = useOrigin();
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [published, setPublished] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = `${origin}/${draft.username ?? ''}`;

  async function publish() {
    setError('');
    const username = usernameSchema.safeParse(address);
    if (!username.success) return setError(fa.cardEditPage.addressHelp);
    if (draft.displayName.trim().length < 2) return setError(fa.editor.invalid);
    if (!draft.headline.trim())
      return setError('تخصص یا عنوان حرفه‌ای خود را وارد کنید.');
    if (!normalizeContactPhone(draft.contactPhone))
      return setError('شماره تماس عمومی معتبر وارد کنید.');
    setBusy(true);
    try {
      if (!(await form.save())) return setError(fa.editor.autosave.error);
      const error = await form.saveUsername(username.data);
      if (error) return setError(error);
      setPublished(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6 md:grid-cols-2">
      <section className="space-y-4 rounded-3xl border bg-card p-5">
        <h1 className="text-xl font-bold">
          {published ? 'کارت شما منتشر شد' : 'کارت ویزیت دیجیتال خود را بسازید'}
        </h1>
        {published ? (
          <>
            <a href={url} dir="ltr" className="block break-all text-primary">
              {url}
            </a>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() =>
                  void (async () => {
                    try {
                      if (navigator.share) await navigator.share({ url });
                      else {
                        await navigator.clipboard.writeText(url);
                        setCopied(true);
                      }
                    } catch {
                      setCopied(false);
                    }
                  })()
                }
              >
                {copied ? 'لینک کپی شد' : 'ارسال لینک'}
              </Button>
              <Button
                variant="outline"
                aria-expanded={showQr}
                onClick={() => setShowQr(!showQr)}
              >
                نمایش QR برای اسکن
              </Button>
            </div>
            {showQr && (
              <div className="w-fit rounded-xl bg-white p-3">
                <QrCode value={url + '?src=qr-office'} label={url} />
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={onDone}>
                ویرایش و تکمیل کارت
              </Button>
              <Button variant="ghost" asChild>
                <Link href="/card">پیشخوان</Link>
              </Button>
            </div>
          </>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void publish();
            }}
          >
            <div>
              <Label htmlFor="quick-name">نام نمایشی</Label>
              <Input
                id="quick-name"
                required
                maxLength={50}
                value={draft.displayName}
                onChange={(e) => patch({ displayName: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="quick-headline">تخصص یا عنوان حرفه‌ای</Label>
              <Input
                id="quick-headline"
                required
                maxLength={120}
                value={draft.headline}
                onChange={(e) => patch({ headline: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="quick-address">نشانی کارت در وقت من</Label>
              <Input
                id="quick-address"
                dir="ltr"
                required
                maxLength={30}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="quick-phone">شماره تماس عمومی</Label>
              <Input
                id="quick-phone"
                dir="ltr"
                type="tel"
                required
                value={draft.contactPhone}
                onChange={(e) => patch({ contactPhone: e.target.value })}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                این شماره روی کارت عمومی نمایش داده می‌شود.
              </p>
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? 'در حال انتشار…' : 'انتشار کارت'}
            </Button>
          </form>
        )}
      </section>
      <aside className="mx-auto w-full max-w-xs">
        <h2 className="mb-2 text-sm font-medium">پیش‌نمایش کارت</h2>
        <CardPreview
          displayName={draft.displayName}
          headline={draft.headline}
          city={draft.city}
          category={draft.category}
          avatarUrl={draft.avatarUrl}
          linkKinds={[]}
        />
      </aside>
    </div>
  );
}
