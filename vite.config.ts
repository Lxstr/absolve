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
      "/api/audiobookshelf": {
        target: "http://audiobooks.highgarden.lat",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/audiobookshelf/, "/audiobookshelf"),
      },
    },
  },

  build: {
    sourcemap: true,
  },
});
