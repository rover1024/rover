/**
 * Rover Desktop Presence Agent (Zero-Dependency Cross-Platform Reporter)
 * -----------------------------------------------------------------------------
 * Detects your active desktop software & background music on macOS and Windows
 * and sends heartbeats every 15s to `/api/presence`:
 *   - VS Code / Cursor / Antigravity / Windsurf / Trae / JetBrains / Xcode
 *   - Browsers (Safari / Chrome / Edge / Arc / Dia / Firefox / Brave — name only, never webpage titles)
 *   - Discord & Telegram (app name only, never chat titles)
 *   - 网易云音乐 (NetEase Cloud Music — foreground & background playback)
 *   - Steam (client & active Steam games) + 英雄联盟 (League of Legends)
 *   - Multi-device aware: reports platform (`macos` / `windows`) + idle seconds
 *     so Mac and Windows switch automatically without overwriting each other.
 *
 * Configuration (via `.env` or environment variables):
 *   PRESENCE_ENDPOINT=https://rover.wuwa.uno/api/presence
 *   PRESENCE_SECRET=your_secret_token
 *   PRESENCE_DEVICE_ID=optional_custom_device_id
 *
 * Usage:
 *   pnpm run presence
 */

import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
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
const PLATFORM =
  process.platform === "darwin"
    ? "macos"
    : process.platform === "win32"
      ? "windows"
      : "linux";
const DEVICE_ID = (
  process.env.PRESENCE_DEVICE_ID?.trim() || `${PLATFORM}-${os.hostname()}`
)
  .replace(/[^a-zA-Z0-9._-]/g, "_")
  .slice(0, 48);
const INTERVAL_MS = 30_000;
const HEARTBEAT_MAX_AGE_MS = 180_000;
const AUTO_OFFLINE_IDLE_SEC = 1_200;

const BROWSER_BY_BUNDLE = {
  "com.apple.safari": { appId: "safari", appName: "Safari" },
  "com.google.chrome": { appId: "chrome", appName: "Google Chrome" },
  "com.google.chrome.canary": { appId: "chrome", appName: "Google Chrome" },
  "com.microsoft.edgemac": { appId: "edge", appName: "Microsoft Edge" },
  "company.thebrowser.browser": { appId: "arc", appName: "Arc" },
  "company.thebrowser.dia": { appId: "dia", appName: "Dia" },
  "org.mozilla.firefox": { appId: "firefox", appName: "Firefox" },
  "com.brave.browser": { appId: "brave", appName: "Brave" },
  "com.operasoftware.opera": { appId: "browser", appName: "Opera" },
  "com.vivaldi.vivaldi": { appId: "browser", appName: "Vivaldi" },
  "app.zen-browser.zen": { appId: "browser", appName: "Zen" },
  "com.citrolabs.ego.lite": { appId: "chrome", appName: "Ego Browser" },
};

const BROWSER_BY_PROC = {
  chrome: { appId: "chrome", appName: "Google Chrome" },
  "google chrome": { appId: "chrome", appName: "Google Chrome" },
  safari: { appId: "safari", appName: "Safari" },
  msedge: { appId: "edge", appName: "Microsoft Edge" },
  "microsoft edge": { appId: "edge", appName: "Microsoft Edge" },
  arc: { appId: "arc", appName: "Arc" },
  dia: { appId: "dia", appName: "Dia" },
  firefox: { appId: "firefox", appName: "Firefox" },
  brave: { appId: "brave", appName: "Brave" },
  "brave browser": { appId: "brave", appName: "Brave" },
  opera: { appId: "browser", appName: "Opera" },
  vivaldi: { appId: "browser", appName: "Vivaldi" },
  zen: { appId: "browser", appName: "Zen" },
  "ego lite": { appId: "chrome", appName: "Ego Browser" },
  "doubao browser": { appId: "chrome", appName: "Doubao Browser" },
};

