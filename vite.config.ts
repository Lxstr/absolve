import tailwindcss from "@tailwindcss/vite";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import react from "@vitejs/plugin-react";
import vike from "vike/plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    vike(),
    react(),
    sentryVitePlugin({
      sourcemaps: {
        disable: false,
      },
    }),
    tailwindcss(),
  ],

  server: {
    port: 3100,
    hmr: {
      port: 3101,
    },
    proxy: {
      // Audiobookshelf API endpoints
      "/api": {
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
