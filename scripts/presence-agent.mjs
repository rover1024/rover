/**
 * Rover Desktop Presence Agent (Zero-Dependency Local Reporter)
 * -----------------------------------------------------------------------------
 * Detects your active desktop software & background music on Windows (with
 * macOS/Linux fallback) and sends heartbeats every 15s to `/api/presence`:
 *   - VS Code / Cursor / Windsurf
 *   - 网易云音乐 (NetEase Cloud Music — even when playing in background!)
 *   - YouTube / 哔哩哔哩 (recognized inside Chrome / Edge / Arc / Firefox / Brave)
 *   - 英雄联盟 (League of Legends — in-game & lobby)
 *   - Browsers (Google Chrome / Microsoft Edge / Arc / Firefox) & Terminal
 *
 * Configuration (via `.env` or environment variables):
 *   PRESENCE_ENDPOINT=https://rover.wuwa.uno/api/presence   (default: http://localhost:4321/api/presence)
 *   PRESENCE_SECRET=your_secret_token
 *   PRESENCE_SHARE_TAB=0                                    (set to 1 to share non-YouTube browser tab titles)
 *
 * Usage:
 *   npm run presence
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function loadDotEnv() {
  const envPath = path.join(ROOT, ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const ENDPOINT =
  process.env.PRESENCE_ENDPOINT?.trim() || "http://localhost:4321/api/presence";
const SECRET = process.env.PRESENCE_SECRET?.trim() || "";
const SHARE_BROWSER_TAB = process.env.PRESENCE_SHARE_TAB === "1";
const INTERVAL_MS = 15_000;

const BROWSER_MAP = {
  chrome: { appId: "chrome", appName: "Google Chrome" },
  msedge: { appId: "edge", appName: "Microsoft Edge" },
  arc: { appId: "arc", appName: "Arc" },
  firefox: { appId: "firefox", appName: "Firefox" },
  brave: { appId: "chrome", appName: "Brave" },
};

const BROWSER_SUFFIX_RE =
  /\s*[-—]\s*(Google Chrome|Microsoft\u200b?\s*Edge|Mozilla Firefox|Brave|Arc).*$/i;

function cleanMusicTitle(raw) {
  if (!raw) return "";
  const t = raw.trim();
  if (!t || t === "网易云音乐" || t === "桌面歌词" || t === "迷你播放器") {
    return "";
  }
  return t.replace(/\s*-\s*网易云音乐$/, "").trim();
}

function parseSnapshot(snap) {
  const proc = (snap.fgProc || "").trim();
  const procLower = proc.toLowerCase();
  const title = (snap.fgTitle || "").trim();
  const musicSong = cleanMusicTitle(snap.musicTitle);

  // 1. League of Legends In-Game takes highest priority (even if briefly alt-tabbed)
  if (snap.lolGame || procLower === "league of legends") {
    return {
      appId: "lol",
      appName: "英雄联盟",
      category: "playing",
      details: "召唤师峡谷对局中",
      listening: musicSong,
    };
  }

  // 2. League of Legends Client Lobby (when focused)
  if (
    procLower === "leagueclientux" ||
    procLower === "leagueclient" ||
    procLower === "riotclientux"
  ) {
    return {
      appId: "lol",
      appName: "英雄联盟",
      category: "playing",
      details: "游戏大厅在线",
      listening: musicSong,
    };
  }

  // 3. VS Code / Antigravity / Cursor / Windsurf / JetBrains IDEs
  if (
    procLower === "code" ||
    procLower === "code - insiders" ||
    procLower === "antigravity" ||
    procLower === "windsurf" ||
    procLower === "trae"
  ) {
    const appLabel =
      procLower === "antigravity"
        ? "Antigravity"
        : procLower === "windsurf"
          ? "Windsurf"
          : procLower === "trae"
            ? "Trae"
            : "VS Code";
    const parts = title
      .replace(/\s*[-—]\s*(Visual Studio Code|Antigravity|Windsurf|Trae).*$/i, "")
      .split(/\s+[-—]\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const file = parts[0] ? path.basename(parts[0]) : "";
    const workspace = parts[1] ? path.basename(parts[1]) : "";
    const details =
      workspace && file
        ? `${workspace} · ${file}`
        : workspace || file || "编写代码中";
    return {
      appId: "vscode",
      appName: appLabel,
      category: "coding",
      details,
      listening: musicSong,
    };
  }

  if (["goland64", "idea64", "pycharm64", "webstorm64"].includes(procLower)) {
    const ideNames = {
      goland64: "GoLand",
      idea64: "IntelliJ IDEA",
      pycharm64: "PyCharm",
      webstorm64: "WebStorm",
    };
    const project = title.split(/\s*[-–—]\s*/)[0]?.trim() || "编写代码中";
    return {
      appId: "vscode",
      appName: ideNames[procLower] || "JetBrains IDE",
      category: "coding",
      details: project,
      listening: musicSong,
    };
  }

  if (procLower === "cursor") {
    const parts = title
      .replace(/\s*-\s*Cursor.*$/i, "")
      .split(" - ")
      .map((s) => s.trim())
      .filter(Boolean);
    const file = parts[0] ? path.basename(parts[0]) : "";
    const workspace = parts[1] ? path.basename(parts[1]) : "";
    return {
      appId: "cursor",
      appName: "Cursor",
      category: "coding",
      details:
        workspace && file
          ? `${workspace} · ${file}`
          : workspace || file || "AI 协作编码中",
      listening: musicSong,
    };
  }

  // 4. NetEase Cloud Music in foreground
  if (procLower === "cloudmusic") {
    return {
      appId: "netease",
      appName: "网易云音乐",
      category: "listening",
      details: musicSong || "正在挑选歌单",
      listening: "",
    };
  }

  // 5. Browsers (recognizes YouTube & Bilibili automatically!)
  if (procLower in BROWSER_MAP) {
    const browser = BROWSER_MAP[procLower];
    const cleanTab = title.replace(BROWSER_SUFFIX_RE, "").trim();

    if (/[-—]\s*YouTube$/i.test(cleanTab) || /^YouTube$/i.test(cleanTab)) {
      const videoTitle = cleanTab.replace(/\s*[-—]\s*YouTube$/i, "").trim();
      return {
        appId: "youtube",
        appName: "YouTube",
        category: "watching",
        details: videoTitle && videoTitle !== "YouTube" ? videoTitle : "正在观看视频",
        listening: musicSong,
      };
    }

    if (cleanTab.includes("哔哩哔哩") || /bilibili/i.test(cleanTab)) {
      const bTitle = cleanTab
        .replace(/_哔哩哔哩_bilibili.*$/i, "")
        .replace(/\s*-\s*哔哩哔哩.*$/i, "")
        .trim();
      return {
        appId: "bilibili",
        appName: "哔哩哔哩",
        category: "watching",
        details: bTitle || "正在观看视频",
        listening: musicSong,
      };
    }

    return {
      appId: browser.appId,
      appName: browser.appName,
      category: "browsing",
      details: SHARE_BROWSER_TAB ? cleanTab : "",
      listening: musicSong,
    };
  }

  // 6. Terminals
  if (
    ["windowsterminal", "pwsh", "powershell", "cmd", "wezterm-gui", "alacritty"].includes(
      procLower,
    )
  ) {
    return {
      appId: "terminal",
      appName: "Terminal",
      category: "coding",
      details: "终端命令行",
      listening: musicSong,
    };
  }

  // 7. If idle on desktop while NetEase Cloud Music is actively playing a song, feature the song!
  if (musicSong) {
    return {
      appId: "netease",
      appName: "网易云音乐",
      category: "listening",
      details: musicSong,
      listening: "",
    };
  }

  // 8. If League Lobby is open in background while on desktop
  if (snap.lolLobby) {
    return {
      appId: "lol",
      appName: "英雄联盟",
      category: "playing",
      details: "游戏大厅在线",
      listening: "",
    };
  }

  return {
    appId: "desktop",
    appName: "Desktop",
    category: "active",
    details: "",
    listening: "",
  };
}

