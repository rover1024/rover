import { useEffect, useState, type ReactNode } from "react";
import { SITE_COPY, type Lang } from "../../config/copy";

export interface PresenceState {
  loaded: boolean;
  online: boolean;
  appId?: string;
  appName?: string;
  category?: "coding" | "listening" | "watching" | "playing" | "browsing" | "active";
  details?: string;
  listening?: string;
  startedAt?: number;
  updatedAt?: number;
}

const POLL_INTERVAL_MS = 15_000;

export function useLivePresence(): PresenceState {
  const [state, setState] = useState<PresenceState>({
    loaded: false,
    online: false,
  });

  useEffect(() => {
    let cancelled = false;

    const fetchPresence = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch("/api/presence", { cache: "no-store" });
        if (!res.ok) throw new Error("unavailable");
        const data = await res.json();
        if (!cancelled) {
          setState({
            loaded: true,
            online: Boolean(data.online),
            appId: data.appId,
            appName: data.appName,
            category: data.category,
            details: data.details,
            listening: data.listening,
            startedAt: data.startedAt,
            updatedAt: data.updatedAt,
          });
        }
      } catch {
        if (!cancelled) {
          setState((prev) => ({ ...prev, loaded: true, online: false }));
        }
      }
    };

    fetchPresence();
    const timer = window.setInterval(fetchPresence, POLL_INTERVAL_MS);
    const onVis = () => {
      if (document.visibilityState === "visible") fetchPresence();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return state;
}

function formatElapsed(startedAt: number, now: number): string {
  const sec = Math.max(0, Math.floor((now - startedAt) / 1000));
  const hh = Math.floor(sec / 3600);
  const mm = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hh > 0 ? `${pad(hh)}:${pad(mm)}:${pad(ss)}` : `${pad(mm)}:${pad(ss)}`;
}

function formatLastSeen(
  updatedAt: number | undefined,
  now: number,
  lang: Lang,
): string {
  const p = SITE_COPY[lang].presence;
  if (!updatedAt) return p.awaySub;
  const diffMin = Math.max(0, Math.floor((now - updatedAt) / 60_000));
  if (diffMin < 1) return `${p.lastSeenPrefix} · ${p.justNow}`;
  if (diffMin < 60) {
    const unit = lang === "zh" ? ` ${p.minutesAgo}` : p.minutesAgo;
    return `${p.lastSeenPrefix} · ${diffMin}${unit}`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    const unit = lang === "zh" ? ` ${p.hoursAgo}` : p.hoursAgo;
    return `${p.lastSeenPrefix} · ${diffHr}${unit}`;
  }
  const diffDay = Math.floor(diffHr / 24);
  const unit = lang === "zh" ? ` ${p.daysAgo}` : p.daysAgo;
  return `${p.lastSeenPrefix} · ${diffDay}${unit}`;
}

function AppBrandIcon({ appId }: { appId?: string }): ReactNode {
  switch (appId) {
    case "vscode":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5">
          <path
            fill="#007ACC"
            d="M17.58 2.26 8.85 10.29 3.79 6.42 1.75 7.45v9.1l2.04 1.03 5.06-3.87 8.73 8.03 4.67-2.25V4.51l-4.67-2.25ZM4.02 14.1V9.9L6.8 12l-2.78 2.1Zm13.28 2.71L11.4 12l5.9-4.81v9.62Z"
          />
        </svg>
      );
    case "cursor":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <path
            d="M12 2 3.5 6.9v10.2L12 22l8.5-4.9V6.9L12 2Z"
            fill="#18181B"
            stroke="#71717A"
            strokeWidth="1.3"
          />
          <path d="M8 8.5 16.5 12 12 13.4 10.4 17.5 8 8.5Z" fill="#FAFAFA" />
        </svg>
      );
    case "netease":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5">
          <circle cx="12" cy="12" r="10" fill="#E60026" />
          <path
            d="M14.7 6.8c-.9-.4-2-.1-2.4.8l-1.9 4.5a2.1 2.1 0 1 0 1.4 2.7l1.6-3.8c.2-.4.6-.6 1-.4.5.2.8.8.6 1.3-.7 2.2-2.9 3.6-5.2 3-2.3-.5-3.8-2.8-3.2-5.1.5-2.1 2.4-3.6 4.5-3.6"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5">
          <rect x="2" y="4.5" width="20" height="15" rx="4.2" fill="#FF0000" />
          <path d="M10 9.1v5.8L15.4 12 10 9.1Z" fill="#FFFFFF" />
        </svg>
      );
    case "bilibili":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5">
          <path
            fill="#00AEEC"
            d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c0-.373.129-.689.386-.947.258-.257.574-.386.947-.386zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373Z"
          />
        </svg>
      );
    case "lol":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5">
          <circle cx="12" cy="12" r="9.6" fill="#091428" stroke="#C89B3C" strokeWidth="1.5" />
          <path
            d="M8.6 6.8h2.6v8.3h4.6l-.7 2.1H8.6V6.8Z"
            fill="#C8AA6E"
          />
        </svg>
      );
    case "chrome":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5">
          <circle cx="12" cy="12" r="9.6" fill="#4285F4" opacity="0.14" />
          <path
            d="M12 2.5A9.5 9.5 0 0 1 20.4 7.5H12a4.5 4.5 0 0 0-3.9 2.25L4.3 4.8A9.46 9.46 0 0 1 12 2.5Z"
            fill="#EA4335"
          />
          <path
            d="M2.5 12c0-2.8 1.2-5.3 3.1-7l3.8 6.5A4.5 4.5 0 0 0 12 16.5l-3.8 6.6A9.5 9.5 0 0 1 2.5 12Z"
            fill="#34A853"
          />
          <path
            d="M20.4 7.5A9.5 9.5 0 0 1 12 21.5c-1.35 0-2.63-.28-3.8-.8l3.8-4.2a4.5 4.5 0 0 0 3.9-6.75L20.4 7.5Z"
            fill="#FBBC05"
          />
          <circle cx="12" cy="12" r="3.7" fill="#4285F4" stroke="#FFFFFF" strokeWidth="1.2" />
        </svg>
      );
    case "edge":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5">
          <circle cx="12" cy="12" r="9.5" fill="#0EA5E9" />
          <path
            d="M7.2 14.4c0-3 2.4-5.4 5.4-5.4 1.9 0 3.5 1 4.4 2.5H10a2.8 2.8 0 0 0 2.8 3.6c1.1 0 2.1-.5 2.7-1.3l1.7 1.2A5.5 5.5 0 0 1 7.2 14.4Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case "terminal":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4.5 w-4.5 text-[var(--accent-primary)]"
        >
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </svg>
      );
    default:
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4.5 w-4.5 text-emerald-500"
        >
          <rect x="2" y="3" width="20" height="14" rx="2.5" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      );
  }
}

