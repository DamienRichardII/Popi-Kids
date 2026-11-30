import { NextResponse } from "next/server";
import { priceOrder } from "@/lib/order";
import { dbConfigured } from "@/lib/db";
import { saveOrder } from "@/lib/orders";
import { createOrder, paypalConfigured } from "@/lib/paypal";

export async function POST(req: Request) {
  if (!paypalConfigured()) return NextResponse.json({ error: "Paiement PayPal non configuré." }, { status: 503 });
  try {
    const body = await req.json();
    const priced = await priceOrder(body?.lines);
    const ref = `POPI-${Date.now().toString(36).toUpperCase()}`;
    const { id } = await createOrder(priced, ref);
    // Enregistrement de la commande (en attente de paiement). Un échec ici ne doit pas bloquer le paiement : la capture recrée la ligne au besoin.
    if (dbConfigured()) await saveOrder(ref, id, priced).catch((e) => console.error("[orders] enregistrement", e instanceof Error ? e.message : e));
    return NextResponse.json({ id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erreur de paiement." }, { status: 400 });
  }
}
