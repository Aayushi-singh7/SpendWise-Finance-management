import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwind()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          validation: ["zod", "@hookform/resolvers/zod", "react-hook-form"],
        },
      },
    },
  },
  server: { proxy: { "/api": "http://localhost:4000" } },
});
