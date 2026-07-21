import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { viteStaticCopy } from "vite-plugin-static-copy";

const repositoryName = process.env.GITHUB_REPOSITORY?.split("/")[1];
const isUserSite = repositoryName?.endsWith(".github.io") ?? false;
const base =
  process.env.GITHUB_ACTIONS === "true" && repositoryName && !isUserSite
    ? `/${repositoryName}/`
    : "/";

export default defineConfig({
  base,
  plugins: [
    react(),
    viteStaticCopy({
      targets: [
        {
          src: "node_modules/@excalidraw/excalidraw/dist/prod/fonts/*",
          dest: "excalidraw-assets/fonts",
        },
      ],
    }),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icons/*.svg", "excalidraw-assets/fonts/*"],
      manifest: {
        name: "Exc — Local Drawing",
        short_name: "Exc",
        description: "A private, offline-first drawing workspace.",
        display: "standalone",
        theme_color: "#111827",
        background_color: "#f7f7f5",
        icons: [
          {
            src: "icons/icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
        navigateFallback: "index.html",
      },
    }),
  ],
  optimizeDeps: {
    esbuildOptions: {
      target: "es2022",
      treeShaking: true,
    },
  },
  test: {
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    restoreMocks: true,
    server: {
      deps: {
        inline: ["@excalidraw/excalidraw", "open-color"],
      },
    },
  },
});