function createWindowsInspector() {
  const ps = spawn(
    "powershell.exe",
    ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", "-"],
    { stdio: ["pipe", "pipe", "ignore"], windowsHide: true },
  );

  const initScript = `
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class RoverWin32 {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
}
"@
function Get-RoverSnapshot {
  $hwnd = [RoverWin32]::GetForegroundWindow()
  $fgPid = [uint32]0
  [void][RoverWin32]::GetWindowThreadProcessId($hwnd, [ref]$fgPid)
  $fgProc = ""
  $fgTitle = ""
  if ($fgPid -gt 0) {
    $p = Get-Process -Id $fgPid -ErrorAction SilentlyContinue
    if ($p) {
      $fgProc = [string]$p.ProcessName
      $fgTitle = [string]$p.MainWindowTitle
    }
  }
  $lolGame = [bool](Get-Process -Name "League of Legends" -ErrorAction SilentlyContinue)
  $lolLobby = [bool](Get-Process -Name "LeagueClientUx" -ErrorAction SilentlyContinue)
  $musicProc = Get-Process -Name "cloudmusic" -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle } | Select-Object -First 1
  $musicTitle = if ($musicProc) { [string]$musicProc.MainWindowTitle } else { "" }
  if (-not $fgProc) {
    $fallbackNames = @("Antigravity", "Code", "Cursor", "Windsurf", "chrome", "msedge", "firefox", "arc")
    foreach ($fn in $fallbackNames) {
      $fp = Get-Process -Name $fn -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle } | Select-Object -First 1
      if ($fp) {
        $fgProc = [string]$fp.ProcessName
        $fgTitle = [string]$fp.MainWindowTitle
        break
      }
    }
  }
  @{ fgProc = $fgProc; fgTitle = $fgTitle; lolGame = $lolGame; lolLobby = $lolLobby; musicTitle = $musicTitle } | ConvertTo-Json -Compress
}
`;
  ps.stdin.write(initScript + "\n");

  const rl = readline.createInterface({ input: ps.stdout });
  const queue = [];
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{")) return;
    const resolver = queue.shift();
    if (resolver) {
      try {
        resolver(JSON.parse(trimmed));
      } catch {
        resolver({});
      }
    }
  });

  return {
    inspect() {
      return new Promise((resolve) => {
        queue.push(resolve);
        ps.stdin.write("Get-RoverSnapshot\n");
      });
    },
    close() {
      rl.close();
      ps.kill();
    },
  };
}

