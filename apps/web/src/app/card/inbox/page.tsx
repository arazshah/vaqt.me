'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { CardInboxPage, CardMessageHistory } from '@vaqt/shared';
import { Button } from '@vaqt/ui/components/ui/button';
import { AppShell } from '@/components/app-shell';
import { CardConversation } from '@/components/domain/card-conversation';
import { cardMessagePost } from '@/lib/card-messaging';
import { useAuth } from '@/lib/auth-context';

export default function CardInboxPage() {
  const { user, loading } = useAuth();
  const [page, setPage] = useState(0);
  const [inbox, setInbox] = useState<CardInboxPage | null>(null);
  const [selected, setSelected] = useState<{
    id: string;
    guestName: string;
  } | null>(null);
  const [present, setPresent] = useState(false);
  const [error, setError] = useState(false);
  const threadId = selected?.id;

  useEffect(() => {
    if (!user) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        if (!document.hidden) {
          const [data, presence] = await Promise.all([
            cardMessagePost<CardInboxPage>('me/inbox', { page }),
            cardMessagePost<{ enabled: boolean }>('me/heartbeat'),
          ]);
          if (active) {
            setInbox(data);
            setPresent(presence.enabled);
            setError(false);
          }
        }
      } catch {
        if (active) {
          setError(true);
          setPresent(false);
        }
      } finally {
        if (active) timer = setTimeout(() => void poll(), 8000);
      }
    }
    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [user, page]);

  const load = useCallback(
    (before?: number) =>
      cardMessagePost<CardMessageHistory>('me/thread', { threadId, before }),
    [threadId],
  );

  const acknowledge = useCallback(
    (through: number) => cardMessagePost('me/read', { threadId, through }),
    [threadId],
  );

  function changePage(next: number) {
    setInbox(null);
    setPage(next);
  }

  return (
    <AppShell wide>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold">صندوق پیام کارت</h1>
          <Button asChild size="sm" variant="outline">
            <Link href="/card/contact">تنظیمات دریافت پیام</Link>
          </Button>
        </div>
        {!loading && !user ? <Link href="/login">ورود به حساب</Link> : null}
        {user ? (
          <>
            <p className="text-sm text-muted-foreground">
              {present
                ? 'تا وقتی این صفحه فعال است، کارت شما آنلاین دیده می‌شود.'
                : 'وقتی پیام‌رسانی فعال باشد، باز بودن این صفحه وضعیت آنلاین را نشان می‌دهد.'}
            </p>
            {error ? (
              <p role="status" className="text-sm text-destructive">
                بارگذاری صندوق پیام ناموفق بود. در حال تلاش دوباره…
              </p>
            ) : null}
            <div className="grid gap-4 md:grid-cols-[minmax(12rem,1fr)_2fr]">
              <section className="space-y-2 rounded-2xl border bg-card p-4">
                <h2 className="font-semibold">گفت‌وگوها</h2>
                {!inbox && !error ? (
                  <p className="text-sm">در حال بارگذاری…</p>
                ) : null}
                {inbox?.threads.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    پیامی در این صفحه نیست.
                  </p>
                ) : null}
                {inbox?.threads.map((thread) => (
                  <button
                    type="button"
                    key={thread.id}
                    aria-pressed={thread.id === threadId}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-start text-sm hover:bg-muted aria-pressed:bg-muted"
                    onClick={() => {
                      setSelected(thread);
                    }}
                  >
                    <bdi className="min-w-0 break-words">
                      {thread.guestName}
                    </bdi>
                    {thread.unread > 0 ? (
                      <span
                        className="shrink-0 rounded-full bg-primary px-2 text-primary-foreground"
                        aria-label="پیام‌های خوانده‌نشده"
                      >
                        {thread.unread.toLocaleString('fa-IR')}
                      </span>
                    ) : null}
                  </button>
                ))}
                {page > 0 || inbox?.hasNext ? (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page === 0}
                      onClick={() => {
                        changePage(page - 1);
                      }}
                    >
                      قبلی
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!inbox?.hasNext}
                      onClick={() => {
                        changePage(page + 1);
                      }}
                    >
                      بعدی
                    </Button>
                  </div>
                ) : null}
              </section>
              <section className="space-y-3 rounded-2xl border bg-card p-4">
                {selected ? (
                  <>
                    <h2 className="font-semibold">
                      گفت‌وگو با <bdi>{selected.guestName}</bdi>
                    </h2>
                    <CardConversation
                      key={selected.id}
                      load={load}
                      acknowledge={acknowledge}
                      ownSide
                      send={(body) =>
                        cardMessagePost('me/reply', { threadId, body })
                      }
                    />
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    برای خواندن پیام‌ها یک گفت‌وگو را انتخاب کنید.
                  </p>
                )}
              </section>
            </div>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
