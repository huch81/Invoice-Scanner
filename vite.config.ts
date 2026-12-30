import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// No environment-variable injection; secrets are read only by server/index.mjs.
export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 3000, fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/server/**"] } },
  resolve: { alias: { "@": path.resolve(__dirname, ".") } }
});
