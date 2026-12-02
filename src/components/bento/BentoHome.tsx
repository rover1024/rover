import { motion } from "framer-motion";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { setTheme } from "../../lib/theme";
import MapCard from "./MapCard";
import { techBadges, TechLogoIcon } from "./techLogos";

const CarScene = lazy(() => import("./CarScene"));

type Lang = "zh" | "en";

interface BentoHomeProps {
  avatarUrl: string;
  name: string;
  initialLang?: Lang;
}

interface ProjectItem {
  id: string;
  title: string;
  summary: Record<Lang, string>;
  detail: Record<Lang, string>;
  tags: string[];
  accent: string;
  url: string;
}

const PROJECTS: ProjectItem[] = [
  {
    id: "web-agent",
    title: "Web Agent",
    summary: {
      zh: "智能 Web 交互代理平台",
      en: "Intelligent browser automation & agent platform",
    },
    detail: {
      zh: "面向现代浏览器的智能交互代理，结合 DOM 语义理解与确定性多步工作流编排，让复杂网页任务全链路可观测、可回放。",
      en: "Autonomous browser agent pairing DOM semantic understanding with deterministic multi-step workflows and full execution replay.",
    },
    tags: ["TypeScript", "AI Agent"],
    accent: "#7c8cff",
    url: "https://github.com/rover1024",
  },
  {
    id: "aurora-ui",
    title: "Aurora UI",
    summary: {
      zh: "50+ 无障碍 React 组件与设计系统",
      en: "50+ accessible React components & design tokens",
    },
    detail: {
      zh: "基于严格 Token 架构打磨的企业级 React 组件库，原生支持暗色模式、键盘无障碍访问与完整 TypeScript 类型推导。",
      en: "Token-driven React component library built with strict accessibility, native dark/light craft, and zero-compromise TypeScript types.",
    },
    tags: ["React", "Design System"],
    accent: "#38bdf8",
    url: "https://github.com/rover1024",
  },
  {
    id: "veloci",
    title: "VeloCI",
    summary: {
      zh: "Go 高性能并行命令行 CI/CD 引擎",
      en: "High-speed parallel CLI CI/CD runner in Go",
    },
    detail: {
      zh: "用 Go 编写的轻量构建调度引擎，支持 DAG 并行任务执行与智能内容哈希缓存，将本地与云端构建速度提升 3 倍。",
      en: "Lightweight Go build orchestrator featuring DAG parallel execution and content-addressed caching for 3x faster pipelines.",
    },
    tags: ["Go", "CLI", "DevOps"],
    accent: "#34d399",
    url: "https://github.com/rover1024",
  },
  {
    id: "pixelflow",
    title: "PixelFlow",
    summary: {
      zh: "WebGL 实时浏览器图像处理引擎",
      en: "Real-time WebGL image processing pipeline",
    },
    detail: {
      zh: "基于 WebGL 与 WASM 构建的浏览器端图形管线，支持实时滤镜叠加、色彩分级与多图层混合，带来接近原生应用的编辑体验。",
      en: "Hardware-accelerated WebGL & WASM canvas engine delivering native-grade filters, color grading, and layer compositing in the browser.",
    },
    tags: ["WebGL", "WASM"],
    accent: "#a78bfa",
    url: "https://github.com/rover1024",
  },
];

const SOCIALS = [
  {
    name: "GitHub",
    handle: "@rover1024",
    href: "https://github.com/rover1024",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-[18px] w-[18px]">
        <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.17c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.07.78 2.15v3.19c0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
      </svg>
    ),
  },
  {
    name: "X",
    handle: "@qing_ke77",
    href: "https://x.com/qing_ke77",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-[17px] w-[17px]">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    name: "Bilibili",
    handle: "Bilibili",
    href: "https://space.bilibili.com",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-[18px] w-[18px]">
        <path d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c0-.373.129-.689.386-.947.258-.257.574-.386.947-.386zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373Z" />
      </svg>
    ),
  },
  {
    name: "稀土掘金",
    handle: "Juejin",
    href: "https://juejin.cn/user/994371074524862",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-[18px] w-[18px]">
        <path d="m12 14.316 7.454-5.88-2.022-1.625L12 11.1l-.004.003-5.432-4.288-2.02 1.624 7.452 5.88Zm0-7.247 2.89-2.298L12 2.453l-.004-.005-2.884 2.318 2.884 2.3Zm0 11.266-.005.002-9.975-7.87L0 12.088l.194.156 11.803 9.308 7.463-5.885L24 12.085l-2.023-1.624Z" />
      </svg>
    ),
  },
  {
    name: "Email",
    handle: "lkay2333@gmail.com",
    href: "mailto:lkay2333@gmail.com",
    icon: (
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
  },
];

