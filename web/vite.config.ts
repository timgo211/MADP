import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const api = process.env.API_PROXY ?? 'http://localhost:8787';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  // En développement, le site relaie les appels d'API : le navigateur ne voit qu'une origine.
  server: { proxy: Object.fromEntries(['/places', '/regions', '/departments', '/geo'].map((path) => [path, api])) },
});