const TERMINAL_BUNDLES = new Set([
  "com.apple.terminal",
  "com.googlecode.iterm2",
  "dev.warp.warp-stable",
  "com.mitchellh.ghostty",
  "com.github.wez.wezterm",
  "org.alacritty",
]);

const TERMINAL_PROCS = new Set([
  "windowsterminal",
  "pwsh",
  "powershell",
  "cmd",
  "wezterm-gui",
  "alacritty",
  "terminal",
  "iterm2",
  "warp",
  "ghostty",
]);

function cleanMusicTitle(raw) {
  if (!raw) return "";
  const t = raw.trim();
  if (!t || t === "网易云音乐" || t === "桌面歌词" || t === "迷你播放器") {
    return "";
  }
  return t.replace(/\s*-\s*网易云音乐$/, "").trim();
}

function parseIdeDetails(title, suffixRe) {
  if (!title) return "";
  const parts = title
    .replace(suffixRe, "")
    .split(/\s+[-—]\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const file = parts[0] ? path.basename(parts[0]) : "";
  const workspace = parts[1] ? path.basename(parts[1]) : "";
  if (workspace && file) return `${workspace} · ${file}`;
  return workspace || file || "";
}

function parseSnapshot(snap) {
  const proc = (snap.fgProc || "").trim();
  const procLower = proc.toLowerCase();
  const bundleLower = (snap.fgBundleId || "").trim().toLowerCase();
  const title = (snap.fgTitle || "").trim();
  const musicSong = cleanMusicTitle(snap.musicTitle);
  const musicLabel = musicSong || (snap.musicPlaying ? "网易云音乐" : "");

  // 1. Active games take highest priority (even if briefly alt-tabbed)
  if (snap.lolGame || procLower === "league of legends") {
    return {
      appId: "lol",
      appName: "英雄联盟",
      category: "playing",
      details: "召唤师峡谷对局中",
      listening: musicLabel,
    };
  }

  if (snap.steamGame) {
    return {
      appId: "steam",
      appName: "Steam",
      category: "playing",
      details: String(snap.steamGame).trim(),
      listening: musicLabel,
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
      listening: musicLabel,
    };
  }

  // 3. Steam client in foreground
  if (
    bundleLower.startsWith("com.valvesoftware.steam") ||
    procLower === "steam" ||
    procLower === "steamwebhelper" ||
    procLower === "steam_osx"
  ) {
    return {
      appId: "steam",
      appName: "Steam",
      category: "using",
      details: "",
      listening: musicLabel,
    };
  }

  // 4. VS Code / Cursor / Antigravity / Windsurf / Trae / Xcode / JetBrains
  if (
    bundleLower === "com.microsoft.vscode" ||
    bundleLower === "com.microsoft.vscodeinsiders" ||
    procLower === "code" ||
    procLower === "code - insiders" ||
    procLower === "visual studio code"
  ) {
    return {
      appId: "vscode",
      appName: "VS Code",
      category: "coding",
      details: parseIdeDetails(title, /\s*[-—]\s*Visual Studio Code.*$/i),
      listening: musicLabel,
    };
  }

  if (
    bundleLower === "com.todesktop.230313mzl4w4u92" ||
    procLower === "cursor"
  ) {
    return {
      appId: "cursor",
      appName: "Cursor",
      category: "coding",
      details: parseIdeDetails(title, /\s*[-—]\s*Cursor.*$/i),
      listening: musicLabel,
    };
  }

  if (
    bundleLower === "com.google.antigravity" ||
    procLower === "antigravity" ||
    procLower === "windsurf" ||
    procLower === "trae"
  ) {
    const appLabel =
      bundleLower === "com.google.antigravity" || procLower === "antigravity"
        ? "Antigravity"
        : procLower === "windsurf"
          ? "Windsurf"
          : "Trae";
    return {
      appId: "vscode",
      appName: appLabel,
      category: "coding",
      details: parseIdeDetails(
        title,
        /\s*[-—]\s*(Antigravity|Windsurf|Trae).*$/i,
      ),
      listening: musicLabel,
    };
  }

  if (bundleLower === "com.apple.dt.xcode" || procLower === "xcode") {
    return {
      appId: "vscode",
      appName: "Xcode",
      category: "coding",
      details: "",
      listening: musicLabel,
    };
  }

  if (
    ["goland64", "idea64", "pycharm64", "webstorm64", "goland", "webstorm", "pycharm"].includes(
      procLower,
    ) ||
    bundleLower.startsWith("com.jetbrains.")
  ) {
    const ideNames = {
      goland64: "GoLand",
      goland: "GoLand",
      idea64: "IntelliJ IDEA",
      pycharm64: "PyCharm",
      pycharm: "PyCharm",
      webstorm64: "WebStorm",
      webstorm: "WebStorm",
    };
    const project = title ? title.split(/\s*[-–—]\s*/)[0]?.trim() || "" : "";
    return {
      appId: "vscode",
      appName: ideNames[procLower] || proc || "JetBrains IDE",
      category: "coding",
      details: project,
      listening: musicLabel,
    };
  }

  // 5. Discord (app name only, never exposes server/DM titles)
  if (
    bundleLower.startsWith("com.hnc.discord") ||
    procLower === "discord" ||
    procLower === "discordcanary" ||
    procLower === "discordptb"
  ) {
    return {
      appId: "discord",
      appName: "Discord",
      category: "chatting",
      details: "",
      listening: musicLabel,
    };
  }

  // 6. Telegram (app name only, never exposes chat names)
  if (
    bundleLower === "ru.keepcoder.telegram" ||
    bundleLower === "org.telegram.desktop" ||
    procLower === "telegram" ||
    procLower === "telegram desktop"
  ) {
    return {
      appId: "telegram",
      appName: "Telegram",
      category: "chatting",
      details: "",
      listening: musicLabel,
    };
  }

  // 7. NetEase Cloud Music in foreground
  if (
    bundleLower === "com.netease.163music" ||
    procLower === "cloudmusic" ||
    procLower === "neteasemusic" ||
    proc === "网易云音乐"
  ) {
    return {
      appId: "netease",
      appName: "网易云音乐",
      category: "listening",
      details: musicSong || "",
      listening: "",
    };
  }

  // 8. Browsers — strictly browser name only, never webpage titles
  const browser =
    BROWSER_BY_BUNDLE[bundleLower] || BROWSER_BY_PROC[procLower];
  if (browser) {
    return {
      appId: browser.appId,
      appName: browser.appName,
      category: "browsing",
      details: "",
      listening: musicLabel,
    };
  }

  // 9. Terminals
  if (TERMINAL_BUNDLES.has(bundleLower) || TERMINAL_PROCS.has(procLower)) {
    return {
      appId: "terminal",
      appName: "Terminal",
      category: "coding",
      details: "",
      listening: musicLabel,
    };
  }

  // 10. Background NetEase Cloud Music playback while on other apps/desktop
  if (musicSong || snap.musicPlaying) {
    return {
      appId: "netease",
      appName: "网易云音乐",
      category: "listening",
      details: musicSong || "",
      listening: "",
    };
  }

  // 11. League Lobby open in background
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

function createMacInspector() {
  async function safeExec(cmd, args) {
    try {
      const { stdout } = await execFileAsync(cmd, args, {
        encoding: "utf8",
        timeout: 3_000,
        maxBuffer: 1024 * 1024,
      });
      return stdout;
    } catch {
      return "";
    }
  }

  return {
    async inspect() {
      const [frontAsnRaw, ioregOut, pmsetOut, psOut] = await Promise.all([
        safeExec("/usr/bin/lsappinfo", ["front"]),
        safeExec("/usr/sbin/ioreg", ["-c", "IOHIDSystem", "-d", "4"]),
        safeExec("/usr/bin/pmset", ["-g", "assertions"]),
        safeExec("/bin/ps", ["-axo", "comm="]),
      ]);

      let fgProc = "";
      let fgBundleId = "";
      const frontAsn = frontAsnRaw.trim();
      if (frontAsn) {
        const infoOut = await safeExec("/usr/bin/lsappinfo", [
          "info",
          "-only",
          "name,bundleid",
          frontAsn,
        ]);
        const nameMatch = infoOut.match(/^"([^"]+)"/);
        const bundleMatch = infoOut.match(/bundleID="([^"]+)"/i);
        fgProc = nameMatch ? nameMatch[1].trim() : "";
        fgBundleId = bundleMatch ? bundleMatch[1].trim() : "";
      }

      const idleMatch = ioregOut.match(/"HIDIdleTime"\s*=\s*(\d+)/);
      const idleSec = idleMatch
        ? Math.max(0, Math.floor(Number(idleMatch[1]) / 1e9))
        : 0;

      const bundleLower = fgBundleId.toLowerCase();
      const procLower = fgProc.toLowerCase();
      const locked =
        bundleLower === "com.apple.loginwindow" ||
        bundleLower === "com.apple.screensaver.engine" ||
        procLower === "loginwindow" ||
        procLower === "screensaverengine";

      const musicPlaying = /NetEase\s*CloudMusic\s+is\s+playing\s+music/i.test(
        pmsetOut,
      );

      let steamGame = "";
      let lolGame = false;
      for (const line of psOut.split("\n")) {
        if (!steamGame) {
          const m = line.match(/\/Steam\/steamapps\/common\/([^/]+)\//);
          if (m && m[1] && !/^Steam/i.test(m[1])) {
            steamGame = m[1].trim();
          }
        }
        if (/League of Legends\.app/i.test(line)) {
          lolGame = true;
        }
      }

      return {
        fgProc,
        fgBundleId,
        fgTitle: "",
        idleSec,
        locked,
        musicTitle: "",
        musicPlaying,
        steamGame,
        lolGame,
        lolLobby: false,
      };
    },
    close() {},
  };
}

function createWindowsInspector() {
  const ps = spawn(
    "powershell.exe",
    [
      "-NoLogo",
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-Command",
      "-",
    ],
    { stdio: ["pipe", "pipe", "ignore"], windowsHide: true },
  );

  const initScript = `
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class RoverWin32 {
  [StructLayout(LayoutKind.Sequential)]
  public struct LASTINPUTINFO {
    public uint cbSize;
    public uint dwTime;
  }
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
  [DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);
  public static int GetIdleSeconds() {
    LASTINPUTINFO lii = new LASTINPUTINFO();
    lii.cbSize = (uint)Marshal.SizeOf(typeof(LASTINPUTINFO));
    if (!GetLastInputInfo(ref lii)) return 0;
    uint elapsedMs = unchecked((uint)Environment.TickCount - lii.dwTime);
    return (int)(elapsedMs / 1000);
  }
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
  $idleSec = [RoverWin32]::GetIdleSeconds()
  $locked = ($fgProc -eq "LogonUI") -or ($fgProc -eq "LockApp")
  $lolGame = [bool](Get-Process -Name "League of Legends" -ErrorAction SilentlyContinue)
  $lolLobby = [bool](Get-Process -Name "LeagueClientUx" -ErrorAction SilentlyContinue)
  $steamGame = ""
  try {
    $runningAppId = (Get-ItemProperty -Path "HKCU:\\Software\\Valve\\Steam" -Name "RunningAppID" -ErrorAction SilentlyContinue).RunningAppID
    if ($runningAppId -and $runningAppId -gt 0) {
      $appKey = Get-ItemProperty -Path "HKCU:\\Software\\Valve\\Steam\\Apps\\$runningAppId" -Name "Name" -ErrorAction SilentlyContinue
      $steamGame = if ($appKey -and $appKey.Name) { [string]$appKey.Name } else { "Steam" }
    }
  } catch {}
  $musicProc = Get-Process -Name "cloudmusic" -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle } | Select-Object -First 1
  $musicTitle = if ($musicProc) { [string]$musicProc.MainWindowTitle } else { "" }
  if (-not $fgProc -and -not $locked) {
    $fallbackNames = @("Antigravity", "Code", "Cursor", "Windsurf", "Discord", "Telegram", "steam", "chrome", "msedge", "firefox", "arc")
    foreach ($fn in $fallbackNames) {
      $fp = Get-Process -Name $fn -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle } | Select-Object -First 1
      if ($fp) {
        $fgProc = [string]$fp.ProcessName
        $fgTitle = [string]$fp.MainWindowTitle
        break
      }
    }
  }
  @{
    fgProc = $fgProc
    fgTitle = $fgTitle
    idleSec = $idleSec
    locked = $locked
    lolGame = $lolGame
    lolLobby = $lolLobby
    steamGame = $steamGame
    musicTitle = $musicTitle
    musicPlaying = [bool]$musicTitle
  } | ConvertTo-Json -Compress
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
    body: JSON.stringify({
      deviceId: DEVICE_ID,
      platform: PLATFORM,
      ...payload,
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
}

async function main() {
  console.log(
    `[presence] (${PLATFORM}/${DEVICE_ID}) Reporting to ${ENDPOINT} every ${INTERVAL_MS / 1000}s...`,
  );
  const inspector =
    process.platform === "win32"
      ? createWindowsInspector()
      : process.platform === "darwin"
        ? createMacInspector()
        : {
            async inspect() {
              return { fgProc: "desktop", fgTitle: "", idleSec: 0, locked: false };
            },
            close() {},
          };

  let currentAppId = "";
  let startedAt = Date.now();
  let shuttingDown = false;
  let reportedOffline = false;
  let lastStateKey = "";
  let lastSentAt = 0;

  const tick = async () => {
    if (shuttingDown) return;
    try {
      const snap = await inspector.inspect();
      const idleSec =
        typeof snap.idleSec === "number" && Number.isFinite(snap.idleSec)
          ? Math.max(0, Math.floor(snap.idleSec))
          : 0;
      const parsed = parseSnapshot(snap);
      const isActiveMediaOrGame =
        parsed.category === "playing" ||
        parsed.category === "listening" ||
        Boolean(parsed.listening);

      const shouldGoOffline =
        Boolean(snap.locked) ||
        (idleSec >= AUTO_OFFLINE_IDLE_SEC && !isActiveMediaOrGame);

      if (shouldGoOffline) {
        if (!reportedOffline) {
          await postPresence({ offline: true });
          reportedOffline = true;
          currentAppId = "";
          lastStateKey = "";
          lastSentAt = Date.now();
          console.log(
            `[presence] ○ Marked offline (${snap.locked ? "screen locked" : `idle ${idleSec}s`})`,
          );
        }
        return;
      }

      reportedOffline = false;
      if (parsed.appId !== currentAppId) {
        currentAppId = parsed.appId;
        startedAt = Date.now();
      }
      const stateKey = JSON.stringify([
        parsed.appId,
        parsed.appName,
        parsed.category,
        parsed.details,
        parsed.listening,
      ]);
      const now = Date.now();
      if (stateKey === lastStateKey && now - lastSentAt < HEARTBEAT_MAX_AGE_MS) {
        return;
      }
      await postPresence({ ...parsed, idleSec, startedAt });
      lastStateKey = stateKey;
      lastSentAt = now;
      console.log(
        `[presence] ✓ [${PLATFORM}] ${parsed.appName}${parsed.details ? ` · ${parsed.details}` : ""}${
          parsed.listening ? ` (♪ ${parsed.listening})` : ""
        } (idle ${idleSec}s)`,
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
