<div align="center">

<br />

<img src="public/github-avatar.png" alt="Rover" width="96" height="96" />

<h1>Rover</h1>

<p>
  <strong>专注现代 Web 架构、React、TypeScript、Node.js、Go 与 AI Agent。</strong>
</p>

<p>
  基于 Astro、React、Tailwind CSS 与 Three.js 构建的单页 Bento 个人主页，集成新月银小鹏 P7 3D 巡航展示、Discord 风格实时在线活动状态、交互式地图与中英双语切换。
</p>

<p>
  <a href="https://rover.wuwa.uno">
    <img src="https://img.shields.io/badge/在线访问-rover.wuwa.uno-4f5bff?style=for-the-badge" alt="在线访问 rover.wuwa.uno" />
  </a>
  <a href="https://github.com/rover1024">
    <img src="https://img.shields.io/badge/GitHub-@rover1024-18181b?style=for-the-badge&logo=github" alt="GitHub @rover1024" />
  </a>
</p>

<p>
  <sub>Astro 5 · React 19 · Three.js · Leaflet · Live Presence · 中英双语 · 默认浅色主题</sub>
</p>

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/preview-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="public/preview-light.png" />
  <img src="public/preview-light.png" alt="Rover 个人主页桌面端与移动端实时预览" width="100%" />
</picture>

</div>

<br />

## 技术栈

<p>
  <a href="https://skillicons.dev">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://skillicons.dev/icons?i=html,css,ts,react,vue,go,nodejs,py,docker,postgres,git&theme=dark" />
      <source media="(prefers-color-scheme: light)" srcset="https://skillicons.dev/icons?i=html,css,ts,react,vue,go,nodejs,py,docker,postgres,git&theme=light" />
      <img src="https://skillicons.dev/icons?i=html,css,ts,react,vue,go,nodejs,py,docker,postgres,git" alt="HTML5, CSS3, TypeScript, React, Vue, Go, Node.js, Python, Docker, PostgreSQL, Git" />
    </picture>
  </a>
</p>

## 实时在线状态（Discord 风格 · Mac / Windows 双端）

主页左上角的个人名片内置实时在线状态栏，自动根据电脑端心跳显示**在线 / 离线**、**Apple / Windows 11 设备图标**与正在使用的应用（支持 **VS Code / Cursor / Antigravity**、**主流浏览器（仅显示浏览器名，不暴露网页标题）**、**Discord**、**网易云音乐**后台听歌识别、**Telegram**、**Steam（含游戏状态）**、**英雄联盟**等；支持 Mac 与 Windows 同时在线自动按活跃度切换，锁屏或超过 90 秒无心跳自动离线）：

1. **本地开发体验**：先运行 `pnpm run dev`，新开终端运行 `pnpm run presence` 即可在 `localhost:4321` 实时看到当前桌面活动。
2. **Cloudflare Pages 线上配置**：
   - 在 Cloudflare Pages 项目后台 **Settings → Variables and secrets** 添加加密密钥 `PRESENCE_SECRET`。
   - 在 **Settings → Bindings** 绑定一个变量名为 `PRESENCE_KV` 的 KV 命名空间。
   - 在本地项目根目录创建 `.env`（参考 `.env.example`），填入 `PRESENCE_ENDPOINT=https://rover.wuwa.uno/api/presence` 与相同的 `PRESENCE_SECRET`。
3. **无感开机后台自启**：
   - **macOS**：运行 `pnpm run presence:install:mac` 即可注册 `launchd` 后台服务，开机自动静默运行（卸载：`pnpm run presence:uninstall:mac`）。
   - **Windows**：双击 `scripts/install-windows-autostart.bat` 即可注册开机无窗口静默自启并立即启动（卸载：`scripts/uninstall-windows-autostart.bat`）。

## 目录结构

```text
/
├── functions/api/
│   └── presence.ts                 # Cloudflare Pages 在线状态读写接口
├── public/
│   ├── p7/                         # 新月银小鹏 P7 3D 模型与 HDR 环境贴图
│   ├── preview-light.png           # 桌面端 + 移动端浅色实时预览图
│   ├── preview-dark.png            # 桌面端 + 移动端暗色实时预览图
│   └── tech/                       # 技术栈矢量图标
├── scripts/
│   ├── capture-preview.mjs         # 自动截取 ./dist 生成 PC + MB 预览图脚本
│   ├── presence-agent.mjs          # 本地桌面活跃软件与音乐采集上报脚本
│   └── start-presence-hidden.vbs   # Windows 无黑框后台静默启动脚本
├── src/
│   ├── config/
│   │   └── copy.ts                 # 中英文集中文案配置文件
│   ├── components/bento/
│   │   ├── BentoHome.tsx           # 首页 Bento 主布局
│   │   ├── PresenceBar.tsx         # Discord 风格实时活动状态栏
│   │   ├── CarScene.tsx            # Three.js 小鹏 P7 3D 巡航场景
│   │   ├── MapCard.tsx             # Leaflet 实时卫星 / 街道地图
│   │   └── techLogos.tsx           # 技术栈排序与图标配置
│   └── pages/
└── package.json
```

## 常用命令

| 命令 | 说明 |
| :--- | :--- |
| `npm install` | 安装项目依赖 |
| `npm run dev` | 启动本地开发服务器 (`localhost:4321`) |
| `npm run presence` | 启动本地桌面软件状态实时上报客户端 |
| `npm run build` | 构建静态生产产物到 `./dist/` |
| `npm run preview` | 本地预览构建产物 |
| `npm run preview:capture` | 基于最新 `./dist/` 自动重新生成 PC + MB 实时预览图 |
| `npm run deploy` | 部署至 Cloudflare Pages（含 `functions/` 接口） |
