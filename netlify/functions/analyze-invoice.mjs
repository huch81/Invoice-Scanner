import { createHostedHandler } from "../../server/hosted.mjs";
import { invokeGemini } from "../../server/gemini.mjs";
import { VALIDATE } from "../../server/validation.mjs";
export const config = {path:"/api/analyze-invoice"};
export default createHostedHandler({env:process.env,invoke:invokeGemini,validate:VALIDATE,byteLimit:4*1024*1024});
