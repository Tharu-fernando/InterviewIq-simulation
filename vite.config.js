import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Forward API calls to the Express server (server/), so the app and API share an origin in dev.
    proxy: { '/api': 'http://localhost:4000' },
  },
});
