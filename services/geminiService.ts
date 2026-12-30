import type { InvoiceData } from "../types";

export async function analyzeInvoiceImage(base64Data: string): Promise<InvoiceData> {
  const response = await fetch("/api/analyze-invoice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({base64Data})
  });
  if (!response.ok) throw new Error("AI request failed (" + response.status + ").");
  return response.json();
}
