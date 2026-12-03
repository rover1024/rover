// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Lightweight local dev middleware mirroring `functions/api/presence.ts`
 * so `npm run dev` + `npm run presence` works out-of-the-box on localhost:4321.
 */
function localPresenceDevPlugin() {
  /** @type {any} */
  let state = null;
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
          const isOnline = Boolean(state && !state.offline && Date.now() - state.updatedAt < ONLINE_TTL_MS);
          if (!isOnline) {
            res.end(JSON.stringify({ online: false, updatedAt: state?.updatedAt }));
            return;
          }
          res.end(JSON.stringify({ online: true, ...state }));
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
              state = body.offline
                ? { offline: true, updatedAt: now }
                : {
                    offline: false,
                    appId: String(body.appId || 'desktop').slice(0, 32),
                    appName: String(body.appName || 'Desktop').slice(0, 64),
                    category: String(body.category || 'active').slice(0, 24),
                    details: String(body.details || '').slice(0, 140),
                    listening: String(body.listening || '').slice(0, 120),
                    startedAt:
                      typeof body.startedAt === 'number' && body.startedAt > 0
                        ? body.startedAt
                        : state && !state.offline && state.appId === body.appId && state.startedAt
                          ? state.startedAt
                          : now,
                    updatedAt: now,
                  };
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, online: !state.offline, updatedAt: now }));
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