const COPY = {
  zh: {
    role: "Software Engineer",
    status: "正在构建",
    bioLead: "专注现代 Web 架构、React、TypeScript、Go 与云原生系统。",
    bioRest: "追求工程精度与克制审美的平衡。常驻广州，业余拍城市建筑光影、喝手冲，开着星月银小鹏新 P7 穿行珠江夜色。",
    carBadge: "XPENG NEXT P7 · 星月银",
    carHint: "拖拽 360° 查看各角度 · 滚轮缩放",
    drl: "光剑灯",
    wing: "尾翼",
    reset: "复位",
    projectsTitle: "精选项目",
    projectsHint: "点击卡片原地展开详情",
    openRepo: "查看仓库",
    stackTitle: "核心技术栈",
    themeLight: "切换浅色",
    themeDark: "切换暗黑",
  },
  en: {
    role: "Software Engineer",
    status: "BUILDING",
    bioLead: "Building resilient web apps, design systems, and cloud-native tooling with React, TypeScript & Go.",
    bioRest: "Obsessed with clean architecture and tactile UI craft. Based in Guangzhou — urban architecture photography, pour-over coffee, and night drives in a Starlight Silver XPENG Next P7.",
    carBadge: "XPENG NEXT P7 · STARLIGHT SILVER",
    carHint: "Drag to orbit 360° · Scroll to zoom",
    drl: "DRL",
    wing: "Wing",
    reset: "Reset",
    projectsTitle: "SELECTED WORKS",
    projectsHint: "Click to inspect inline",
    openRepo: "Repository",
    stackTitle: "ENGINEERING STACK",
    themeLight: "Light",
    themeDark: "Dark",
  },
};

const cardMotion = {
  hidden: { opacity: 0, y: 18, scale: 0.985 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      delay: i * 0.06,
      duration: 0.55,
      ease: [0.16, 1, 0.3, 1] as [number, number, number, number],
    },
  }),
};

