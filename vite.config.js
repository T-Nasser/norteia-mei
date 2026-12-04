import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

/**
 * Trava de segurança em tempo de build: impede que qualquer variável pública
 * com prefixo VITE_PUBLIC_ carregue nomes suspeitos de segredos/chaves de banco.
 */
function norteiaEnvSecurityGuard() {
  const SUSPICIOUS_KEY_RE = /SECRET|PRIVATE|PASSWORD|PASSWD|DB_PASS|DB_USER|DATABASE|TOKEN|API_KEY|JWT|SMTP/i;
  return {
    name: 'norteia-env-security-guard',
    configResolved(resolvedConfig) {
      const env = resolvedConfig.env || {};
      for (const key of Object.keys(env)) {
        const isPublicVar =
          key.startsWith('VITE_PUBLIC_') ||
          key === 'VITE_API_URL' ||
          key === 'VITE_GOOGLE_CLIENT_ID';
        if (isPublicVar && SUSPICIOUS_KEY_RE.test(key)) {
          throw new Error(
            `[Segurança Norteia MEI] PROIBIDO: A variável "${key}" parece conter um segredo e usa exposição pública no front-end! Mova-a para o servidor PHP (Alwaysdata).`,
          );
        }
      }
    },
  };
}

export default defineConfig(({ mode }) => ({
  envPrefix: ['VITE_PUBLIC_', 'VITE_API_URL', 'VITE_GOOGLE_CLIENT_ID'],
  plugins: [
    norteiaEnvSecurityGuard(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'theme-init.js',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'favicon.png',
        'brand/logo-icon-dark.png',
        'brand/logo-icon-light.png',
        'brand/logo-full-dark.png',
        'brand/logo-full-light.png',
      ],
      manifest: {
        id: '/',
        name: 'Norteia MEI',
        short_name: 'Norteia MEI',
        description:
          'Organize vendas, recibos, DAS mensal, declaração anual (DASN) e limite do seu MEI sem complicação.',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait-primary',
        theme_color: '#0F172A',
        background_color: '#000000',
        categories: ['business', 'finance', 'productivity'],
        icons: [
          {
            src: '/pwa-192x192-v2.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512-v2.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512-v2.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Registrar venda',
            short_name: 'Nova venda',
            description: 'Registrar rapidamente uma nova venda em PIX, Dinheiro, Crédito ou Débito',
            url: '/?registrar=receita',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Novo recibo',
            short_name: 'Recibo',
            description: 'Emitir um novo recibo de venda para enviar ao cliente',
            url: '/notas?novo=1',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Central do DAS',
            short_name: 'DAS & MEI',
            description: 'Ver guia do mês, declaração DASN, saúde do MEI e simulador',
            url: '/das',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Preço Certo',
            short_name: 'Preço Certo',
            description: 'Calcular o preço ideal de produtos e serviços',
            url: '/preco-certo',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api(\/|$)/, /^\/admin-api(\/|$)/],
      },
      devOptions: {
        enabled: mode === 'development',
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  esbuild: {
    drop: mode === 'production' ? ['debugger'] : [],
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion': ['framer-motion'],
          'vendor-pdf': ['jspdf', 'html2canvas'],
        },
      },
    },
  },
  server: {
    port: 5173,
    open: false,
    proxy: {
      '/api': {
        target: process.env.DEV_API_TARGET || 'https://nasser.alwaysdata.net',
        changeOrigin: true,
        secure: true,
        cookieDomainRewrite: 'localhost',
      },
    },
  },
}));

