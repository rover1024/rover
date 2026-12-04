/**
 * Cloudflare Pages Function: /api/presence
 * -----------------------------------------------------------------------------
 * - GET  /api/presence : Returns Rover's current online/offline status, active
 *                        app, and active device platform (`macos` / `windows`).
 * - POST /api/presence : Receives heartbeat from `scripts/presence-agent.mjs`
 *                        (authenticated via `Authorization: Bearer <PRESENCE_SECRET>`).
 *                        Supports multiple devices (e.g. Mac + Windows) without
 *                        overwriting each other, automatically selecting the
 *                        most recently active device.
 *
 * Cloudflare Pages bindings (Settings -> Bindings / Variables and secrets):
 * - KV Namespace binding : `PRESENCE_KV` (for global edge persistence)
 * - Secret variable      : `PRESENCE_SECRET` (required for POST in production)
 */

interface KVNamespaceLike {
  get(key: string, type: "json"): Promise<unknown | null>;
  put(key: string, value: string): Promise<void>;
}

interface Env {
  PRESENCE_KV?: KVNamespaceLike;
  PRESENCE_SECRET?: string;
}

type DevicePlatform = "macos" | "windows" | "linux";

interface StoredDevicePresence {
  deviceId: string;
  platform?: DevicePlatform;
  offline?: boolean;
  idleSec?: number;
  appId?: string;
  appName?: string;
  category?: string;
  details?: string;
  listening?: string;
  startedAt?: number;
  updatedAt: number;
}

interface StoredPresenceV2 {
  version: 2;
  devices: Record<string, StoredDevicePresence>;
  lastActiveAt?: number;
}

interface LegacyStoredPresence {
  offline?: boolean;
  platform?: DevicePlatform;
  appId?: string;
  appName?: string;
  category?: string;
  details?: string;
  listening?: string;
  startedAt?: number;
  updatedAt: number;
}

interface PostBody {
  deviceId?: string;
  platform?: string;
  offline?: boolean;
  idleSec?: number;
  appId?: string;
  appName?: string;
  category?: string;
  details?: string;
  listening?: string;
  startedAt?: number;
}

const KV_KEY = "rover_presence_v1";
const ONLINE_TTL_MS = 360_000;
const ACTIVE_IDLE_THRESHOLD_SEC = 300;
const STALE_DEVICE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const globalStore = globalThis as typeof globalThis & {
  __ROVER_PRESENCE_STORE__?: StoredPresenceV2;
};

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Presence-Key",
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
    },
  });
}

