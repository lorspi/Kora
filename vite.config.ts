import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {existsSync, readFileSync, readdirSync} from 'fs';

// Embed the build version so the app can detect stale SW caches at runtime
const APP_VERSION = readFileSync('public/version.txt', 'utf-8').trim();

/**
 * Serves Excalidraw's fonts from Kora (/excalidraw/fonts) instead of its CDN, so boards work
 * offline. The Chinese one (Xiaolai, 13 MB) is left out: it is only asked for, to the CDN, by
 * boards with Chinese text.
 */
function excalidrawFonts(): Plugin {
  const root = path.resolve(__dirname, 'node_modules/@excalidraw/excalidraw/dist/prod/fonts');
  const families = () => readdirSync(root).filter((f) => f !== 'Xiaolai');
  return {
    name: 'kora-excalidraw-fonts',
    configureServer(server) {
      server.middlewares.use('/excalidraw/fonts', (req, res, next) => {
        const [family, file] = decodeURIComponent((req.url ?? '').split('?')[0]).split('/').filter(Boolean);
        const full = path.join(root, family ?? '', path.basename(file ?? ''));
        if (!file || !families().includes(family) || !existsSync(full)) return next();
        res.setHeader('Content-Type', 'font/woff2');
        res.end(readFileSync(full));
      });
    },
    generateBundle() {
      for (const family of families()) {
        for (const file of readdirSync(path.join(root, family))) {
          this.emitFile({ type: 'asset', fileName: `excalidraw/fonts/${family}/${file}`, source: readFileSync(path.join(root, family, file)) });
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    define: {
      __APP_VERSION__: JSON.stringify(APP_VERSION),
    },
    plugins: [react(), tailwindcss(), excalidrawFonts()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 2200,
      rollupOptions: {
        output: {
          manualChunks: (id) => {
            if (id.includes('node_modules')) {
              if (id.includes('react-dom') || id.includes('/react/')) {
                return 'vendor-react';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('jszip')) {
                return 'vendor-jszip';
              }
              if (id.includes('zustand')) {
                return 'vendor-zustand';
              }
              if (id.includes('cytoscape')) {
                return 'vendor-cytoscape';
              }
              if (id.includes('katex')) {
                return 'vendor-katex';
              }
              if (id.includes('elkjs') || id.includes('elk-worker')) {
                return 'vendor-elk';
              }
              if (id.includes('d3-') || id.includes('/d3/')) {
                return 'vendor-d3';
              }
              if (id.includes('dagre') || id.includes('graphlib')) {
                return 'vendor-dagre';
              }
              if (id.includes('mermaid')) {
                return 'vendor-mermaid';
              }
            }
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify - file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      // The Cloudflare backend is a separate project: its local state (.wrangler/) changes
      // on every request while `wrangler dev` runs and must not reload the app.
      watch: process.env.DISABLE_HMR === 'true' ? null : { ignored: ['**/cloudflare-backend/**'] },
      host: "::",
      port: 8080,
      allowedHosts: ["test.lorspi.com"],
    },
  };
});
