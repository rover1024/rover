/**
 * Captures live Desktop (PC) + Mobile (MB) screenshots from the built ./dist site
 * using local Chrome/Edge headless + CDP, then composites them into Apple-style
 * MacBook + iPhone device mockups for README.md:
 *   - public/preview-light.png
 *   - public/preview-dark.png
 *
 * Usage:
 *   npm run build
 *   node scripts/capture-preview.mjs
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT, "dist");
const PUBLIC_DIR = path.join(ROOT, "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".glb": "model/gltf-binary",
  ".hdr": "application/octet-stream",
};

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("No Chrome/Edge executable found. Set CHROME_PATH env var.");
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
      if (reqUrl.pathname === "/api/presence") {
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(
          JSON.stringify({
            online: true,
            appId: "vscode",
            appName: "VS Code",
            category: "coding",
            details: "rover · BentoHome.tsx",
            listening: "晴天 - 周杰伦",
            startedAt: Date.now() - (25 * 60 + 42) * 1000,
            updatedAt: Date.now(),
          }),
        );
        return;
      }
      let filePath = path.join(rootDir, decodeURIComponent(reqUrl.pathname));
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!fs.existsSync(filePath)) {
        filePath = path.join(rootDir, "index.html");
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve);
      this.ws.addEventListener("error", reject);
    });
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.ws.close();
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForPageReady(cdp) {
  for (let i = 0; i < 60; i++) {
    const res = await cdp.send("Runtime.evaluate", {
      expression: `(() => {
        const canvas = document.querySelector('canvas');
        return Boolean(
          document.readyState === 'complete' &&
          canvas &&
          canvas.width > 0 &&
          getComputedStyle(canvas).visibility === 'visible'
        );
      })()`,
      returnByValue: true,
    });
    if (res?.result?.value) break;
    await sleep(250);
  }
  await sleep(1200);
}

async function captureViewport(cdp, url, { width, height, scale = 2, theme }) {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: scale,
    mobile: width < 600,
  });
  await cdp.send("Page.navigate", { url: "about:blank" });
  await sleep(120);

  await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `localStorage.setItem('rover-theme', '${theme}'); localStorage.setItem('rover-lang', 'zh');`,
  });

  await cdp.send("Page.navigate", { url });
  await waitForPageReady(cdp);

  // Ensure theme class is synced cleanly
  await cdp.send("Runtime.evaluate", {
    expression: `(() => {
      localStorage.setItem('rover-theme', '${theme}');
      const root = document.documentElement;
      if ('${theme}' === 'dark') { root.classList.add('dark'); root.classList.remove('light'); }
      else { root.classList.remove('dark'); root.classList.add('light'); }
      window.scrollTo(0, 0);
    })()`,
  });
  await sleep(600);

  const shot = await cdp.send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
  });
  return shot.data;
}

function buildCompositeHtml({ desktopB64, mobileB64, theme }) {
  const isDark = theme === "dark";
  const bg = isDark
    ? "radial-gradient(ellipse 85% 75% at 50% 42%, #131826 0%, #07090e 78%)"
    : "radial-gradient(ellipse 85% 75% at 50% 42%, #ffffff 0%, #eef1f7 80%)";
  const frameBorder = isDark ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.14)";
  const macShell = isDark ? "#14171f" : "#181a20";
  const macBase = isDark
    ? "linear-gradient(180deg, #2b303c 0%, #171a22 100%)"
    : "linear-gradient(180deg, #d8dce4 0%, #aeb5c2 100%)";
  const phoneShell = isDark ? "#161922" : "#1b1e26";

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1440px;
    height: 860px;
    overflow: hidden;
    background: ${bg};
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: -apple-system, BlinkMacSystemFont, "Inter", sans-serif;
  }
  .stage {
    position: relative;
    width: 1320px;
    height: 760px;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    padding-left: 24px;
  }
  /* MacBook Display Mockup */
  .macbook {
    position: relative;
    width: 1090px;
    display: flex;
    flex-direction: column;
    align-items: center;
    filter: drop-shadow(0 36px 72px rgba(0, 0, 0, ${isDark ? "0.65" : "0.22"}));
  }
  .mac-lid {
    width: 1030px;
    padding: 16px 16px 14px;
    border-radius: 26px 26px 10px 10px;
    background: ${macShell};
    border: 1.5px solid ${frameBorder};
    position: relative;
  }
  .mac-camera {
    position: absolute;
    top: 6px;
    left: 50%;
    transform: translateX(-50%);
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #2e3440;
  }
  .mac-screen {
    width: 100%;
    aspect-ratio: 1440 / 900;
    border-radius: 12px;
    overflow: hidden;
    background: ${isDark ? "#050608" : "#f2f2f5"};
    border: 1px solid rgba(255,255,255,0.06);
  }
  .mac-screen img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top center;
    display: block;
  }
  .mac-base {
    width: 1090px;
    height: 20px;
    background: ${macBase};
    border-radius: 2px 2px 16px 16px;
    position: relative;
    box-shadow: inset 0 1px 0 rgba(255,255,255,0.35);
  }
  .mac-notch {
    position: absolute;
    top: 0;
    left: 50%;
    transform: translateX(-50%);
    width: 132px;
    height: 6px;
    border-radius: 0 0 6px 6px;
    background: rgba(0,0,0,0.22);
  }
  /* iPhone Overlapping Mobile Mockup */
  .iphone {
    position: absolute;
    right: 22px;
    bottom: 42px;
    width: 286px;
    padding: 11px;
    border-radius: 44px;
    background: ${phoneShell};
    border: 1.5px solid ${frameBorder};
    box-shadow:
      0 32px 68px rgba(0, 0, 0, ${isDark ? "0.78" : "0.30"}),
      0 0 0 1px rgba(255,255,255,0.06) inset;
  }
  .iphone-island {
    position: absolute;
    top: 17px;
    left: 50%;
    transform: translateX(-50%);
    width: 74px;
    height: 18px;
    border-radius: 999px;
    background: #08090c;
    z-index: 5;
  }
  .iphone-screen {
    width: 100%;
    aspect-ratio: 390 / 820;
    border-radius: 34px;
    overflow: hidden;
    background: ${isDark ? "#050608" : "#f2f2f5"};
    display: flex;
    flex-direction: column;
  }
  .iphone-statusbar {
    height: 30px;
    flex-shrink: 0;
    padding: 8px 20px 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 9.5px;
    font-weight: 600;
    letter-spacing: 0.02em;
    color: ${isDark ? "#e5e7eb" : "#111827"};
    background: ${isDark ? "#050608" : "#f2f2f5"};
  }
  .iphone-screen img {
    width: 100%;
    flex: 1;
    min-height: 0;
    object-fit: cover;
    object-position: top center;
    display: block;
  }