async function postPresence(payload) {
  const headers = { "Content-Type": "application/json" };
  if (SECRET) {
    headers.Authorization = `Bearer ${SECRET}`;
  }
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
}

async function main() {
  console.log(`[presence] Reporting to ${ENDPOINT} every ${INTERVAL_MS / 1000}s...`);
  const inspector =
    process.platform === "win32"
      ? createWindowsInspector()
      : {
          async inspect() {
            return { fgProc: "Code", fgTitle: "rover - Visual Studio Code" };
          },
          close() {},
        };

  let currentAppId = "";
  let startedAt = Date.now();
  let shuttingDown = false;

  const tick = async () => {
    if (shuttingDown) return;
    try {
      const snap = await inspector.inspect();
      const parsed = parseSnapshot(snap);
      if (parsed.appId !== currentAppId) {
        currentAppId = parsed.appId;
        startedAt = Date.now();
      }
      await postPresence({ ...parsed, startedAt });
      console.log(
        `[presence] ✓ ${parsed.appName}${parsed.details ? ` · ${parsed.details}` : ""}${
          parsed.listening ? ` (♪ ${parsed.listening})` : ""
        }`,
      );
    } catch (err) {
      console.error(`[presence] ✗ ${err instanceof Error ? err.message : err}`);
    }
  };

  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log("\n[presence] Marking offline and exiting...");
    inspector.close();
    try {
      await postPresence({ offline: true });
    } catch {}
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await tick();
  setInterval(tick, INTERVAL_MS);
}

main();
