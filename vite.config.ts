import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import vike from "vike/plugin";
import { defineConfig } from "vite";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default defineConfig({
  plugins: [
    vike(),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": resolve(__dirname, "."),
    },
  },

  server: {
    port: 3100,
    hmr: {
      port: 3101,
    },
    proxy: {
      // absplayer API endpoints
      "/api": {
        target: "http://audiobooks.highgarden.lat",
        changeOrigin: true,
      },
      // Auth endpoints (refresh)
      "/auth": {
        target: "http://audiobooks.highgarden.lat",
        changeOrigin: true,
      },
      // Audio streaming
      "/public": {
        target: "http://audiobooks.highgarden.lat",
        changeOrigin: true,
      },
      "/s": {
        target: "http://audiobooks.highgarden.lat",
        changeOrigin: true,
      },
      // Root endpoints (ping, login)
      "/ping": {
        target: "http://audiobooks.highgarden.lat",
        changeOrigin: true,
      },
      "/login": {
        target: "http://audiobooks.highgarden.lat",
        changeOrigin: true,
      },
    },
  },

  build: {
    sourcemap: true,
  },
});
