import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

const backendTarget = "http://127.0.0.1:8000";

const proxyConfig = {
  target: backendTarget,
};

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    proxy: {
      "/sanctum": proxyConfig,
      "/login": proxyConfig,
      "/logout": proxyConfig,
      "/register": proxyConfig,
      "/graphql": proxyConfig,
    },
  },
});
