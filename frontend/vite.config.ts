import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    // Accept the Arena live-preview host (*.e2b.app) as well as localhost.
    // NOTE: keep exactly one vite.config.* file in this directory — Vite picks
    // the first match (js before ts), so a stray compiled vite.config.js
    // (emitted by `tsc -b`) silently shadows this file. tsconfig.node.json
    // therefore sets noEmit, and these artifacts are gitignored.
    allowedHosts: [".e2b.app"],
    // Proxy API calls to the FastAPI backend during development.
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
    allowedHosts: [".e2b.app"],
    // Same API proxy as dev, so the production preview works on a single port.
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        changeOrigin: true,
      },
    },
  },
});
