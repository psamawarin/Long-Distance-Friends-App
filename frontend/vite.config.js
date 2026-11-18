import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Forward API calls to Flask so session cookies stay same-origin (no CORS).
    proxy: {
      "/api": "http://localhost:5001",
    },
  },
});
