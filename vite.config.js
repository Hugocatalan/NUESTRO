import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'beneficio-db.json');

function localJsonDbPlugin() {
  return {
    name: 'local-json-db',
    configureServer(server) {
      server.middlewares.use('/api/state', (req, res, next) => {
        if (req.method === 'GET') {
          try {
            if (!fs.existsSync(DATA_FILE)) {
              res.statusCode = 204;
              res.end();
              return;
            }
            const raw = fs.readFileSync(DATA_FILE, 'utf-8');
            res.setHeader('Content-Type', 'application/json');
            res.end(raw);
          } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err.message }));
          }
          return;
        }

        if (req.method === 'PUT' || req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              JSON.parse(body);
              fs.mkdirSync(DATA_DIR, { recursive: true });
              fs.writeFileSync(DATA_FILE, body, 'utf-8');
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true }));
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: err.message }));
            }
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), localJsonDbPlugin()],
  server: {
    port: 5173,
    strictPort: false,
  },
});
