import { createHash, timingSafeEqual } from "node:crypto";
const digest = value => createHash("sha256").update(value).digest();
const headers = {"Cache-Control":"no-store", "X-Content-Type-Options":"nosniff", "Referrer-Policy":"no-referrer"};
const reply = (status, data, extra={}) => Response.json(data, {status, headers:{...headers,...extra}});
function httpsOrigin(value) {
  try { const u = new URL(value); return u.protocol === "https:" && u.origin === value ? value : null; }
  catch { return null; }
}
// A serverless instance has only a local budget; configure provider-wide quotas before production.
export function createHostedHandler({env, invoke, validate, byteLimit}) {
  let started = Date.now(), calls = 0, active = 0;
  return async function handle(request) {
    const origin = httpsOrigin(env.APP_ORIGIN);
    if (!origin || !env.GEMINI_API_KEY || !/^[!-~]{32,}$/.test(env.APP_ACCESS_TOKEN || "")) {
      return reply(503, {error:"Server configuration required."});
    }
    if (new URL(request.url).origin !== origin || request.headers.get("Sec-Fetch-Site") === "cross-site" ||
        (request.headers.has("Origin") && request.headers.get("Origin") !== origin)) {
      return reply(403, {error:"Cross-origin request denied."});
    }
    const auth = request.headers.get("Authorization") || "";
    const match = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(auth);
    if (!match || !timingSafeEqual(digest(Buffer.from(match[1],"base64")), digest("app:" + env.APP_ACCESS_TOKEN))) {
      return reply(401, {error:"App access token required."});
    }
    if (request.method === "GET") return reply(200,{status:"ready"});
    if (request.method !== "POST") return reply(405,{error:"Method not allowed."},{Allow:"GET, POST"});
    if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") return reply(415,{error:"JSON required."});
    if (Number(request.headers.get("Content-Length")) > byteLimit) return reply(413,{error:"Request too large."});
    let parsed;
    try {
      const reader = request.body?.getReader();
      if (!reader) return reply(400,{error:"Invalid request."});
      let chunks = [], size = 0;
      while (true) {
        const {done,value} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > byteLimit) { await reader.cancel(); return reply(413,{error:"Request too large."}); }
        chunks.push(Buffer.from(value));
      }
      parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch { return reply(400,{error:"Invalid request."}); }
    if (!validate(parsed)) return reply(400,{error:"Invalid request."});
    if (Date.now()-started >= 60000) { started=Date.now(); calls=0; }
    if (calls>=12 || active>=2) return reply(429,{error:"Too many requests. Try again shortly."});
    calls++; active++;
    try { return reply(200, await invoke(env.GEMINI_API_KEY, parsed)); }
    catch { return reply(502,{error:"AI request failed. Check server settings and try again."}); }
    finally { active--; }
  };
}
