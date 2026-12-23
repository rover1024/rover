import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  SITE_COPY,
  SITE_META,
  SOCIAL_LINKS,
  type Lang,
  type SocialLinkItem,
} from "../../config/copy";
import { preloadCarAssets } from "../../lib/carPreload";
import { setTheme } from "../../lib/theme";
import AmbientBackground from "./AmbientBackground";
import MapCard from "./MapCard";
import PresenceBar, { useLivePresence } from "./PresenceBar";
import { techBadges, TechLogoIcon } from "./techLogos";

const CarScene = lazy(() => import("./CarScene"));

interface BentoHomeProps {
  avatarUrl: string;
  name: string;
  initialLang?: Lang;
}

const SOCIAL_ICONS: Record<SocialLinkItem["id"], ReactNode> = {
  github: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-[18px] w-[18px]">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.17c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.07.78 2.15v3.19c0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  ),
  x: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-[17px] w-[17px]">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  ),
  bilibili: (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]">
      <path
        fill="#00AEEC"
        d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c0-.373.129-.689.386-.947.258-.257.574-.386.947-.386zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373Z"
      />
    </svg>
  ),
  juejin: (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]">
      <path
        fill="#1E80FF"
        d="m12 14.316 7.454-5.88-2.022-1.625L12 11.1l-.004.003-5.432-4.288-2.02 1.624 7.452 5.88Zm0-7.247 2.89-2.298L12 2.453l-.004-.005-2.884 2.318 2.884 2.3Zm0 11.266-.005.002-9.975-7.87L0 12.088l.194.156 11.803 9.308 7.463-5.885L24 12.085l-2.023-1.624Z"
      />
    </svg>
  ),
  email: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[18px] w-[18px]"
    >
      <rect x="2" y="4" width="20" height="16" rx="2.5" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  ),
};

/**
 * Dual-layer CSS Grid text slot that always reserves max(height(zh), height(en))
 * and max(width(zh), width(en)) automatically at every breakpoint, guaranteeing
 * 0px layout shift and smooth opacity cross-fade on language toggle without clipping.
 */
function LangText({
  lang,
  zh,
  en,
  className = "",
  itemClassName = "",
  align = "start",
  inline = false,
}: {
  lang: Lang;
  zh: ReactNode;
  en: ReactNode;
  className?: string;
  itemClassName?: string;
  align?: "start" | "end" | "center";
  inline?: boolean;
}) {
  const alignClass =
    align === "end"
      ? "justify-items-end text-right"
      : align === "center"
        ? "justify-items-center text-center"
        : "justify-items-start text-left";

  return (
    <span
      className={`${inline ? "inline-grid" : "grid"} grid-cols-1 ${alignClass} ${className}`}
    >
      <span
        className={`col-start-1 row-start-1 transition-opacity duration-200 motion-reduce:transition-none ${
          lang === "zh"
            ? "opacity-100 visible"
            : "pointer-events-none invisible select-none opacity-0"
        } ${itemClassName}`}
        aria-hidden={lang !== "zh"}
      >
        {zh}
      </span>
      <span
        className={`col-start-1 row-start-1 transition-opacity duration-200 motion-reduce:transition-none ${
          lang === "en"
            ? "opacity-100 visible"
            : "pointer-events-none invisible select-none opacity-0"
        } ${itemClassName}`}
        aria-hidden={lang !== "en"}
      >
        {en}
      </span>
    </span>
  );
}

const ZH = SITE_COPY.zh;
const EN = SITE_COPY.en;

function delayStyle(ms: number): CSSProperties {
  return { "--enter-delay": `${ms}ms` } as CSSProperties;
}

