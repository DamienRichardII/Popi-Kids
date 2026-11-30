import { NextResponse } from "next/server";
import { recordPayment } from "@/lib/afterPayment";
import { toCaptured, verifyWebhook } from "@/lib/stripe";

/** Stripe > Développeurs > Webhooks : https://popikids.com/api/stripe/webhook — événements checkout.session.completed et checkout.session.async_payment_succeeded. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhook(raw, req.headers.get("stripe-signature"))) return NextResponse.json({ error: "Signature invalide." }, { status: 400 });
  let event: { type?: string; data?: { object?: Parameters<typeof toCaptured>[0] } };
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: "Corps invalide." }, { status: 400 }); }
  if ((event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") && event.data?.object) {
    const cap = toCaptured(event.data.object);
    if (cap) {
      try { await recordPayment(cap); }
      catch (e) { console.error("[stripe] finalisation", cap.id, e instanceof Error ? e.message : e); return NextResponse.json({ error: "Erreur temporaire." }, { status: 500 }); } // Stripe réessaiera
    }
  }
  return NextResponse.json({ received: true });
}
