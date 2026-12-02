import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: {
    port: 5175,
    open: false,
  },
  build: {
    target: "es2020",
    sourcemap: false,
  },
});
