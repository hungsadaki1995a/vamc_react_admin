import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig(({ mode }) => {
  // Backend the dev server proxies `/api` to. Override per machine in `.env.local`
  // (e.g. VITE_API_PROXY_TARGET=http://localhost:7200 for the local admin backend).
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const proxyTarget = (env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8080').replace(/\/+$/, '');
  // Origin sent to the backend must be in its CORS allow-list, which names `localhost`.
  const proxyOrigin = proxyTarget.replace('127.0.0.1', 'localhost');

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 3000,
      strictPort: true,
      // Playwright writes reports and traces under e2e/; watching them reloads the app mid-test
      watch: { ignored: ['**/e2e/**'] },
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          configure: (proxy) => {
            // Rewrite Origin header to match backend CORS allowed origins.
            // Browser always sends Origin on POST even for same-origin proxy requests (RFC 6454).
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.setHeader('Origin', proxyOrigin);
            });
          },
        },
        // Live events of the auction monitor
        '/ws-auction': {
          target: proxyTarget,
          changeOrigin: true,
          ws: true,
          configure: (proxy) => {
            proxy.on('proxyReqWs', (proxyReq) => {
              proxyReq.setHeader('Origin', proxyOrigin);
            });
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          // Function-based manualChunks: handles transitive deps automatically.
          // String-map manualChunks only splits the listed entry points;
          // their internal dependencies still end up in the main bundle.
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (id.endsWith('.css')) return;

            // Heavy editors — loaded lazily via componentRegistry
            if (id.includes('@univerjs') || id.includes('univer')) return 'editor-univer';
            if (id.includes('@tiptap') || id.includes('prosemirror')) return 'editor-tiptap';
            if (id.includes('@monaco-editor') || id.includes('monaco-editor'))
              return 'editor-monaco';

            // Data-heavy libraries
            if (id.includes('xlsx')) return 'xlsx';
            if (id.includes('ag-grid')) return 'ag-grid';
            if (id.includes('chart.js') || id.includes('chartjs')) return 'chartjs';

            // Ant Design + rc-* + @rc-component/* components (large, split from main bundle)
            if (
              id.includes('antd') ||
              id.includes('@ant-design') ||
              id.includes('/rc-') ||
              id.includes('@rc-component')
            )
              return 'antd-vendor';

            // React core — must include react/ itself, not just react-dom
            if (
              /[/\\]node_modules[/\\](react|react-dom|react-router(?:-dom)?|scheduler)[/\\]/.test(
                id,
              )
            )
              return 'react-vendor';

            // State & data fetching
            if (id.includes('zustand') || id.includes('@tanstack') || id.includes('axios'))
              return 'state-vendor';

            // Remaining node_modules → vendor bundle
            return 'vendor';
          },
        },
      },
    },
  };
});
