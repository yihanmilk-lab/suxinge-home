import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { fileURLToPath, URL } from "node:url";

export default defineConfig(() => {
  return {
    plugins: [vue()],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    server: {
      host: "127.0.0.1",
      port: 5200,
      strictPort: true,
      proxy: {
        "/api": { target: process.env.SUXINGE_API_TARGET || "http://127.0.0.1:5190", changeOrigin: true }
      }
    },
  };
});
