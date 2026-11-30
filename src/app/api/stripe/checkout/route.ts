import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/db";
import { priceOrder } from "@/lib/order";
import { saveStripeOrder } from "@/lib/orders";
import { createCheckoutSession, stripeConfigured } from "@/lib/stripe";

export async function POST(req: Request) {
  if (!stripeConfigured()) return NextResponse.json({ error: "Paiement par carte non configuré." }, { status: 503 });
  try {
    const body = await req.json();
    const priced = await priceOrder(body?.lines); // prix recalculés côté serveur : le navigateur n'envoie que articles et choix
    const ref = `POPI-${Date.now().toString(36).toUpperCase()}`;
    const { id, url } = await createCheckoutSession(priced, ref);
    if (dbConfigured()) await saveStripeOrder(ref, id, priced).catch((e) => console.error("[orders] enregistrement", e instanceof Error ? e.message : e));
    return NextResponse.json({ url });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erreur de paiement." }, { status: 400 });
  }
}
