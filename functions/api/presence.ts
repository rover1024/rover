/**
 * Cloudflare Pages Function: /api/presence
 * -----------------------------------------------------------------------------
 * - GET  /api/presence : Returns Rover's current online/offline status & active app.
 * - POST /api/presence : Receives heartbeat from `scripts/presence-agent.mjs`
 *                        (authenticated via `Authorization: Bearer <PRESENCE_SECRET>`).
 *
 * Optional Cloudflare Pages bindings (Settings -> Functions):
 * - KV Namespace binding : `PRESENCE_KV` (recommended for global edge persistence)
 * - Environment variable : `PRESENCE_SECRET` (required for POST in production)
 */

interface KVNamespaceLike {
  get(key: string, type: "json"): Promise<StoredPresence | null>;
  put(key: string, value: string): Promise<void>;
}

interface Env {
  PRESENCE_KV?: KVNamespaceLike;
  PRESENCE_SECRET?: string;
}

interface StoredPresence {
  offline?: boolean;
  appId?: string;
  appName?: string;
  category?: string;
  details?: string;
  listening?: string;
  startedAt?: number;
  updatedAt: number;
}

const KV_KEY = "rover_presence_v1";
const ONLINE_TTL_MS = 90_000;

const globalStore = globalThis as typeof globalThis & {
  __ROVER_PRESENCE__?: StoredPresence;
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

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: { env?: Env }): Promise<Response> {
  let record: StoredPresence | null = null;
  if (context.env?.PRESENCE_KV) {
    try {
      record = await context.env.PRESENCE_KV.get(KV_KEY, "json");
    } catch {
      record = null;
    }
  }
  if (!record && globalStore.__ROVER_PRESENCE__) {
    record = globalStore.__ROVER_PRESENCE__;
  }

  if (!record) {
    return jsonResponse({ online: false });
  }

  const isFresh = Date.now() - record.updatedAt < ONLINE_TTL_MS;
  const online = Boolean(!record.offline && isFresh);

  if (!online) {
    return jsonResponse({
      online: false,
      updatedAt: record.updatedAt,
    });
  }

  return jsonResponse({
    online: true,
    appId: record.appId || "desktop",
    appName: record.appName || "Online",
    category: record.category || "active",
    details: record.details || "",
    listening: record.listening || "",
    startedAt: record.startedAt || record.updatedAt,
    updatedAt: record.updatedAt,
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

  let body: Partial<StoredPresence>;
  try {
    body = (await request.json()) as Partial<StoredPresence>;
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }

  const now = Date.now();
  const prev =
    (env?.PRESENCE_KV
      ? await env.PRESENCE_KV.get(KV_KEY, "json").catch(() => null)
      : null) || globalStore.__ROVER_PRESENCE__;

  const record: StoredPresence = body.offline
    ? {
        offline: true,
        updatedAt: now,
      }
    : {
        offline: false,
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

  globalStore.__ROVER_PRESENCE__ = record;
  if (env?.PRESENCE_KV) {
    await env.PRESENCE_KV.put(KV_KEY, JSON.stringify(record));
  }

  return jsonResponse({ ok: true, online: !record.offline, updatedAt: now });
}
