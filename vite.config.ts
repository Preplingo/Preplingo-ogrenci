import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import {defineConfig, type Plugin} from 'vite';

function stampSwCacheName(): Plugin {
  let rootDir = __dirname;
  let outDir = 'dist';

  return {
    name: 'stamp-sw-cache-name',
    apply: 'build',
    configResolved(resolvedConfig) {
      rootDir = resolvedConfig.root;
      outDir = resolvedConfig.build.outDir || 'dist';
    },
    closeBundle() {
      const swPath = path.resolve(rootDir, outDir, 'sw.js');
      if (!fs.existsSync(swPath)) {
        throw new Error(`[stampSwCacheName] Service worker file not found: ${swPath}`);
      }

      const raw = fs.readFileSync(swPath, 'utf8');
      const cacheNameRegex = /^const CACHE_NAME = '[^']+';/m;
      if (!cacheNameRegex.test(raw)) {
        throw new Error(`[stampSwCacheName] Could not find "const CACHE_NAME = '...';" in ${swPath}`);
      }

      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
      const nextCacheName = `preplingo-ogrenci-${stamp}`;

      const updated = raw.replace(cacheNameRegex, `const CACHE_NAME = '${nextCacheName}';`);
      fs.writeFileSync(swPath, updated, 'utf8');
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), stampSwCacheName()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
