import express from "express";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { createApp } from "./app.mjs";
import { invokeGemini } from "./gemini.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dev = process.argv.includes("--dev");
const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error("Missing GEMINI_API_KEY in server environment.");
const host = dev ? "127.0.0.1" : process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3000);
if (!dev && !process.env.APP_ORIGIN) throw new Error("Set APP_ORIGIN to the exact browser origin (HTTPS for remote access).");
if (!dev && host !== "127.0.0.1" && !process.env.APP_ORIGIN.startsWith("https://")) throw new Error("Remote access requires HTTPS origin behind a trusted TLS reverse proxy.");
const app = createApp({ dev, token: process.env.APP_ACCESS_TOKEN, origin: dev ? undefined : process.env.APP_ORIGIN, invoke: body => invokeGemini(key, body) });
const httpServer = createServer(app);
if (dev) {
  const { createServer: createViteServer } = await import("vite");
  const vite = await createViteServer({ root, server:{ middlewareMode:true, hmr:{ server:httpServer } }, appType:"spa" });
  app.use(vite.middlewares);
} else {
  app.use(express.static(resolve(root, "dist"), { dotfiles: "deny", index: "index.html" }));
}
app.use((_req, res) => res.sendStatus(404));
httpServer.requestTimeout = 120_000;
httpServer.listen(port, host, () => console.log("App server listening on " + host + ":" + port));
