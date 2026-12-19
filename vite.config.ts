import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    // Code-splitting (ESP-04/15): vendor em chunk próprio cacheável.
    rollupOptions: { output: { manualChunks: (id: string) => id.includes('node_modules/react') ? 'vendor' : (id.includes('node_modules/dexie') || id.includes('node_modules/zod')) ? 'dados' : undefined } },
  },
  base: '/orcamento-express/',
  plugins: [
    react(),
    // Sem este plugin o `@import 'tailwindcss'` do index.css não gera
    // nenhuma utilidade — o app renderiza sem estilo (bug encontrado na
    // verificação visual pré-publicação, 2026-12-08).
    tailwindcss(),
    VitePWA({
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'],
      manifest: {
        background_color: '#FFF7ED',
        description:
          'Orçamento profissional em PDF para prestadores de serviço — catálogo, desconto, validade, WhatsApp, histórico, offline, em pt-BR.',
        display: 'standalone',
        icons: [
          {
            purpose: 'any',
            sizes: '192x192',
            src: 'icons/icon-192.png',
            type: 'image/png',
          },
          {
            purpose: 'any',
            sizes: '512x512',
            src: 'icons/icon-512.png',
            type: 'image/png',
          },
          {
            purpose: 'maskable',
            sizes: '512x512',
            src: 'icons/maskable-512.png',
            type: 'image/png',
          },
        ],
        lang: 'pt-BR',
        name: 'Orçamento Express',
        short_name: 'Orçamento Express',
        start_url: '/orcamento-express/',
        theme_color: '#C2410C',
      },
      registerType: 'autoUpdate',
      workbox: {
        // O app é pt-BR: só os subconjuntos latinos das fontes entram no
        // pré-cache. Os demais subconjuntos só inchariam o cache offline.
        globIgnores: [
          '**/*-cyrillic-*.woff2',
          '**/*-greek-*.woff2',
          '**/*-vietnamese-*.woff2',
        ],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
    }),
  ],
});
