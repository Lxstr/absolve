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
    proxy: {
      "/api/audiobookshelf": {
        target: "http://192.168.4.109:3333",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/audiobookshelf/, "/audiobookshelf"),
      },
    },
  },

  build: {
    sourcemap: true,
  },
});
