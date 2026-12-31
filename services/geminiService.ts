import type { InvoiceData } from "../types";
let accessToken: string | null = null;

export async function analyzeInvoiceImage(base64Data: string): Promise<InvoiceData> {
  const call = () => fetch("/api/analyze-invoice", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(accessToken ? {Authorization: "Basic " + btoa("app:" + accessToken)} : {}) },
    credentials: "same-origin",
    body: JSON.stringify({base64Data})
  });
  let response = await call();
  if (response.status === 401) {
    accessToken = null;
    const entered = window.prompt("請輸入此 App 的專用存取密碼（不是 Gemini API 金鑰）");
    if (!entered || !/^[!-~]{32,}$/.test(entered)) throw new Error("需要有效的 App 存取密碼。");
    accessToken = entered;
    response = await call();
    if (response.status === 401) accessToken = null;
  }
  if (response.status === 413) throw new Error("檔案過大，請縮小後重試。");
  if (response.status === 503) throw new Error("後端尚未完成安全設定。");
  if (!response.ok) throw new Error("AI request failed (" + response.status + ").");
  return response.json();
}
