import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'local-save-api',
      async configureServer(server) {
        const { handler } = await import('./scripts/local.mjs');
        server.middlewares.use(async (req, res, next) => {
          if (req.url?.split('?')[0] !== '/api/partida') return next();
          const worker = await server.ssrLoadModule('/worker/index.js');
          await handler(worker.default)(req, res);
        });
      }
    }
  ]
});