export default function BentoHome({
  avatarUrl,
  name,
  initialLang = "zh",
}: BentoHomeProps) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [isDark, setIsDark] = useState(true);
  const [lightsOn, setLightsOn] = useState(true);
  const [wingUp, setWingUp] = useState(false);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [activeProject, setActiveProject] = useState<string>(PROJECTS[0].id);
  const [imgSrc, setImgSrc] = useState(avatarUrl || "/github-avatar.png");

  useEffect(() => {
    const savedLang = localStorage.getItem("rover-lang");
    if (savedLang === "zh" || savedLang === "en") {
      setLang(savedLang);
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
    return () => observer.disconnect();
  }, []);

  const handleLangToggle = (next: Lang) => {
    setLang(next);
    localStorage.setItem("rover-lang", next);
    document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
  };

  const handleThemeToggle = () => {
    setTheme(isDark ? "light" : "dark");
  };

  const handleSpotlight = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
  }, []);

  const c = COPY[lang];

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1160px] flex-col justify-center px-4 py-6 sm:px-6 md:py-10">
      {/* Minimal Floating Utility Header (NO multi-page links — pure single-page controls) */}
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="mb-4 flex items-center justify-between px-1"
      >
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)] shadow-[0_0_10px_var(--accent-primary)]" />
          <span className="font-mono text-xs font-medium tracking-wide text-[var(--ink-secondary)]">
            rover.wuwa.uno
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* ZH / EN Segmented Switch */}
          <div
            className="flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] p-0.5 shadow-xs"
            role="group"
            aria-label="Language switcher"
          >
            <button
              type="button"
              onClick={() => handleLangToggle("zh")}
              className={`cursor-pointer rounded-full px-3 py-1 font-mono text-[11px] font-medium transition-all ${
                lang === "zh"
                  ? "bg-[var(--ink-primary)] text-[var(--surface-bg)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              中文
            </button>
            <button
              type="button"
              onClick={() => handleLangToggle("en")}
              className={`cursor-pointer rounded-full px-3 py-1 font-mono text-[11px] font-medium transition-all ${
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
            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 font-mono text-[11px] font-medium text-[var(--ink-secondary)] shadow-xs transition-all hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            {isDark ? (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
            <span>{isDark ? "LIGHT" : "DARK"}</span>
          </button>
        </div>
      </motion.header>

      {/* Main Flagship 12-Column Bento Grid (Proposal #01 Obsidian Dark × Proposal #03 Monolith Ivory Light) */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
        {/* 1. Identity Card (Larger GitHub Avatar + Software Engineer + 5 SVG Social Logos) */}
        <motion.section
          custom={0}
          initial="hidden"
          animate="visible"
          variants={cardMotion}
          onPointerMove={handleSpotlight}
          className="bento-surface flex min-h-[340px] flex-col justify-between p-6 sm:p-7 md:col-span-5"
        >
          <div>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4 sm:gap-5">
                <div className="relative shrink-0">
                  <img
                    src={imgSrc}
                    onError={() => setImgSrc("/github-avatar.png")}
                    alt={name}
                    className="h-24 w-24 rounded-[26px] border border-[var(--border-strong)] object-cover shadow-[0_14px_34px_rgba(0,0,0,0.22)] transition-transform duration-500 hover:scale-[1.03] sm:h-[104px] sm:w-[104px]"
                  />
                  <span
                    className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--surface-card)] bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]"
                    title={c.status}
                  />
                </div>
                <div>
                  <h1 className="text-[28px] font-bold tracking-[-0.035em] text-[var(--ink-primary)] sm:text-[32px] leading-none">
                    {name}
                  </h1>
                  <p className="mt-2 text-[14.5px] font-medium text-[var(--accent-primary)]">
                    {c.role}
                  </p>
                  <p className="mt-1 font-mono text-[12px] text-[var(--ink-muted)]">
                    @rover1024
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-6 text-[14.5px] leading-[1.76] text-[var(--ink-secondary)]">
              <strong className="font-medium text-[var(--ink-primary)]">
                {c.bioLead}
              </strong>{" "}
              {c.bioRest}
            </p>
          </div>

          {/* 5 Crisp Brand Logo Social Icons */}
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {SOCIALS.map((s) => (
              <a
                key={s.name}
                href={s.href}
                target={s.href.startsWith("mailto:") ? undefined : "_blank"}
                rel={s.href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
                aria-label={s.name}
                data-tip={`${s.name} · ${s.handle}`}
                className="social-icon-btn"
              >
                {s.icon}
              </a>
            ))}
          </div>
        </motion.section>

        {/* 2. True Interactive 3D XPENG Next P7 Card (360° Drag Orbit + 4-Spoke X Cleaver Wheels) */}
        <motion.section
          custom={1}
          initial="hidden"
          animate="visible"
          variants={cardMotion}
          onPointerMove={handleSpotlight}
          className="bento-surface relative min-h-[340px] overflow-hidden p-0 md:col-span-7"
        >
          <div
            className="relative h-full min-h-[340px] w-full"
            style={{
              background: isDark
                ? "radial-gradient(ellipse 80% 70% at 50% 42%, rgba(124,140,255,0.12) 0%, #060709 75%)"
                : "radial-gradient(ellipse 80% 70% at 50% 42%, #ffffff 0%, #eceef2 85%)",
            }}
          >
            {/* Top 3D Stage HUD */}
            <div className="pointer-events-none absolute inset-x-5 top-4 z-10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] px-3 py-1 font-mono text-[10.5px] font-medium tracking-wider text-[var(--ink-primary)] backdrop-blur-md">
                  {c.carBadge}
                </span>
                <span className="hidden rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] px-2.5 py-1 font-mono text-[10px] text-[var(--ink-muted)] backdrop-blur-md sm:inline-block">
                  4-SPOKE X AERO
                </span>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] p-1 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => setLightsOn((v) => !v)}
                  className={`cursor-pointer rounded-full px-2.5 py-1 font-mono text-[10.5px] font-medium transition-all ${
                    lightsOn
                      ? "bg-[var(--ink-primary)] text-[var(--surface-bg)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {c.drl}
                </button>
                <button
                  type="button"
                  onClick={() => setWingUp((v) => !v)}
                  className={`cursor-pointer rounded-full px-2.5 py-1 font-mono text-[10.5px] font-medium transition-all ${
                    wingUp
                      ? "bg-[var(--ink-primary)] text-[var(--surface-bg)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {c.wing}
                </button>
                <button
                  type="button"
                  onClick={() => setResetTrigger((n) => n + 1)}
                  className="cursor-pointer rounded-full px-2.5 py-1 font-mono text-[10.5px] text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                >
                  {c.reset}
                </button>
              </div>
            </div>

            {/* Live Three.js 3D XPENG Next P7 Canvas */}
            <div className="h-[340px] w-full cursor-grab active:cursor-grabbing md:h-full">
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center font-mono text-xs text-[var(--ink-muted)]">
                    Loading 3D XPENG Next P7…
                  </div>
                }
              >
                <CarScene
                  isDark={isDark}
                  lightsOn={lightsOn}
                  wingUp={wingUp}
                  autoRotate={true}
                  resetTrigger={resetTrigger}
                />
              </Suspense>
            </div>

            {/* Bottom 3D Hint */}
            <div className="pointer-events-none absolute inset-x-5 bottom-3.5 z-10 flex items-center justify-between font-mono text-[10.5px] text-[var(--ink-muted)]">
              <span>{c.carHint}</span>
              <span>3D · WEBGL</span>
            </div>
          </div>
        </motion.section>

        {/* 3. Free Live Leaflet Guangzhou Geographic Map Card */}
        <motion.section
          custom={2}
          initial="hidden"
          animate="visible"
          variants={cardMotion}
          onPointerMove={handleSpotlight}
          className="bento-surface min-h-[280px] overflow-hidden p-0 md:col-span-4"
        >
          <MapCard lang={lang} isDark={isDark} />
        </motion.section>

        {/* 4. Single-Page Expandable Personal Projects Card */}
        <motion.section
          custom={3}
          initial="hidden"
          animate="visible"
          variants={cardMotion}
          onPointerMove={handleSpotlight}
          className="bento-surface flex min-h-[280px] flex-col justify-between p-6 md:col-span-8"
        >
          <div className="mb-3.5 flex items-center justify-between">
            <span className="font-mono text-[11px] font-medium tracking-wider text-[var(--ink-muted)]">
              {c.projectsTitle}
            </span>
            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
              {c.projectsHint}
            </span>
          </div>

          <div className="flex flex-1 flex-col justify-center gap-2">
            {PROJECTS.map((proj) => {
              const isOpen = activeProject === proj.id;
              return (
                <div
                  key={proj.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveProject(proj.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveProject(proj.id);
                    }
                  }}
                  className={`cursor-pointer rounded-2xl border px-4 py-3 transition-all duration-300 ${
                    isOpen
                      ? "border-[var(--border-strong)] bg-[var(--surface-elevated)]"
                      : "border-transparent bg-[var(--surface-muted)] hover:border-[var(--border-subtle)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: proj.accent }}
                      />
                      <span className="text-[14.5px] font-semibold tracking-tight text-[var(--ink-primary)]">
                        {proj.title}
                      </span>
                      <span className="hidden truncate text-[13px] text-[var(--ink-secondary)] sm:inline">
                        {proj.summary[lang]}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {proj.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-secondary)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2.5 flex flex-wrap items-end justify-between gap-3 border-t border-[var(--border-subtle)] pt-2.5">
                        <p className="max-w-xl text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                          {proj.detail[lang]}
                        </p>
                        <a
                          href={proj.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex shrink-0 items-center gap-1 font-mono text-[11.5px] font-medium text-[var(--accent-primary)] hover:underline"
                        >
                          {c.openRepo} ↗
                        </a>
                      </div>
                    </motion.div>
                  )}
                </div>
              );
            })}
          </div>
        </motion.section>

        {/* 5. Compact Engineering Stack Bar */}
        <motion.section
          custom={4}
          initial="hidden"
          animate="visible"
          variants={cardMotion}
          onPointerMove={handleSpotlight}
          className="bento-surface px-5 py-4 md:col-span-12"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="font-mono text-[11px] font-medium tracking-wider text-[var(--ink-muted)]">
              {c.stackTitle}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {techBadges.slice(0, 10).map((badge) => (
                <span
                  key={badge.name}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  <TechLogoIcon badge={badge} className="h-3.5 w-3.5 object-contain" />
                  {badge.name}
                </span>
              ))}
            </div>
            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
              © 2026 {name}
            </span>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
