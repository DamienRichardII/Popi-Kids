import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/db";
import { adminEnabled } from "@/lib/adminAuth";
import { mailConfigured, orderConfirmationMail, orderNotificationMail, sendMail } from "@/lib/mail";
import { finalizeOrder } from "@/lib/orders";
import { captureOrder, paypalConfigured } from "@/lib/paypal";
import { SITE } from "@/lib/site";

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
  if (cap.status === "COMPLETED" && dbConfigured()) {
    try {
      const { order, firstTime } = await finalizeOrder(cap);
      if (order && firstTime && mailConfigured()) {
        const jobs = [];
        if (order.customer_email) jobs.push(sendMail(orderConfirmationMail(order)));
        jobs.push(sendMail(orderNotificationMail(order, adminEnabled() ? `${SITE.url}/admin/commandes/${order.id}` : SITE.url)));
        for (const r of await Promise.allSettled(jobs)) if (r.status === "rejected") console.error("[mail] commande", order.ref, r.reason instanceof Error ? r.reason.message : r.reason);
      }
    } catch (e) { console.error("[orders] finalisation", cap.id, e instanceof Error ? e.message : e); }
  }
  return NextResponse.json({ status: cap.status, id: cap.id, reference: cap.reference });
}
