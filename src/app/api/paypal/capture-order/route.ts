import { NextResponse } from "next/server";
import { recordPayment } from "@/lib/afterPayment";
import { captureOrder, paypalConfigured } from "@/lib/paypal";

export async function POST(req: Request) {
  if (!paypalConfigured()) return NextResponse.json({ error: "Paiement PayPal non configuré." }, { status: 503 });
  let cap;
  try {
    const body = await req.json();
    cap = await captureOrder(String(body?.orderID ?? ""));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erreur de paiement." }, { status: 400 });
  }
  // Paiement encaissé : tout ce qui suit ne doit JAMAIS faire échouer la réponse au client.
  try { await recordPayment(cap); } catch (e) { console.error("[orders] finalisation", cap.id, e instanceof Error ? e.message : e); }
  return NextResponse.json({ status: cap.status, id: cap.id, reference: cap.reference });
}
