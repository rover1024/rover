/**
 * 站点中英文文案集中配置文件
 * -----------------------------------------------------------------------------
 * 首页（BentoHome、MapCard、页面标题等）的所有文案集中在此维护，分 `zh` 与 `en` 两个版本，
 * 结构一一对应，方便直接对照修改。
 */

export type Lang = "zh" | "en";

export interface ProjectCopyItem {
  id: string;
  title: string;
  summary: string;
  detail: string;
  tags: string[];
  accent: string;
  url: string;
}

export interface SocialLinkItem {
  id: "github" | "x" | "bilibili" | "juejin" | "email";
  name: string;
  handle: string;
  href: string;
}

export interface LocaleCopy {
  pageTitle: string;
  pageDescription: string;
  role: string;
  status: string;
  bioLead: string;
  bioRest: string;
  carLabel: string;
  projectsTitle: string;
  projectsHint: string;
  visitSite: string;
  stackTitle: string;
  themeLight: string;
  themeDark: string;
  snow: {
    label: string;
    on: string;
    off: string;
  };
  map: {
    satMode: string;
    mapMode: string;
    incompleteMsg: string;
    retry: string;
    location: string;
    recenterTip: string;
  };
  presence: {
    onlineBadge: string;
    offlineTitle: string;
    awaySub: string;
    lastSeenPrefix: string;
    justNow: string;
    minutesAgo: string;
    hoursAgo: string;
    daysAgo: string;
    verbs: {
      coding: string;
      listening: string;
      watching: string;
      playing: string;
      browsing: string;
      chatting: string;
      using: string;
      active: string;
    };
  };
  projects: ProjectCopyItem[];
}

export const SITE_META = {
  domain: "rover.wuwa.uno",
  defaultName: "Rover",
  handle: "@rover1024",
  copyrightYear: "2026",
} as const;

export const SOCIAL_LINKS: SocialLinkItem[] = [
  {
    id: "github",
    name: "GitHub",
    handle: "@rover1024",
    href: "https://github.com/rover1024",
  },
  {
    id: "x",
    name: "X",
    handle: "@qing_ke77",
    href: "https://x.com/qing_ke77",
  },
  {
    id: "bilibili",
    name: "Bilibili",
    handle: "Bilibili",
    href: "https://space.bilibili.com",
  },
  {
    id: "juejin",
    name: "稀土掘金",
    handle: "Juejin",
    href: "https://juejin.cn/user/994371074524862",
  },
  {
    id: "email",
    name: "Email",
    handle: "lkay2333@gmail.com",
    href: "mailto:lkay2333@gmail.com",
  },
];

