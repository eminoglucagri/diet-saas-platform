// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    VitePWA({
      strategies: "generateSW",
      registerType: "prompt",
      injectRegister: null,
      // Never activate the SW in dev / preview iframe.
      devOptions: { enabled: false },
      // Manifest is in /public, don't overwrite it from here.
      manifest: false,
      includeAssets: [
        "favicon.ico",
        "icon-192.png",
        "icon-512.png",
        "manifest.webmanifest",
      ],
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webp,woff2}"],
        // Inject our push event handler into the generated SW.
        importScripts: ["/sw-push.js"],
        navigateFallback: "/offline",
        navigateFallbackDenylist: [
          /^\/api\//,
          /^\/hooks\//,
          /^\/~oauth/,
          /\/_server\//,
          /\/_build\//,
        ],
        cleanupOutdatedCaches: true,
        clientsClaim: false,
        skipWaiting: false,
        // 5MB cap so SW install doesn't fail on large bundles
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          // 1) App build assets — immutable, cache forever
          {
            urlPattern: ({ url }) =>
              url.pathname.startsWith("/_build/assets/") ||
              url.pathname.startsWith("/assets/"),
            handler: "CacheFirst",
            options: {
              cacheName: "app-assets-v1",
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // 2) Google Fonts CSS — SWR (small, updated rarely)
          {
            urlPattern: ({ url }) => url.origin === "https://fonts.googleapis.com",
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "google-fonts-css-v1",
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // 3) Google Fonts files — CacheFirst (immutable)
          {
            urlPattern: ({ url }) => url.origin === "https://fonts.gstatic.com",
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-files-v1",
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // 4) Supabase storage public images (avatars, success-stories, certificates,
          //    food-photos signed URLs etc.) — CacheFirst
          {
            urlPattern: ({ url }) =>
              /\.supabase\.co$/.test(url.hostname) &&
              url.pathname.startsWith("/storage/v1/object/"),
            handler: "CacheFirst",
            options: {
              cacheName: "supabase-storage-v1",
              expiration: { maxEntries: 150, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
              rangeRequests: true,
            },
          },
          // 5) Supabase REST reads we want available offline — SWR
          //    (diet plans, schedule, water, food_logs, profiles)
          {
            urlPattern: ({ url, request }) =>
              /\.supabase\.co$/.test(url.hostname) &&
              url.pathname.startsWith("/rest/v1/") &&
              request.method === "GET" &&
              /\/(diet_plans|daily_meal_schedule|food_logs|water_logs|measurements|messages|profiles|clients|site_settings|diet_methods)/.test(
                url.pathname,
              ),
            handler: "NetworkFirst",
            options: {
              cacheName: "supabase-rest-v1",
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // 6) Panel HTML navigations — NetworkFirst with offline fallback
          {
            urlPattern: ({ request, url }) =>
              request.mode === "navigate" && url.pathname.startsWith("/panel"),
            handler: "NetworkFirst",
            options: {
              cacheName: "panel-html-v1",
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 3 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});
