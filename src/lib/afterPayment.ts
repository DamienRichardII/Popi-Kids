import { adminEnabled } from "./adminAuth";
import { dbConfigured } from "./db";
import { mailConfigured, orderConfirmationMail, orderNotificationMail, sendMail } from "./mail";
import { finalizeOrder } from "./orders";
import type { Captured } from "./paypal";
import { SITE } from "./site";

/** Paiement encaissé (PayPal ou Stripe) : marque la commande payée puis envoie les e-mails, une seule fois. Les erreurs de base sont renvoyées (pour que Stripe réessaie) ; les erreurs d'e-mail ne le sont jamais. */
export async function recordPayment(cap: Captured): Promise<void> {
  if (cap.status !== "COMPLETED" || !dbConfigured()) return;
  const { order, firstTime } = await finalizeOrder(cap);
  if (!order || !firstTime || !mailConfigured()) return;
  const jobs = [];
  if (order.customer_email) jobs.push(sendMail(orderConfirmationMail(order)));
  jobs.push(sendMail(orderNotificationMail(order, adminEnabled() ? `${SITE.url}/admin/commandes/${order.id}` : SITE.url)));
  for (const r of await Promise.allSettled(jobs)) if (r.status === "rejected") console.error("[mail] commande", order.ref, r.reason instanceof Error ? r.reason.message : r.reason);
}
