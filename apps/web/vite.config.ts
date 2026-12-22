import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function audPlainTextPlugin(): Plugin {
  const middleware = (
    req: { url?: string },
    res: {
      setHeader: (name: string, value: string) => void;
      writeHead: (...args: unknown[]) => unknown;
    },
    next: () => void,
  ) => {
    const pathname = (req.url ?? '').split('?')[0] ?? '';
    if (pathname.startsWith('/assets/audio/') && pathname.endsWith('.aud')) {
      const contentType = 'text/plain; charset=utf-8';
      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');

      const originalWriteHead = res.writeHead.bind(res);
      res.writeHead = (...args: unknown[]) => {
        const last = args[args.length - 1];
        if (last && typeof last === 'object' && !Array.isArray(last)) {
          const headers = last as Record<string, unknown>;
          for (const key of Object.keys(headers)) {
            if (key.toLowerCase() === 'content-type') {
              delete headers[key];
            }
          }
          headers['Content-Type'] = contentType;
        }
        return originalWriteHead(...args);
      };
    }
    next();
  };

  return {
    name: 'aud-plain-text-header',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

const proxyConfig = {
  '/api': { target: 'http://127.0.0.1:3001', changeOrigin: true },
  '/socket.io': {
    target: 'http://127.0.0.1:3001',
    ws: true,
    changeOrigin: true,
    configure: (proxy: {
      on: (event: string, listener: (...args: any[]) => void) => void;
    }) => {
      const handleSocketError = (err: NodeJS.ErrnoException) => {
        if (err?.code === 'ECONNRESET' || err?.code === 'ECONNABORTED') {
          return;
        }
        console.error('[vite proxy /socket.io error]', err?.message ?? err);
      };
      proxy.on('error', handleSocketError);
      proxy.on('proxyReqWs', (_proxyReq: unknown, _req: unknown, socket: { on: (e: string, cb: (err: NodeJS.ErrnoException) => void) => void }) => {
        socket.on('error', handleSocketError);
      });
    },
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), audPlainTextPlugin()],
  server: {
    host: true,
    allowedHosts: true,
    proxy: proxyConfig,
  },
  preview: {
    host: true,
    port: 4173,
    allowedHosts: true,
    proxy: proxyConfig,
  },
});