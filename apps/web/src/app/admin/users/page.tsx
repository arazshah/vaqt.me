'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@vaqt/ui/components/ui/button';
import { AppShell } from '@/components/app-shell';
import { apiFetch } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { fa } from '@/messages/fa';

const t = fa.adminUsers;
const date = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeZone: 'Asia/Tehran',
});
interface Account {
  id: string;
  displayName: string;
  username: string | null;
  maskedPhone: string | null;
  email: string | null;
  createdAt: string;
}
interface Result {
  accounts: Account[];
  hasMore: boolean;
}

type Growth = {
  publishedTotal: number;
  periods: {
    days: number;
    newCards: number;
    referredCards: number;
    engagedCards: number;
    referralClicks: number;
  }[];
};

export default function AdminUsersPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [growth, setGrowth] = useState<Growth | null>(null);
  const [growthFailed, setGrowthFailed] = useState(false);

  useEffect(() => {
    if (user?.systemRole !== 'ADMIN' || user.mustChangePassword) return;
    let active = true;
    apiFetch<Growth>('/admin/users/growth', { method: 'POST' })
      .then((data) => {
        if (active) setGrowth(data);
      })
      .catch(() => {
        if (active) setGrowthFailed(true);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (user?.mustChangePassword) router.replace('/admin/password');
    if (user?.systemRole !== 'ADMIN' || user.mustChangePassword) return;
    let active = true;
    setFailed(false);
    setResult(null);
    apiFetch<Result>('/admin/users/list', {
      method: 'POST',
      body: JSON.stringify({ page }),
    })
      .then((data) => {
        if (active) setResult(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [loading, user, router, page, attempt]);

  return (
    <AppShell>
      {loading || !user || user.mustChangePassword ? (
        <p>{t.loading}</p>
      ) : user.systemRole !== 'ADMIN' ? (
        <p>{fa.adminSettingsPage.forbidden}</p>
      ) : (
        <section className="space-y-4">
          <h1 className="text-2xl font-semibold">{t.title}</h1>
          {growthFailed && <p role="status">دریافت گزارش رشد ممکن نشد.</p>}
          {growth && (
            <section className="space-y-3 rounded-xl border bg-card p-4">
              <h2 className="font-semibold">رشد انتشار کارت</h2>
              <p>
                کارت عمومی فعال در حال حاضر:{' '}
                {growth.publishedTotal.toLocaleString('fa-IR')}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {growth.periods.map((period) => (
                  <div key={period.days} className="rounded-lg bg-muted p-3">
                    <h3 className="font-medium">
                      {period.days.toLocaleString('fa-IR')} روز گذشته
                    </h3>
                    <p>
                      انتشار جدید: {period.newCards.toLocaleString('fa-IR')}
                    </p>
                    <p>
                      دارای تعامل: {period.engagedCards.toLocaleString('fa-IR')}
                    </p>
                    <p>
                      کلیک روی دعوت ساخت کارت:{' '}
                      {period.referralClicks.toLocaleString('fa-IR')}
                    </p>
                    <p>
                      منتشرشده پس از معرفی از کارت دیگر:{' '}
                      {period.referredCards.toLocaleString('fa-IR')}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <p className="text-muted-foreground">{t.description}</p>
          {failed ? (
            <p role="alert">
              {t.error}{' '}
              <Button onClick={() => setAttempt((n) => n + 1)}>
                {t.retry}
              </Button>
            </p>
          ) : !result ? (
            <p role="status">{t.loading}</p>
          ) : (
            <>
              {result.accounts.length ? (
                <div className="overflow-x-auto rounded-xl border">
                  <table className="w-full text-start text-sm">
                    <thead className="bg-muted">
                      <tr>
                        {[t.name, t.username, t.contact, t.date].map(
                          (label) => (
                            <th className="p-3 text-start" key={label}>
                              {label}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {result.accounts.map((account) => (
                        <tr key={account.id} className="border-t">
                          <td className="p-3">{account.displayName}</td>
                          <td className="p-3">
                            <bdi>{account.username ?? '—'}</bdi>
                          </td>
                          <td className="p-3">
                            {[account.maskedPhone, account.email]
                              .filter(Boolean)
                              .map((contact) => (
                                <div key={contact}>
                                  <bdi dir="ltr">{contact}</bdi>
                                </div>
                              ))}
                          </td>
                          <td className="whitespace-nowrap p-3">
                            {date.format(new Date(account.createdAt))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>{t.empty}</p>
              )}
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  disabled={page === 1}
                  onClick={() => setPage((n) => n - 1)}
                >
                  {t.previous}
                </Button>
                <span>{page.toLocaleString('fa-IR')}</span>
                <Button
                  variant="outline"
                  disabled={!result.hasMore}
                  onClick={() => setPage((n) => n + 1)}
                >
                  {t.next}
                </Button>
              </div>
            </>
          )}
        </section>
      )}
    </AppShell>
  );
}