export default function PresenceBar({
  presence,
  lang,
}: {
  presence: PresenceState;
  lang: Lang;
}) {
  const [now, setNow] = useState<number>(() => Date.now());
  const p = SITE_COPY[lang].presence;

  useEffect(() => {
    setNow(Date.now());
    const interval = window.setInterval(
      () => setNow(Date.now()),
      presence.online ? 1000 : 30_000,
    );
    return () => window.clearInterval(interval);
  }, [presence.online]);

  if (!presence.online) {
    return (
      <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3.5 py-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-[var(--ink-muted)]" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[12.5px] font-semibold text-[var(--ink-secondary)]">
              {p.offlineTitle}
            </span>
          </div>
          <p className="truncate font-mono text-[11px] text-[var(--ink-muted)]">
            {formatLastSeen(presence.updatedAt, now, lang)}
          </p>
        </div>
      </div>
    );
  }

  const category = presence.category || "active";
  const verb = p.verbs[category] || p.verbs.active;
  const headline =
    presence.appId === "desktop"
      ? verb
      : `${verb} ${presence.appName || ""}`.trim();
  const subline =
    presence.details && presence.listening
      ? `${presence.details} · ♪ ${presence.listening}`
      : presence.details ||
        (presence.listening ? `♪ ${presence.listening}` : p.onlineBadge);

  return (
    <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3.5 py-2.5 transition-colors hover:border-[var(--border-strong)]">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-2xs">
        <AppBrandIcon appId={presence.appId} />
        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-[var(--surface-card)] bg-emerald-400" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[12.5px] font-semibold text-[var(--ink-primary)]">
            {headline}
          </span>
          {presence.startedAt ? (
            <span className="shrink-0 rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-emerald-600 dark:text-emerald-400">
              {formatElapsed(presence.startedAt, now)}
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 truncate text-[11.5px] text-[var(--ink-secondary)]">
          {subline}
        </p>
      </div>
    </div>
  );
}
