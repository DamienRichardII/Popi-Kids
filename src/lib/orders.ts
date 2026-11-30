import { dbInsert, dbSelect, dbUpdate } from "./db";
import type { PricedItem, PricedOrder } from "./order";
import type { Captured } from "./paypal";

export type Address = NonNullable<Captured["address"]>;
export type OrderRow = {
  id: string; ref: string; paypal_order_id: string | null; paypal_capture_id: string | null; payment_provider?: "paypal" | "stripe"; stripe_session_id?: string | null; stripe_payment_intent?: string | null;
  status: "created" | "paid"; fulfilment: "a_preparer" | "en_preparation" | "expediee" | "livree";
  items: PricedItem[]; item_total: number; discount: number; shipping: number; personalisation: number; total: number;
  has_custom: boolean; customer_email: string | null; customer_name: string | null; shipping_address: Address | null;
  tracking: string | null; note: string | null; created_at: string; paid_at: string | null;
};

export const FULFILMENT = { a_preparer: "À préparer", en_preparation: "En préparation", expediee: "Expédiée", livree: "Livrée" } as const;

/** Enregistre la commande dès sa création côté PayPal (statut "created" = en attente de paiement). */
export async function saveOrder(ref: string, paypalOrderId: string, o: PricedOrder) {
  await dbInsert("orders", {
    ref, paypal_order_id: paypalOrderId, status: "created", items: o.items, item_total: o.itemTotal, discount: o.discount,
    shipping: o.shipping, personalisation: o.personalisation, total: o.total, has_custom: o.items.some((i) => i.custom),
  });
}

/** Stripe : enregistre la commande dès la création de la session de paiement. */
export async function saveStripeOrder(ref: string, sessionId: string, o: PricedOrder) {
  await dbInsert("orders", {
    ref, payment_provider: "stripe", stripe_session_id: sessionId, status: "created", items: o.items, item_total: o.itemTotal, discount: o.discount,
    shipping: o.shipping, personalisation: o.personalisation, total: o.total, has_custom: o.items.some((i) => i.custom),
  });
}

/** Marque la commande payée. `firstTime` = true une seule fois (pour n'envoyer les e-mails qu'une fois). */
export async function finalizeOrder(c: Captured): Promise<{ order: OrderRow | null; firstTime: boolean }> {
  const stripe = c.provider === "stripe";
  const col = stripe ? "stripe_session_id" : "paypal_order_id";
  const q = `${col}=eq.${encodeURIComponent(c.id)}`;
  const existing = await dbSelect<OrderRow>("orders", `select=*&${q}&limit=1`);
  if (!existing[0]) {
    // Filet de sécurité : commande payée mais jamais enregistrée à la création.
    await dbInsert("orders", { ref: c.reference ?? `POPI-${c.id}`, [col]: c.id, ...(stripe ? { payment_provider: "stripe" } : {}), status: "created", items: [] }, { onConflict: col, ignoreDuplicates: true });
  }
  const patch = {
    status: "paid", paid_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    ...(stripe ? { stripe_payment_intent: c.captureId ?? null } : { paypal_capture_id: c.captureId ?? null }),
    customer_email: c.email?.toLowerCase() ?? null, customer_name: c.name ?? null, shipping_address: c.address ?? null,
  };
  const updated = await dbUpdate<OrderRow>("orders", `${q}&status=neq.paid`, patch);
  if (updated[0]) return { order: updated[0], firstTime: true };
  const again = await dbSelect<OrderRow>("orders", `select=*&${q}&limit=1`);
  return { order: again[0] ?? null, firstTime: false };
}

export const getOrder = async (id: string) => (/^[0-9a-f-]{36}$/.test(id) ? (await dbSelect<OrderRow>("orders", `select=*&id=eq.${id}&limit=1`))[0] ?? null : null);

export async function listOrders(opts: { paidOnly?: boolean; fulfilment?: string; custom?: boolean; q?: string; limit?: number } = {}) {
  const f: string[] = ["select=*", "order=created_at.desc", `limit=${opts.limit ?? 200}`];
  if (opts.paidOnly !== false) f.push("status=eq.paid");
  if (opts.fulfilment && opts.fulfilment in FULFILMENT) f.push(`fulfilment=eq.${opts.fulfilment}`);
  if (opts.custom) f.push("has_custom=eq.true");
  const q = (opts.q ?? "").replace(/[^\p{L}\p{N}@.\-_ ]/gu, "").trim();
  if (q) f.push(`or=(ref.ilike.*${q}*,customer_email.ilike.*${q}*,customer_name.ilike.*${q}*)`);
  return dbSelect<OrderRow>("orders", f.join("&"));
}

export const updateOrder = (id: string, patch: Partial<Pick<OrderRow, "fulfilment" | "tracking" | "note">>) =>
  dbUpdate<OrderRow>("orders", `id=eq.${id}`, { ...patch, updated_at: new Date().toISOString() });
