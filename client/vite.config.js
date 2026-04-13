import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/auth': 'http://localhost:3000',
      '/consents': 'http://localhost:3000',
      '/admin': 'http://localhost:3000',
      '/audit': 'http://localhost:3000'
    }
  }
});

