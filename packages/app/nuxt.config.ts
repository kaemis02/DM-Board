import pkg from './package.json'
import { PRODUCT_NAME } from './app/utils/product'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@nuxt/test-utils', '@nuxtjs/i18n', '@pinia/nuxt', 'nuxt-spyglass', 'nuxt-freeform'],

  devtools: { enabled: true },

  app: {
    head: {
      title: PRODUCT_NAME,
      meta: [{ name: 'description', content: 'A private campaign workspace for Game Masters.' }],
      link: [
        { rel: 'icon', type: 'image/png', href: '/favicon.png' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: 'anonymous' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;900&family=Cinzel:wght@400;700&family=Cinzel+Decorative:wght@400;700;900&display=swap',
        },
      ],
    },
  },

  css: [
    // MUST be first so the layer order is established before vuetify ships its layers
    '@/assets/css/layer-order.css',
    'vuetify/styles',
    '@mdi/font/css/materialdesignicons.css',
    '@/assets/md-editor-theme.css',
    '@/assets/css/animations.css',
    '@/assets/css/dashboard.css',
    // DM eBoard base design system (D&D Beyond inspired)
    '@/assets/css/dm-base.css',
  ],

  runtimeConfig: {
    public: {
      appVersion: pkg.version,
    },
  },

  build: {
    transpile: ['vuetify'],
  },
  compatibilityDate: '2025-07-15',

  nitro: {
    storage: {
      pictures: {
        driver: 'fs',
        base: './uploads',
      },
    },
    // Bundle server/assets/ directory for server-side access via useStorage('assets:server')
    serverAssets: [{ baseName: 'server', dir: './server/assets' }],
    // Mark better-sqlite3 as external to preserve native bindings
    rollupConfig: {
      external: ['better-sqlite3'],
    },
  },

  vite: {
    ssr: {
      noExternal: ['vuetify'],
    },
  },
  hooks: {
    'vite:extendConfig': extendViteConfig,
  },

  eslint: {
    config: {
      stylistic: {
        indent: 2,
        quotes: 'single',
        semi: false,
      },
    },
  },

  i18n: {
    locales: [
      { code: 'en', name: 'English', file: 'en.json' },
      { code: 'es', name: 'Español', file: 'es.json' },
    ],
    defaultLocale: 'en',
    langDir: 'locales',
    strategy: 'no_prefix',
    compilation: {
      strictMessage: false,
    },
  },

  // Dev-only unified browser+server log capture for AI debugging. Module is a
  // no-op in production builds (it checks `nuxt.options.dev` internally).
  // Logs land in .data/spyglass/logs.ndjson (gitignored by default).
  spyglass: {
    enabled: true,
    logFile: '.data/spyglass/logs.ndjson',
  },
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extendViteConfig(config: any) {
  const plugin = config.plugins?.find((p: unknown) => isPlugin(p, 'nuxt:environments'))
  if (plugin) plugin.enforce = 'pre'
}

function isPlugin(plugin: unknown, name: string): plugin is { name: string, enforce?: string } {
  return !!(plugin && typeof plugin === 'object' && 'name' in plugin && plugin.name === name)
}