</style>
</head>
<body>
  <div class="stage">
    <div class="macbook">
      <div class="mac-lid">
        <div class="mac-camera"></div>
        <div class="mac-screen">
          <img src="data:image/png;base64,${desktopB64}" />
        </div>
      </div>
      <div class="mac-base">
        <div class="mac-notch"></div>
      </div>
    </div>
    <div class="iphone">
      <div class="iphone-island"></div>
      <div class="iphone-screen">
        <div class="iphone-statusbar">
          <span>9:41</span>
          <span>5G</span>
        </div>
        <img src="data:image/png;base64,${mobileB64}" />
      </div>
    </div>
  </div>
</body>
</html>`;
}

async function main() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error("dist/ does not exist. Run `npm run build` first.");
  }

  const browserPath = findBrowserExecutable();
  const { server, port } = await startStaticServer(DIST_DIR);
  const siteUrl = `http://127.0.0.1:${port}/`;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "rover-cdp-"));

  const chrome = spawn(
    browserPath,
    [
      "--headless=new",
      "--disable-gpu-sandbox",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "about:blank",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );

  let cdp;
  try {
    const wsEndpoint = await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Timed out waiting for DevTools WebSocket")),
        15000,
      );
      const onData = (chunk) => {
        const text = chunk.toString();
        const match = text.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) {
          clearTimeout(timer);
          resolve(match[1]);
        }
      };
      chrome.stderr.on("data", onData);
      chrome.stdout.on("data", onData);
      chrome.on("exit", (code) => {
        clearTimeout(timer);
        reject(new Error(`Browser exited early with code ${code}`));
      });
    });

    const baseHttp = wsEndpoint
      .replace(/^ws:/, "http:")
      .replace(/\/devtools\/browser\/.*$/, "");
    const targetsRes = await fetch(`${baseHttp}/json/list`);
    const targets = await targetsRes.json();
    const pageTarget = targets.find((t) => t.type === "page") || targets[0];

    cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    for (const theme of ["light", "dark"]) {
      console.log(`Capturing ${theme} desktop + mobile screenshots...`);
      const desktopB64 = await captureViewport(cdp, siteUrl, {
        width: 1440,
        height: 900,
        scale: 2,
        theme,
      });
      const mobileB64 = await captureViewport(cdp, siteUrl, {
        width: 390,
        height: 820,
        scale: 2,
        theme,
      });

      const compositeHtml = buildCompositeHtml({
        desktopB64,
        mobileB64,
        theme,
      });

      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width: 1440,
        height: 860,
        deviceScaleFactor: 2,
        mobile: false,
      });
      await cdp.send("Page.setDocumentContent", {
        frameId: pageTarget.id,
        html: compositeHtml,
      });
      await sleep(500);

      const compositeShot = await cdp.send("Page.captureScreenshot", {
        format: "png",
        fromSurface: true,
      });

      const outPath = path.join(PUBLIC_DIR, `preview-${theme}.png`);
      fs.writeFileSync(outPath, Buffer.from(compositeShot.data, "base64"));
      console.log(`Saved ${path.relative(ROOT, outPath)}`);
    }
  } finally {
    try {
      await cdp?.send("Browser.close");
    } catch {}
    cdp?.close();
    chrome.kill();
    server.close();
    await sleep(300);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 });
    } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
