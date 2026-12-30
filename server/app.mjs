const ENDPOINT = "/api/analyze-invoice";
const BODY_LIMIT = "14mb";
const VALIDATE = body => Boolean(body && Object.keys(body).length === 1 && typeof body.base64Data === "string" && /^data:(?:application\/pdf|image\/(?:jpeg|png|webp|heic|heif));base64,[A-Za-z0-9+/]+={0,2}$/.test(body.base64Data) && body.base64Data.split(",")[1].length <= Math.ceil((10 * 1024 * 1024) / 3) * 4);
import express from "express";
import { timingSafeEqual, createHash } from "node:crypto";

const digest = value => createHash("sha256").update(value).digest();
function authenticated(req, token) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Basic ")) return false;
  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  return timingSafeEqual(digest(decoded), digest("app:" + token));
}

export function createApp({ dev = false, token, origin, invoke }) {
  if (!dev && (!token || token.length < 32)) throw new Error("APP_ACCESS_TOKEN must be at least 32 characters.");
  const app = express();
  app.disable("x-powered-by");
  if (!dev) app.set("env", "production");
  app.use((req, res, next) => {
    res.set({"Cache-Control":"no-store", "X-Content-Type-Options":"nosniff", "Referrer-Policy":"no-referrer"});
    if (dev && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || "")) {
      return res.status(403).json({error:"Local development only."});
    }
    if (!dev && !authenticated(req, token)) {
      res.set("WWW-Authenticate", 'Basic realm="Private AI app", charset="UTF-8"');
      return res.status(401).send("Authentication required.");
    }
    next();
  });

  let windowStart = Date.now();
  let calls = 0;
  let inFlight = 0;
  app.post(ENDPOINT, (req, res, next) => {
    // Same-origin JSON only. No cross-origin sharing or general-purpose Gemini proxy.
    const source = req.get("Origin");
    const expected = origin || (dev ? "http://" + req.get("Host") : null);
    if (req.get("Sec-Fetch-Site") === "cross-site" || (source && source !== expected)) {
      return res.status(403).json({error:"Cross-origin request denied."});
    }
    if (!req.is("application/json")) return res.status(415).json({error:"JSON required."});
    next();
  }, express.json({ limit: BODY_LIMIT }), async (req, res) => {
    if (!VALIDATE(req.body)) return res.status(400).json({error:"Invalid request."});
    if (Date.now() - windowStart >= 60_000) { windowStart = Date.now(); calls = 0; }
    if (calls >= 12 || inFlight >= 2) return res.status(429).json({error:"Too many requests. Try again shortly."});
    calls++; inFlight++;
    try {
      res.json(await invoke(req.body));
    } catch {
      // Never send provider errors, request data or credentials to browser or logs.
      res.status(502).json({error:"AI request failed. Check server settings and try again."});
    } finally { inFlight--; }
  });
  app.use("/api", (_req, res) => res.status(404).json({error:"Unknown API route."}));
  app.use((err, _req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status === 413 ? 413 : 400;
    res.status(status).json({error:status === 413 ? "Request too large." : "Invalid request."});
  });
  return app;
}
