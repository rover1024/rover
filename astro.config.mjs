// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Lightweight local dev middleware mirroring `functions/api/presence.ts`
 * so `npm run dev` + `npm run presence` works out-of-the-box on localhost:4321.
 */
function localPresenceDevPlugin() {
  /** @type {Record<string, any>} */
  const devices = {};
  const ONLINE_TTL_MS = 90_000;

  return {
    name: 'rover-local-presence-api',
    /** @param {any} server */
    configureServer(server) {
      server.middlewares.use('/api/presence', (/** @type {any} */ req, /** @type {any} */ res) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Presence-Key');
        res.setHeader('Cache-Control', 'no-store');

        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }

        if (req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          const now = Date.now();
          const all = Object.values(devices);
          const onlineList = all
            .filter((d) => !d.offline && now - d.updatedAt < ONLINE_TTL_MS)
            .sort((a, b) => (a.idleSec ?? 0) - (b.idleSec ?? 0) || b.updatedAt - a.updatedAt);
          const active = onlineList[0];
          if (!active) {
            const latest = all.reduce((m, d) => (d.updatedAt > m ? d.updatedAt : m), 0);
            res.end(JSON.stringify({ online: false, updatedAt: latest || undefined }));
            return;
          }
          res.end(JSON.stringify({ online: true, ...active }));
          return;
        }

        if (req.method === 'POST') {
          let raw = '';
          req.on('data', (/** @type {Buffer} */ chunk) => {
            raw += chunk.toString();
          });
          req.on('end', () => {
            try {
              const body = JSON.parse(raw || '{}');
              const now = Date.now();
              const deviceId = String(body.deviceId || 'default').slice(0, 48);
              const prev = devices[deviceId];
              const next = body.offline
                ? { deviceId, platform: body.platform || prev?.platform, offline: true, updatedAt: now }
                : {
                    deviceId,
                    platform: body.platform || prev?.platform,
                    offline: false,
                    idleSec: typeof body.idleSec === 'number' ? body.idleSec : 0,
                    appId: String(body.appId || 'desktop').slice(0, 32),
                    appName: String(body.appName || 'Desktop').slice(0, 64),
                    category: String(body.category || 'active').slice(0, 24),
                    details: String(body.details || '').slice(0, 140),
                    listening: String(body.listening || '').slice(0, 120),
                    startedAt:
                      typeof body.startedAt === 'number' && body.startedAt > 0
                        ? body.startedAt
                        : prev && !prev.offline && prev.appId === body.appId && prev.startedAt
                          ? prev.startedAt
                          : now,
                    updatedAt: now,
                  };
              devices[deviceId] = next;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, online: !next.offline, updatedAt: now }));
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: 'Invalid JSON' }));
            }
          });
          return;
        }

        res.statusCode = 405;
        res.end();
      });
    },
  };
}

export default defineConfig({
  integrations: [react()],

  vite: {
    plugins: [tailwindcss(), localPresenceDevPlugin()],
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('vite/preload-helper')) {
              return 'preload-helper';
            }
            if (
              id.includes('/node_modules/react/') ||
              id.includes('/node_modules/react-dom/') ||
              id.includes('/node_modules/scheduler/')
            ) {
              return 'react-vendor';
            }
            if (id.includes('/node_modules/three/')) {
              return 'three-core';
            }
            if (id.includes('@react-three/fiber')) {
              return 'r3f-vendor';
            }
            if (id.includes('@react-three/drei') || id.includes('three-stdlib')) {
              return 'drei-vendor';
            }
            if (id.includes('framer-motion')) {
              return 'motion-vendor';
            }
            if (id.includes('leaflet')) {
              return 'leaflet-vendor';
            }
          },
        },
      },
    },
  },
});
