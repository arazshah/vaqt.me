'use client';

import {
  useCallback,
  useEffect,
  useState,
  useRef,
  type FormEvent,
  type ReactNode,
} from 'react';
import type { CardMessageHistory, CardMessageView } from '@vaqt/shared';
import { Button } from '@vaqt/ui/components/ui/button';
import { Textarea } from '@vaqt/ui/components/ui/textarea';

interface Props {
  load: (before?: number) => Promise<CardMessageHistory>;
  send?: (body: string) => Promise<unknown>;
  ownSide: boolean;
  acknowledge?: (through: number) => Promise<unknown>;
  composer?: ReactNode;
}

const timeFormat = new Intl.DateTimeFormat('fa-IR', {
  timeZone: 'Asia/Tehran',
  dateStyle: 'short',
  timeStyle: 'short',
});

export function CardConversation({
  load,
  send,
  ownSide,
  composer,
  acknowledge,
}: Props) {
  const [history, setHistory] = useState<CardMessageHistory | null>(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [olderBusy, setOlderBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const latestLoaded = useRef<number | undefined>(undefined);
  const latestAcknowledged = useRef<number | undefined>(undefined);
  const newestId = history?.messages.at(-1)?.id;

  useEffect(() => {
    const element = viewport.current;
    if (element && followLatest.current)
      element.scrollTop = element.scrollHeight;
  }, [newestId]);

  const merge = useCallback((incoming: CardMessageHistory, older = false) => {
    setHistory((previous) => {
      const byId = new Map<number, CardMessageView>();
      for (const item of [
        ...(previous?.messages ?? []),
        ...incoming.messages,
      ]) {
        byId.set(item.id, item);
      }
      const messages = [...byId.values()].sort((a, b) => a.id - b.id);
      return {
        messages,
        hasOlder:
          !older && previous && previous.messages.length > 0
            ? previous.hasOlder
            : incoming.hasOlder,
      };
    });
  }, []);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        if (!document.hidden) {
          const result = await load();
          const latest = result.messages.at(-1)?.id;
          const previous = latestLoaded.current;
          const messages = [...result.messages];
          let page = result;
          // Walk back to the last displayed message before committing a newer batch.
          while (active && previous !== undefined && page.hasOlder) {
            const first = page.messages.at(0)?.id;
            if (first === undefined || first <= previous) break;
            page = await load(first);
            messages.push(...page.messages);
          }
          if (active) {
            merge({ ...result, messages });
            latestLoaded.current = latest ?? previous ?? 0;
            setLoadError(false);
            if (
              acknowledge &&
              latest !== undefined &&
              latest !== latestAcknowledged.current
            ) {
              await acknowledge(latest);
              latestAcknowledged.current = latest;
            }
          }
        }
      } catch {
        if (active) setLoadError(true);
      } finally {
        if (active) timer = setTimeout(() => void poll(), 3500);
      }
    }
    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [acknowledge, load, merge]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!send || !body.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await send(body.trim());
      setBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'پیام ارسال نشد.');
    } finally {
      setBusy(false);
    }
  }

  async function older() {
    const first = history?.messages[0];
    if (!first || olderBusy) return;
    setOlderBusy(true);
    setError('');
    try {
      merge(await load(first.id), true);
    } catch {
      setError('بارگذاری پیام‌های قبلی ناموفق بود.');
    } finally {
      setOlderBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {loadError ? (
        <p role="status" className="text-sm text-muted-foreground">
          ارتباط قطع شده است. در حال تلاش دوباره…
        </p>
      ) : null}
      {!history && !loadError ? (
        <p className="text-sm">در حال بارگذاری گفت‌وگو…</p>
      ) : null}
      {history?.messages.length ? (
        <div
          ref={viewport}
          onScroll={(event) => {
            const { scrollHeight, scrollTop, clientHeight } =
              event.currentTarget;
            followLatest.current = scrollHeight - scrollTop - clientHeight < 48;
          }}
          className="max-h-80 overflow-y-auto rounded-xl bg-muted/50 p-3"
        >
          {history.hasOlder ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={olderBusy}
              onClick={() => void older()}
            >
              پیام‌های قبلی
            </Button>
          ) : null}
          <ol className="mt-2 flex flex-col gap-2">
            {history.messages.map((message) => (
              <li
                key={message.id}
                className={`max-w-[90%] rounded-xl border p-2 text-sm ${message.fromOwner === ownSide ? 'self-start bg-card' : 'self-end bg-muted'}`}
              >
                <p dir="auto" className="whitespace-pre-wrap break-words">
                  {message.body}
                </p>
                <time
                  dateTime={message.createdAt}
                  className="mt-1 block text-xs text-muted-foreground"
                >
                  {timeFormat.format(new Date(message.createdAt))}
                </time>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
      {send ? (
        <form className="space-y-2" onSubmit={(event) => void submit(event)}>
          {composer}
          <label className="block text-sm font-medium">
            متن پیام
            <Textarea
              value={body}
              rows={3}
              maxLength={2000}
              required
              onChange={(event) => {
                setBody(event.target.value);
              }}
            />
          </label>
          <Button type="submit" disabled={busy || !body.trim()}>
            {busy ? 'در حال ارسال…' : 'ارسال پیام'}
          </Button>
        </form>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
