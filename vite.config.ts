/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { msw } from 'msw/vite';
import { defineConfig, loadEnv } from 'vite';

const DEFAULT_API_PROXY_TARGET = 'http://localhost:3000';

export default defineConfig(({ command, mode }) => {
  // Lee también las variables sin prefijo VITE_ (API_PROXY_TARGET no llega al cliente).
  const env = loadEnv(mode, process.cwd(), '');
  const apiProxyTarget = env.API_PROXY_TARGET || DEFAULT_API_PROXY_TARGET;

  return {
    plugins: [
      // Tiene que ir antes que el plugin de React.
      tanstackRouter({ target: 'react', autoCodeSplitting: true, quoteStyle: 'single' }),
      react(),
      tailwindcss(),
      // Solo en `vite dev`: sirve /mockServiceWorker.js para MSW. En el build no existe.
      ...(command === 'serve' ? [msw({ mode: 'worker-only' })] : []),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: apiProxyTarget,
          // Sin timeout: las conexiones largas (SSE del tiempo real) no se cortan.
          timeout: 0,
          proxyTimeout: 0,
        },
      },
    },
    preview: {
      port: 4173,
      proxy: {
        '/api': { target: apiProxyTarget, timeout: 0, proxyTimeout: 0 },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      css: false,
      restoreMocks: true,
      // Casi todas las pruebas montan la app completa (router + rutas con code splitting): la primera
      // de cada archivo transforma e importa los módulos de la ruta en frío, y con los ~28 archivos
      // corriendo en paralelo (un jsdom por archivo) eso pasa de los 5 s por defecto en una máquina
      // cargada. Se sube el tope; las pruebas rápidas no se vuelven más lentas.
      testTimeout: 20_000,
      hookTimeout: 20_000,
    },
  };
});
