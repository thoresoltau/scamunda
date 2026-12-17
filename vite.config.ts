import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

/** Ensure /zeebe-drill and /c8-trainer redirect to trailing slash so relative/hash routes stay clean. */
function trailingSlashMpa(): Plugin {
  const dirs = new Set(['/zeebe-drill', '/c8-trainer']);
  const middleware = (
    req: { url?: string },
    res: { statusCode: number; setHeader: (k: string, v: string) => void; end: () => void },
    next: () => void,
  ) => {
    const raw = req.url ?? '';
    const [pathname, search] = raw.split('?');
    if (pathname && dirs.has(pathname)) {
      res.statusCode = 302;
      res.setHeader('Location', `${pathname}/${search ? `?${search}` : ''}`);
      res.end();
      return;
    }
    next();
  };
  return {
    name: 'trailing-slash-mpa',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), trailingSlashMpa()],
  // Progress lives in localStorage, which is bound to the origin: keep port fixed.
  server: { port: 8808, strictPort: true },
  preview: { port: 8808, strictPort: true },
  build: {
    rollupOptions: {
      input: {
        hub: resolve(import.meta.dirname, 'index.html'),
        zeebeDrill: resolve(import.meta.dirname, 'zeebe-drill/index.html'),
        c8Trainer: resolve(import.meta.dirname, 'c8-trainer/index.html'),
      },
    },
  },
});
