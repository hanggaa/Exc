import { existsSync, readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { viteStaticCopy } from "vite-plugin-static-copy";
import { resolveDeploymentBase } from "./src/app/deploymentBase";

const repositoryName = process.env.GITHUB_REPOSITORY?.split("/")[1];
const cnameUrl = new URL("./public/CNAME", import.meta.url);
const customDomain = existsSync(cnameUrl)
  ? readFileSync(cnameUrl, "utf8").trim() || null
  : null;
const base = resolveDeploymentBase({
  customDomain,
  githubActions: process.env.GITHUB_ACTIONS === "true",
  repositoryName,
});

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