export const SITE_COPY: Record<Lang, LocaleCopy> = {
  // ===========================================================================
  // 中文版文案
  // ===========================================================================
  zh: {
    pageTitle: "Rover — 软件工程师",
    pageDescription: "Personal homepage of Rover (@rover1024), Software Engineer based in Guangzhou.",
    role: "软件工程师",
    status: "正在构建",
    bioLead: "专注现代 Web 架构、React、TypeScript、Node.js、Go 与 AI Agent。",
    bioRest: "正在努力指挥 agent 干活中",
    carLabel: "新月银小鹏 P7，拖拽旋转查看",
    projectsTitle: "精选项目",
    projectsHint: "点击卡片原地展开详情",
    visitSite: "访问网站",
    stackTitle: "核心技术栈",
    themeLight: "切换浅色",
    themeDark: "切换暗黑",
    snow: {
      label: "初雪",
      on: "关闭初雪效果",
      off: "开启初雪效果",
    },
    map: {
      satMode: "卫星",
      mapMode: "地图",
      incompleteMsg: "部分地图未能载入",
      retry: "重试",
      location: "中山大学 · 广州南校园",
      recenterTip: "回到中山大学南校园",
    },
    presence: {
      onlineBadge: "在线",
      offlineTitle: "当前离线",
      awaySub: "暂时不在电脑前",
      lastSeenPrefix: "上次活跃",
      justNow: "刚刚",
      minutesAgo: "分钟前",
      hoursAgo: "小时前",
      daysAgo: "天前",
      verbs: {
        coding: "正在使用",
        listening: "正在听",
        watching: "正在看",
        playing: "正在玩",
        browsing: "正在浏览",
        chatting: "正在使用",
        using: "正在使用",
        active: "当前在线",
      },
    },
    projects: [
      {
        id: "navigation",
        title: "阿漂导航",
        summary: "可以跨设备同步书签的个人起始页",
        detail:
          "把常用网站分组，拖动书签调整顺序，也可以在搜索框里切换搜索引擎。用 GitHub 登录后，就能在另一台设备上打开同一套书签。",
        tags: ["React", "Hono", "Cloudflare D1"],
        accent: "#7c8cff",
        url: "https://nav.wuwa.uno/",
      },
      {
        id: "blog",
        title: "哈基漂的博客",
        summary: "代码、AI 工作流与生活随笔",
        detail:
          "这里既写 Go 服务如何处理超时，也记周末骑过的广佛绿道。可以按时间翻阅归档，搜索感兴趣的文章，或去影廊看照片。",
        tags: ["TanStack Start", "Go Fiber", "SQLite"],
        accent: "#38bdf8",
        url: "https://blog.wuwa.uno/",
      },
      {
        id: "leaf",
        title: "一纸简历 Leaf",
        summary: "中英文简历编辑与 A4 排版",
        detail:
          "分别维护中文和英文简历，切换模板，调整工作经历、项目和技能的顺序。导出的 A4 PDF 保留可选中的文字和可点击的链接。",
        tags: ["React", "TypeScript", "React-pdf"],
        accent: "#34d399",
        url: "https://resuem.wuwa.uno/",
      },
      {
        id: "saturn",
        title: "粒子土星",
        summary: "用手势探索土星与光环",
        detail:
          "用粒子绘出土星和环带。开启摄像头后，改变拇指与食指的间距就能缩放，上下移动手掌可以改变观察角度。",
        tags: ["Three.js", "GLSL", "MediaPipe"],
        accent: "#a78bfa",
        url: "https://saturn.wuwa.uno/",
      },
      {
        id: "notes",
        title: "Rover's Obsidian",
        summary: "Rover 的 Obsidian 笔记站点",
        detail:
          "整理了 React、TypeScript、Golang、Python、Agent 等技术笔记与阅读记录，支持目录浏览、全文搜索和按最近更新查看。",
        tags: ["Obsidian", "VitePress", "Nolebase"],
        accent: "#f59e0b",
        url: "https://obsidian.wuwa.uno/",
      },
      {
        id: "golang",
        title: "Go 语言教程",
        summary: "边学边写可在线运行的 Go 教程",
        detail:
          "包含 15 节 Go 基础到并发语法与 JS 对照，内置 Playground 可直接格式化和运行代码，还收录了在线练习、面试题与生态导航。",
        tags: ["Go", "React", "CodeMirror"],
        accent: "#00add8",
        url: "https://go.wuwa.uno/",
      },
    ],
  },

  // ===========================================================================
  // English Copy
  // ===========================================================================
  en: {
    pageTitle: "Rover — Software Engineer",
    pageDescription:
      "Personal homepage of Rover (@rover1024), Software Engineer based in Guangzhou.",
    role: "Software Engineer",
    status: "BUILDING",
    bioLead:
      "Focused on modern web architecture, React, TypeScript, Node.js, Go & AI Agents.",
    bioRest: "Currently busy directing agents to ship code.",
    carLabel: "New Moon Silver XPENG P7. Drag to rotate.",
    projectsTitle: "SELECTED WORKS",
    projectsHint: "Click to inspect inline",
    visitSite: "Visit site",
    stackTitle: "ENGINEERING STACK",
    themeLight: "Light",
    themeDark: "Dark",
    snow: {
      label: "Snow",
      on: "Pause snowfall",
      off: "Enable snowfall",
    },
    map: {
      satMode: "SAT",
      mapMode: "MAP",
      incompleteMsg: "Some map tiles could not load",
      retry: "Retry",
      location: "SYSU · South Campus",
      recenterTip: "Return to Sun Yat-sen University South Campus",
    },
    presence: {
      onlineBadge: "Online",
      offlineTitle: "Currently Offline",
      awaySub: "Away from desk",
      lastSeenPrefix: "Last active",
      justNow: "just now",
      minutesAgo: "m ago",
      hoursAgo: "h ago",
      daysAgo: "d ago",
      verbs: {
        coding: "Coding in",
        listening: "Listening on",
        watching: "Watching",
        playing: "Playing",
        browsing: "Browsing in",
        chatting: "Chatting on",
        using: "Using",
        active: "Online",
      },
    },
    projects: [
      {
        id: "navigation",
        title: "阿漂导航",
        summary: "Personal start page with cross-device sync",
        detail:
          "Group favorite sites, drag to reorder bookmarks, and switch search engines. Sign in with GitHub to sync across devices.",
        tags: ["React", "Hono", "Cloudflare D1"],
        accent: "#7c8cff",
        url: "https://nav.wuwa.uno/",
      },
      {
        id: "blog",
        title: "哈基漂的博客",
        summary: "Code, AI workflows, and everyday essays",
        detail:
          "Essays from Go timeout handling to weekend bike rides across Guangzhou and Foshan, with archive search and a photo gallery.",
        tags: ["TanStack Start", "Go Fiber", "SQLite"],
        accent: "#38bdf8",
        url: "https://blog.wuwa.uno/",
      },
      {
        id: "leaf",
        title: "一纸简历 Leaf",
        summary: "Bilingual résumé editor for A4 layouts",
        detail:
          "Maintain Chinese and English drafts, switch templates, reorder sections, and export A4 PDFs with selectable text and links.",
        tags: ["React", "TypeScript", "React-pdf"],
        accent: "#34d399",
        url: "https://resuem.wuwa.uno/",
      },
      {
        id: "saturn",
        title: "粒子土星",
        summary: "Explore Saturn and its rings by hand",
        detail:
          "Particle-rendered Saturn and rings. Turn on the camera to pinch-zoom with thumb and index finger or tilt by moving your hand.",
        tags: ["Three.js", "GLSL", "MediaPipe"],
        accent: "#a78bfa",
        url: "https://saturn.wuwa.uno/",
      },
      {
        id: "notes",
        title: "Rover's Obsidian",
        summary: "Rover's Obsidian notes vault",
        detail:
          "Personal Obsidian vault covering React, TypeScript, Golang, Python, AI agents, and reading notes, with search and recent updates.",
        tags: ["Obsidian", "VitePress", "Nolebase"],
        accent: "#f59e0b",
        url: "https://obsidian.wuwa.uno/",
      },
      {
        id: "golang",
        title: "Go 语言教程",
        summary: "Interactive Go tutorial with online Playground",
        detail:
          "15 lessons from Go basics to concurrency with JS comparisons, an embedded Playground to format and run code, plus exercises and interview prep.",
        tags: ["Go", "React", "CodeMirror"],
        accent: "#00add8",
        url: "https://go.wuwa.uno/",
      },
    ],
  },
};
