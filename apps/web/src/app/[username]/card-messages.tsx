'use client';

import { useCallback, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import type { CardMessageHistory } from '@vaqt/shared';
import { Button } from '@vaqt/ui/components/ui/button';
import { Input } from '@vaqt/ui/components/ui/input';
import dynamic from 'next/dynamic';
import { apiFetch } from '@/lib/api-client';
import { cardMessagePost } from '@/lib/card-messaging';

const CardConversation = dynamic(() =>
  import('@/components/domain/card-conversation').then(
    (module) => module.CardConversation,
  ),
);

interface Presence {
  enabled: boolean;
  online: boolean;
}

export function CardMessages({
  cardId,
  username,
  enabled,
}: {
  cardId: string;
  username: string;
  enabled: boolean;
}) {
  const [presence, setPresence] = useState<Presence>({
    enabled,
    online: false,
  });
  const [token, setToken] = useState('');
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const path = encodeURIComponent(username);
  const storageKey = `vaqt:card-message-id:${cardId}`;

  useEffect(() => {
    try {
      const previous = localStorage.getItem(storageKey);
      if (previous && /^[a-f0-9]{64}$/.test(previous)) setToken(previous);
    } catch {
      // The current tab can still hold the conversation in memory.
    }
  }, [storageKey]);

  useEffect(() => {
    if (!enabled && !token) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        if (!document.hidden) {
          const value = await apiFetch<Presence>(
            `/card-messaging/${path}/presence`,
            undefined,
            { redirectOnAuthFailure: false },
          );
          if (active) setPresence(value);
        }
      } catch {
        if (active) setPresence((current) => ({ ...current, online: false }));
      } finally {
        if (active) timer = setTimeout(() => void check(), open ? 8000 : 20000);
      }
    }
    void check();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [enabled, open, path, token]);

  function toggle() {
    if (!token) {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      setToken(
        Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
          '',
        ),
      );
    }
    setOpen(!open);
  }

  const load = useCallback(
    (before?: number) =>
      cardMessagePost<CardMessageHistory>(
        `${path}/history`,
        { guestToken: token, before },
        true,
      ),
    [path, token],
  );

  async function send(body: string) {
    await cardMessagePost(
      `${path}/send`,
      { guestToken: token, guestName: name.trim(), body },
      true,
    );
    try {
      localStorage.setItem(storageKey, token);
    } catch {
      // The reply remains available while this tab stays open.
    }
    setSent(true);
  }

  if (!presence.enabled && !token) return null;
  const title = presence.online
    ? 'چت آنلاین'
    : presence.enabled
      ? 'گذاشتن پیام'
      : 'گفت‌وگوی قبلی';

  return (
    <section className="cv-panel space-y-3 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <MessageCircle className="size-5" aria-hidden="true" />
          {title}
        </h2>
        <Button
          type="button"
          variant="outline"
          aria-expanded={open}
          onClick={toggle}
        >
          {open ? 'بستن گفت‌وگو' : title}
        </Button>
      </div>
      {open && token ? (
        <>
          <p className="text-sm text-muted-foreground">
            {presence.online
              ? 'صاحب کارت در صندوق پیام حضور دارد.'
              : presence.enabled
                ? 'صاحب کارت اکنون در صندوق پیام حضور ندارد. پاسخ را در همین مرورگر ببینید.'
                : 'دریافت پیام جدید برای این کارت غیرفعال است.'}
          </p>
          <CardConversation
            load={load}
            send={presence.enabled ? send : undefined}
            ownSide={false}
            composer={
              <label className="block text-sm font-medium">
                نام شما
                <Input
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                  }}
                  maxLength={60}
                  required
                />
              </label>
            }
          />
          {sent ? (
            <p role="status" className="text-sm text-primary">
              پیام شما ثبت شد.
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
