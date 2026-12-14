import react from "@vitejs/plugin-react";
import { defineConfig, type ProxyOptions } from "vite";

/**
 * api.koios.rest is keyless but does not send CORS headers on GET responses, so browsers cannot
 * call it directly. Dev and preview servers forward `/koios/*` to it server-side instead.
 */
const koiosProxy: Record<string, ProxyOptions> = {
  "/koios": {
    target: "https://api.koios.rest",
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/koios/, "/api/v1"),
  },
};

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
    proxy: koiosProxy,
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
    strictPort: true,
    proxy: koiosProxy,
  },
});
