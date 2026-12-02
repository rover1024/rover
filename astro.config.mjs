// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  integrations: [react()],

  vite: {
    plugins: [tailwindcss()],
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