function isLocalhostRequest(request: Request): boolean {
  try {
    const { hostname } = new URL(request.url);
    return hostname === "localhost" || hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

function normalizePlatform(raw?: string): DevicePlatform | undefined {
  if (!raw) return undefined;
  const val = raw.trim().toLowerCase();
  if (val === "macos" || val === "darwin" || val === "mac") return "macos";
  if (val === "windows" || val === "win32" || val === "win") return "windows";
  if (val === "linux") return "linux";
  return undefined;
}

function sanitizeDeviceId(raw?: string): string {
  const cleaned = String(raw || "default")
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 48);
  return cleaned || "default";
}

function normalizeStore(raw: unknown): StoredPresenceV2 {
  if (
    raw &&
    typeof raw === "object" &&
    (raw as StoredPresenceV2).version === 2 &&
    (raw as StoredPresenceV2).devices &&
    typeof (raw as StoredPresenceV2).devices === "object"
  ) {
    return raw as StoredPresenceV2;
  }

  if (raw && typeof raw === "object" && typeof (raw as LegacyStoredPresence).updatedAt === "number") {
    const legacy = raw as LegacyStoredPresence;
    return {
      version: 2,
      devices: {
        legacy: {
          deviceId: "legacy",
          platform: normalizePlatform(legacy.platform),
          offline: legacy.offline,
          appId: legacy.appId,
          appName: legacy.appName,
          category: legacy.category,
          details: legacy.details,
          listening: legacy.listening,
          startedAt: legacy.startedAt,
          updatedAt: legacy.updatedAt,
        },
      },
      lastActiveAt: legacy.updatedAt,
    };
  }

  return { version: 2, devices: {} };
}

async function readStore(env?: Env): Promise<StoredPresenceV2> {
  if (env?.PRESENCE_KV) {
    try {
      const raw = await env.PRESENCE_KV.get(KV_KEY, "json");
      if (raw) {
        const normalized = normalizeStore(raw);
        globalStore.__ROVER_PRESENCE_STORE__ = normalized;
        return normalized;
      }
    } catch {
      // Fall back to in-memory isolate cache below.
    }
  }
  if (globalStore.__ROVER_PRESENCE_STORE__) {
    return globalStore.__ROVER_PRESENCE_STORE__;
  }
  return { version: 2, devices: {} };
}

function effectiveIdleSec(dev: StoredDevicePresence, now: number): number {
  const reported =
    typeof dev.idleSec === "number" && Number.isFinite(dev.idleSec) && dev.idleSec >= 0
      ? dev.idleSec
      : 0;
  const ageSec = Math.max(0, Math.floor((now - dev.updatedAt) / 1000));
  return reported + ageSec;
}

function pickPrimaryDevice(
  devices: StoredDevicePresence[],
  now: number,
): StoredDevicePresence | null {
  const onlineDevices = devices.filter(
    (d) => !d.offline && now - d.updatedAt < ONLINE_TTL_MS,
  );
  if (onlineDevices.length === 0) return null;
  if (onlineDevices.length === 1) return onlineDevices[0];

  onlineDevices.sort((a, b) => {
    const idleA = effectiveIdleSec(a, now);
    const idleB = effectiveIdleSec(b, now);
    const activeA = idleA < ACTIVE_IDLE_THRESHOLD_SEC ? 1 : 0;
    const activeB = idleB < ACTIVE_IDLE_THRESHOLD_SEC ? 1 : 0;
    if (activeA !== activeB) return activeB - activeA;

    if (Math.abs(idleA - idleB) > 20) {
      return idleA - idleB;
    }

    const playA = a.category === "playing" ? 1 : 0;
    const playB = b.category === "playing" ? 1 : 0;
    if (playA !== playB) return playB - playA;

    const musicA = a.category === "listening" || a.listening ? 1 : 0;
    const musicB = b.category === "listening" || b.listening ? 1 : 0;
    if (musicA !== musicB) return musicB - musicA;

    return b.updatedAt - a.updatedAt;
  });

  return onlineDevices[0];
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: { env?: Env }): Promise<Response> {
  const store = await readStore(context.env);
  const allDevices = Object.values(store.devices);

  if (allDevices.length === 0) {
    return jsonResponse({ online: false });
  }

  const now = Date.now();
  const active = pickPrimaryDevice(allDevices, now);

  if (!active) {
    const latestUpdatedAt = allDevices.reduce(
      (max, d) => (d.updatedAt > max ? d.updatedAt : max),
      store.lastActiveAt || 0,
    );
    return jsonResponse({
      online: false,
      updatedAt: latestUpdatedAt || undefined,
    });
  }

  return jsonResponse({
    online: true,
    platform: active.platform,
    appId: active.appId || "desktop",
    appName: active.appName || "Online",
    category: active.category || "active",
    details: active.details || "",
    listening: active.listening || "",
    startedAt: active.startedAt || active.updatedAt,
    updatedAt: active.updatedAt,
  });
}

export async function onRequestPost(context: {
  request: Request;
  env?: Env;
}): Promise<Response> {
  const { request, env } = context;
  const secret = env?.PRESENCE_SECRET?.trim();
  const authHeader = request.headers.get("Authorization") || "";
  const bearer = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : request.headers.get("X-Presence-Key")?.trim() || "";

  if (secret) {
    if (bearer !== secret) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }
  } else if (!isLocalhostRequest(request)) {
    return jsonResponse(
      { error: "PRESENCE_SECRET is not configured on server" },
      401,
    );
  }

  let body: PostBody;
  try {
    body = (await request.json()) as PostBody;
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }

  const now = Date.now();
  const store = await readStore(env);
  const deviceId = sanitizeDeviceId(body.deviceId);
  const prev = store.devices[deviceId];
  const platform = normalizePlatform(body.platform) ?? prev?.platform;
  const idleSec =
    typeof body.idleSec === "number" && Number.isFinite(body.idleSec) && body.idleSec >= 0
      ? Math.min(86_400, Math.floor(body.idleSec))
      : 0;

  const record: StoredDevicePresence = body.offline
    ? {
        deviceId,
        platform,
        offline: true,
        updatedAt: now,
      }
    : {
        deviceId,
        platform,
        offline: false,
        idleSec,
        appId: String(body.appId || "desktop").slice(0, 32),
        appName: String(body.appName || "Desktop").slice(0, 64),
        category: String(body.category || "active").slice(0, 24),
        details: String(body.details || "").slice(0, 140),
        listening: String(body.listening || "").slice(0, 120),
        startedAt:
          typeof body.startedAt === "number" && body.startedAt > 0
            ? body.startedAt
            : prev && !prev.offline && prev.appId === body.appId && prev.startedAt
              ? prev.startedAt
              : now,
        updatedAt: now,
      };

  const nextDevices: Record<string, StoredDevicePresence> = {};
  for (const [id, item] of Object.entries(store.devices)) {
    if (id === "legacy") continue;
    if (now - item.updatedAt < STALE_DEVICE_TTL_MS) {
      nextDevices[id] = item;
    }
  }
  nextDevices[deviceId] = record;

  const nextStore: StoredPresenceV2 = {
    version: 2,
    devices: nextDevices,
    lastActiveAt: !record.offline ? now : store.lastActiveAt,
  };

  globalStore.__ROVER_PRESENCE_STORE__ = nextStore;
  if (env?.PRESENCE_KV) {
    await env.PRESENCE_KV.put(KV_KEY, JSON.stringify(nextStore));
  }

  return jsonResponse({
    ok: true,
    online: !record.offline,
    platform: record.platform,
    updatedAt: now,
  });
}