export default function BentoHome({
  avatarUrl,
  name,
  initialLang = "zh",
}: BentoHomeProps) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [isDark, setIsDark] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState(true);
  const [mountCar, setMountCar] = useState(false);
  const [carReady, setCarReady] = useState(false);
  const [activeProject, setActiveProject] = useState<string>(
    ZH.projects[0].id,
  );
  const [imgSrc, setImgSrc] = useState(avatarUrl || "/github-avatar.png");
  const presence = useLivePresence();
  const rectCacheRef = useRef<WeakMap<HTMLElement, DOMRect>>(new WeakMap());

  useEffect(() => {
    const savedLang = localStorage.getItem("rover-lang");
    if (savedLang === "zh" || savedLang === "en") {
      setLang(savedLang);
      document.documentElement.lang = savedLang === "zh" ? "zh-CN" : "en";
      document.title = SITE_COPY[savedLang].pageTitle;
    }
    const savedSnow = localStorage.getItem("rover-snow");
    if (savedSnow === "off") {
      setSnowEnabled(false);
    }
    const syncTheme = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    // Fire 3D model + HDR downloads concurrently with CarScene chunk right after first paint
    const raf = window.requestAnimationFrame(() => {
      preloadCarAssets();
      setMountCar(true);
    });

    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  const handleLangToggle = (next: Lang) => {
    if (next === lang) return;
    setLang(next);
    localStorage.setItem("rover-lang", next);
    document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
    document.title = SITE_COPY[next].pageTitle;
  };

  const handleSnowToggle = () => {
    setSnowEnabled((prev) => {
      const next = !prev;
      localStorage.setItem("rover-snow", next ? "on" : "off");
      return next;
    });
  };

  const handleThemeToggle = () => {
    setTheme(isDark ? "light" : "dark");
  };

  const handleCarReady = useCallback(() => {
    setCarReady(true);
  }, []);

  const handleSpotlightEnter = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      rectCacheRef.current.set(
        e.currentTarget,
        e.currentTarget.getBoundingClientRect(),
      );
    },
    [],
  );

  const handleSpotlight = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    let rect = rectCacheRef.current.get(el);
    if (!rect) {
      rect = el.getBoundingClientRect();
      rectCacheRef.current.set(el, rect);
    }
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
  }, []);

  const c = SITE_COPY[lang];

  return (
    <>
      <AmbientBackground enabled={snowEnabled} isDark={isDark} />

      <div
        data-ambient={snowEnabled ? "active" : "off"}
        className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1160px] flex-col justify-center px-3.5 py-5 sm:px-6 sm:py-7 lg:py-9"
      >
        {/* Minimal Floating Utility Header — single row even on 375px iOS */}
        <header className="bento-enter bento-enter-header mb-3.5 flex items-center justify-between gap-2 px-0.5 sm:mb-4 sm:px-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent-primary)] shadow-[0_0_10px_var(--accent-primary)]" />
            <span className="truncate font-mono text-xs font-medium tracking-wide text-[var(--ink-secondary)]">
              {SITE_META.domain}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Snowfall Toggle (WCAG pause/stop control) */}
            <button
              type="button"
              onClick={handleSnowToggle}
              aria-label={snowEnabled ? c.snow.on : c.snow.off}
              title={snowEnabled ? c.snow.on : c.snow.off}
              className={`flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-2.5 font-mono text-[11px] font-medium shadow-xs transition-all sm:px-3 ${
                snowEnabled
                  ? "border-sky-400/40 bg-[var(--surface-glass)] text-sky-600 hover:border-sky-400/70 dark:border-sky-400/30 dark:text-sky-300"
                  : "border-[var(--border-subtle)] bg-[var(--surface-glass)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                className="h-3.5 w-3.5 shrink-0"
              >
                <path d="M8 1.5v13M2.4 4.75l11.2 6.5M13.6 4.75l-11.2 6.5" />
              </svg>
              <span className="hidden sm:inline">
                <LangText
                  lang={lang}
                  zh={ZH.snow.label}
                  en={EN.snow.label}
                  inline
                  align="center"
                />
              </span>
            </button>

            {/* ZH / EN Segmented Switch */}
            <div
              className="flex h-8 items-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] p-0.5 shadow-xs"
              role="group"
              aria-label="Language switcher"
            >
              <button
                type="button"
                aria-pressed={lang === "zh"}
                onClick={() => handleLangToggle("zh")}
                className={`h-full cursor-pointer rounded-full px-2.5 font-mono text-[11px] font-medium transition-all sm:px-3 ${
                  lang === "zh"
                    ? "bg-[var(--ink-primary)] text-[var(--surface-bg)]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                中文
              </button>
              <button
                type="button"
                aria-pressed={lang === "en"}
                onClick={() => handleLangToggle("en")}
                className={`h-full cursor-pointer rounded-full px-2.5 font-mono text-[11px] font-medium transition-all sm:px-3 ${
                  lang === "en"
                    ? "bg-[var(--ink-primary)] text-[var(--surface-bg)]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                EN
              </button>
            </div>

            {/* Dark / Light Theme Toggle */}
            <button
              type="button"
              onClick={handleThemeToggle}
              aria-label={isDark ? c.themeLight : c.themeDark}
              title={isDark ? c.themeLight : c.themeDark}
              className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] px-2.5 font-mono text-[11px] font-medium text-[var(--ink-secondary)] shadow-xs transition-all hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] sm:px-3"
            >
              {isDark ? (
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              ) : (
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
              )}
              <span className="hidden sm:inline">{isDark ? "LIGHT" : "DARK"}</span>
            </button>
          </div>
        </header>

        {/* Responsive 12-Column Bento Grid:
            - Phone (<768px): 1 column
            - Tablet (768px..1023px): Row1 = 6/6, Map = 12, Projects = 12
            - Laptop & Desktop (>=1024px): Row1 = 5/7, Row2 = 4/8 */}
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
          {/* 1. Compact Engineering Stack Bar */}
          <section
            style={delayStyle(0)}
            onPointerEnter={handleSpotlightEnter}
            onPointerMove={handleSpotlight}
            className="bento-surface bento-enter px-4 py-3.5 sm:px-5 md:col-span-12"
          >
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
              <LangText
                lang={lang}
                zh={ZH.stackTitle}
                en={EN.stackTitle}
                inline
                className="shrink-0 font-mono text-[11px] font-medium tracking-wider text-[var(--ink-muted)]"
              />
              <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
                {techBadges.map((badge) => (
                  <span
                    key={badge.name}
                    className="inline-flex select-none items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)] hover:shadow-xs"
                  >
                    <TechLogoIcon
                      badge={badge}
                      className="h-3.5 w-3.5 object-contain"
                    />
                    {badge.name}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* 2. Identity Card (Auto-fits both languages via LangText — zero overflow & zero shift) */}
          <section
            style={delayStyle(40)}
            onPointerEnter={handleSpotlightEnter}
            onPointerMove={handleSpotlight}
            className="bento-surface bento-enter flex flex-col justify-between p-5 sm:p-6 md:col-span-6 lg:col-span-5"
          >
            <div>
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <img
                    src={imgSrc}
                    width={112}
                    height={112}
                    decoding="async"
                    fetchPriority="high"
                    onError={() => setImgSrc("/github-avatar.png")}
                    alt={name}
                    className="h-20 w-20 rounded-full border border-[var(--border-strong)] object-cover shadow-[0_14px_34px_rgba(0,0,0,0.2)] transition-transform duration-500 hover:scale-[1.03] sm:h-24 sm:w-24 lg:h-[112px] lg:w-[112px]"
                  />
                  <span
                    className={`absolute bottom-0.5 right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border-2 border-[var(--surface-card)] transition-colors duration-300 sm:bottom-1 sm:right-1 sm:h-5 sm:w-5 ${
                      presence.online
                        ? "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]"
                        : "bg-zinc-400 dark:bg-zinc-500"
                    }`}
                    title={
                      presence.online
                        ? c.presence.onlineBadge
                        : c.presence.offlineTitle
                    }
                  >
                    {!presence.online ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--surface-card)]" />
                    ) : null}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <h1 className="truncate text-[26px] leading-none font-bold tracking-[-0.035em] text-[var(--ink-primary)] sm:text-[30px]">
                    {name}
                  </h1>
                  <LangText
                    lang={lang}
                    zh={ZH.role}
                    en={EN.role}
                    className="mt-2 text-[14px] font-medium text-[var(--accent-primary)] sm:text-[14.5px]"
                    itemClassName="truncate w-full"
                  />
                  <p className="mt-1 font-mono text-[12px] text-[var(--ink-muted)]">
                    {SITE_META.handle}
                  </p>
                </div>
              </div>

              <LangText
                lang={lang}
                zh={
                  <>
                    <strong className="font-medium text-[var(--ink-primary)]">
                      {ZH.bioLead}
                    </strong>{" "}
                    {ZH.bioRest}
                  </>
                }
                en={
                  <>
                    <strong className="font-medium text-[var(--ink-primary)]">
                      {EN.bioLead}
                    </strong>{" "}
                    {EN.bioRest}
                  </>
                }
                className="mt-4 w-full text-[13.5px] leading-[1.72] text-[var(--ink-secondary)] sm:mt-5 sm:text-[14px]"
                itemClassName="w-full"
              />

              {/* Discord-style Live Presence Activity Bar */}
              <PresenceBar presence={presence} lang={lang} />
            </div>

            {/* 5 Crisp Brand Logo Social Icons */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {SOCIAL_LINKS.map((s) => (
                <a
                  key={s.id}
                  href={s.href}
                  target={s.href.startsWith("mailto:") ? undefined : "_blank"}
                  rel={
                    s.href.startsWith("mailto:")
                      ? undefined
                      : "noopener noreferrer"
                  }
                  aria-label={s.name}
                  data-tip={`${s.name} · ${s.handle}`}
                  className="social-icon-btn"
                >
                  {SOCIAL_ICONS[s.id]}
                </a>
              ))}
            </div>
          </section>

          {/* 3. Clean GLB 3D XPENG P7 Card (Stretches cleanly to match Identity Card on md+) */}
          <section
            onPointerEnter={handleSpotlightEnter}
            onPointerMove={handleSpotlight}
            aria-label={c.carLabel}
            className="bento-surface bento-enter relative min-h-[240px] overflow-hidden p-0 sm:min-h-[300px] md:col-span-6 md:min-h-[348px] lg:col-span-7"
            style={{
              ...delayStyle(80),
              background: isDark
                ? "radial-gradient(ellipse at 50% 42%, #1c1e2a, #090a0d 82%)"
                : "radial-gradient(ellipse at 50% 42%, #ffffff, #eceef3 86%)",
            }}
          >
            {/* Static placeholder smoothly hidden once interactive 3D GLB renders */}
            {!carReady ? (
              <img
                src="/p7/front.webp"
                alt=""
                fetchPriority="high"
                decoding="async"
                draggable={false}
                className="pointer-events-none absolute inset-0 m-auto h-[78%] w-4/5 object-contain"
              />
            ) : null}
            {mountCar ? (
              <Suspense fallback={null}>
                <CarScene onReady={handleCarReady} />
              </Suspense>
            ) : null}
          </section>

          {/* 4. Live Leaflet SYSU South Campus Geographic Map Card */}
          <section
            style={delayStyle(120)}
            onPointerEnter={handleSpotlightEnter}
            onPointerMove={handleSpotlight}
            className="bento-surface bento-enter h-[270px] overflow-hidden p-0 sm:h-[300px] md:col-span-12 lg:col-span-4 lg:h-auto lg:min-h-[416px]"
          >
            <MapCard lang={lang} isDark={isDark} />
          </section>

          {/* 5. Zero-Jitter Smooth Expandable Personal Projects Card */}
          <section
            style={delayStyle(160)}
            onPointerEnter={handleSpotlightEnter}
            onPointerMove={handleSpotlight}
            className="bento-surface bento-enter flex flex-col p-4 sm:p-6 md:col-span-12 lg:col-span-8 lg:min-h-[416px]"
          >
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <LangText
                lang={lang}
                zh={ZH.projectsTitle}
                en={EN.projectsTitle}
                inline
                className="font-mono text-[11px] font-medium tracking-wider text-[var(--ink-muted)]"
              />
              <LangText
                lang={lang}
                zh={ZH.projectsHint}
                en={EN.projectsHint}
                inline
                align="end"
                className="font-mono text-[11px] text-[var(--ink-muted)]"
              />
            </div>

            <div className="flex flex-1 flex-col justify-start gap-2">
              {ZH.projects.map((zhProj, idx) => {
                const enProj = EN.projects[idx];
                const isOpen = activeProject === zhProj.id;
                return (
                  <div
                    key={zhProj.id}
                    className={`rounded-2xl border transition-colors duration-300 ${
                      isOpen
                        ? "border-[var(--border-strong)] bg-[var(--surface-elevated)]"
                        : "border-transparent bg-[var(--surface-muted)] hover:border-[var(--border-subtle)]"
                    }`}
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setActiveProject(zhProj.id)}
                      className="flex w-full cursor-pointer flex-col items-start gap-2 px-3.5 py-3 text-left sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4"
                    >
                      <div className="flex w-full min-w-0 flex-1 items-center gap-2.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: zhProj.accent }}
                        />
                        <span className="shrink-0 text-[14px] font-semibold tracking-tight text-[var(--ink-primary)] sm:text-[14.5px]">
                          {zhProj.title}
                        </span>
                        <LangText
                          lang={lang}
                          zh={zhProj.summary}
                          en={enProj.summary}
                          className="min-w-0 flex-1 text-[12.5px] text-[var(--ink-secondary)] sm:text-[13px]"
                          itemClassName="w-full truncate"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pl-4.5 sm:shrink-0 sm:flex-nowrap sm:pl-0">
                        {zhProj.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-secondary)]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </button>

                    <div
                      className="project-accordion-panel"
                      data-open={isOpen ? "true" : "false"}
                      aria-hidden={!isOpen}
                      inert={!isOpen || undefined}
                    >
                      <div className="project-accordion-inner px-3.5 sm:px-4">
                        <div className="mb-3 flex flex-col gap-2.5 border-t border-[var(--border-subtle)] pt-2.5 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
                          <LangText
                            lang={lang}
                            zh={zhProj.detail}
                            en={enProj.detail}
                            className="min-w-0 flex-1 text-[13px] leading-[1.6] text-[var(--ink-secondary)]"
                            itemClassName="w-full"
                          />
                          <a
                            href={zhProj.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            tabIndex={isOpen ? 0 : -1}
                            className="inline-flex shrink-0 items-center gap-1 self-end whitespace-nowrap font-mono text-[11.5px] font-medium text-[var(--accent-primary)] hover:underline sm:self-auto"
                          >
                            <LangText
                              lang={lang}
                              zh={ZH.visitSite}
                              en={EN.visitSite}
                              inline
                              align="end"
                            />{" "}
                            ↗
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Subtle Copyright Footer */}
        <footer className="mt-4 flex items-center justify-end px-1 font-mono text-[11px] text-[var(--ink-muted)] sm:px-2">
          <span>
            © {SITE_META.copyrightYear} {name}
          </span>
        </footer>
      </div>
    </>
  );
}
