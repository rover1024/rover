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
      "Building resilient web apps, design systems, and cloud-native tooling with React, TypeScript & Go.",
    bioRest:
      "Obsessed with clean architecture and tactile UI craft. Based in Guangzhou — urban architecture photography, pour-over coffee, and night drives in a Starlight Silver XPENG Next P7.",
    carLabel: "New Moon Silver XPENG P7. Drag to rotate.",
    projectsTitle: "SELECTED WORKS",
    projectsHint: "Click to inspect inline",
    visitSite: "Visit website",
    stackTitle: "ENGINEERING STACK",
    themeLight: "Light",
    themeDark: "Dark",
    map: {
      satMode: "SAT",
      mapMode: "MAP",
      incompleteMsg: "Some map tiles could not load",
      retry: "Retry",
      location: "Sun Yat-sen University · South Campus",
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
        summary: "A personal start page that syncs your bookmarks",
        detail:
          "Group your favorite sites, drag bookmarks into order, and switch search engines in the search box. Sign in with GitHub to use the same bookmarks on another device.",
        tags: ["React", "Hono", "Cloudflare D1"],
        accent: "#7c8cff",
        url: "https://nav.wuwa.uno/",
      },
      {
        id: "blog",
        title: "哈基漂的博客",
        summary: "Notes on code, AI workflows, and everyday life",
        detail:
          "Posts range from handling timeouts in Go to weekend rides between Guangzhou and Foshan. Browse the archive by date, search for a post, or explore the photo gallery.",
        tags: ["TanStack Start", "Go Fiber", "SQLite"],
        accent: "#38bdf8",
        url: "https://blog.wuwa.uno/",
      },
      {
        id: "leaf",
        title: "一纸简历 Leaf",
        summary: "A bilingual résumé editor for A4 layouts",
        detail:
          "Keep separate Chinese and English drafts, switch templates, and reorder experience, projects, and skills. Export an A4 PDF with selectable text and clickable links.",
        tags: ["React", "TypeScript", "React-pdf"],
        accent: "#34d399",
        url: "https://resuem.wuwa.uno/",
      },
      {
        id: "saturn",
        title: "粒子土星",
        summary: "Explore Saturn and its rings with hand gestures",
        detail:
          "Saturn and its rings are drawn from particles. With the camera on, move your thumb and index finger apart to zoom in, or raise and lower your hand to tilt the view.",
        tags: ["Three.js", "GLSL", "MediaPipe"],
        accent: "#a78bfa",
        url: "https://saturn.wuwa.uno/",
      },
    ],
  },
};
