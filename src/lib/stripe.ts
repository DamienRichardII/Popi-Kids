import { createHmac, timingSafeEqual } from "node:crypto";
import type { PricedOrder } from "./order";
import type { Captured } from "./paypal";
import { SITE } from "./site";

/** Serveur uniquement. Stripe Checkout (page de paiement hébergée par Stripe) via l'API REST : aucune dépendance, clés lues dans les variables d'environnement. */
// Retire tout espace ou retour à la ligne collé par erreur dans la variable Vercel.
const key = () => (process.env.STRIPE_SECRET_KEY ?? "").replace(/\s+/g, "");
// Une clé valide ne contient que lettres, chiffres et « _ » : une clé masquée copiée par erreur (« ••• » ou « *** ») est refusée avec un message clair.
export const stripeConfigured = () => /^(sk|rk)_(test|live)_[A-Za-z0-9]+$/.test(key());
export const stripeEnv = () => (key().includes("_live_") ? "live" : "test");
const countries = () => (process.env.STRIPE_SHIPPING_COUNTRIES ?? "FR").split(",").map((c) => c.trim().toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c));

type Form = [string, string][];

async function call<T>(method: "GET" | "POST", path: string, form?: Form, idem?: string): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`https://api.stripe.com/v1/${path}`, {
      method, cache: "no-store",
      headers: { Authorization: `Bearer ${key()}`, ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}), ...(idem ? { "Idempotency-Key": idem } : {}) },
      body: form ? new URLSearchParams(form).toString() : undefined,
    });
  } catch {
    // Jamais de message d'erreur brut : il pourrait contenir la clé.
    console.error("[stripe] connexion impossible", { path });
    throw new Error("Stripe : connexion impossible.");
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error("[stripe] refusé", { path, http: r.status, keyLen: key().length, keyBadChars: key().replace(/[A-Za-z0-9_]/g, "").length, type: d?.error?.type, code: d?.error?.code, message: d?.error?.message });
    throw new Error("Stripe : opération refusée.");
  }
  return d as T;
}

/** Paramètres de la session de paiement : lignes, remise (coupon à usage unique), livraison, collecte de l'adresse. */
export function buildSession(o: PricedOrder, ref: string, couponId?: string): Form {
  const f: Form = [
    ["mode", "payment"], ["locale", "fr"], ["client_reference_id", ref], ["metadata[ref]", ref], ["payment_intent_data[metadata][ref]", ref],
    ["payment_intent_data[description]", `Commande POPI KIDS ${ref}`],
    ["success_url", `${SITE.url}/checkout/merci?session_id={CHECKOUT_SESSION_ID}`], ["cancel_url", `${SITE.url}/checkout`],
    ["billing_address_collection", "auto"], ["phone_number_collection[enabled]", "false"],
  ];
  countries().forEach((c, i) => f.push([`shipping_address_collection[allowed_countries][${i}]`, c]));
  o.items.forEach((it, i) => {
    f.push([`line_items[${i}][quantity]`, String(it.qty)], [`line_items[${i}][price_data][currency]`, "eur"], [`line_items[${i}][price_data][unit_amount]`, String(it.unit)], [`line_items[${i}][price_data][product_data][name]`, it.name]);
    if (it.description) f.push([`line_items[${i}][price_data][product_data][description]`, it.description]);
  });
  f.push(["shipping_options[0][shipping_rate_data][type]", "fixed_amount"], ["shipping_options[0][shipping_rate_data][fixed_amount][amount]", String(o.shipping)], ["shipping_options[0][shipping_rate_data][fixed_amount][currency]", "eur"],
    ["shipping_options[0][shipping_rate_data][display_name]", o.shipping === 0 ? "Livraison offerte" : "Livraison"]);
  if (couponId) f.push(["discounts[0][coupon]", couponId]);
  return f;
}

export async function createCheckoutSession(o: PricedOrder, ref: string): Promise<{ id: string; url: string }> {
  let couponId: string | undefined;
  if (o.discount > 0) {
    couponId = (await call<{ id: string }>("POST", "coupons", [["amount_off", String(o.discount)], ["currency", "eur"], ["duration", "once"], ["max_redemptions", "1"], ["name", "Offre POPI KIDS"], ["metadata[ref]", ref]], `coupon-${ref}`)).id;
  }
  const s = await call<{ id: string; url: string | null }>("POST", "checkout/sessions", buildSession(o, ref, couponId), `session-${ref}`);
  if (!s.url) throw new Error("Stripe : page de paiement indisponible.");
  return { id: s.id, url: s.url };
}

type Sess = {
  id: string; payment_status?: string; status?: string; client_reference_id?: string | null; payment_intent?: string | { id: string } | null;
  customer_details?: { email?: string | null; name?: string | null; address?: Addr | null } | null;
  shipping_details?: { name?: string | null; address?: Addr | null } | null;
  collected_information?: { shipping_details?: { name?: string | null; address?: Addr | null } | null } | null;
};
type Addr = { line1?: string | null; line2?: string | null; city?: string | null; state?: string | null; postal_code?: string | null; country?: string | null };

/** Convertit une session Stripe en « paiement encaissé » (même forme que PayPal). Renvoie null tant que le paiement n'est pas reçu. */
export function toCaptured(s: Sess): Captured | null {
  if (s.payment_status !== "paid") return null;
  const ship = s.collected_information?.shipping_details ?? s.shipping_details ?? null;
  const a = ship?.address ?? s.customer_details?.address ?? null;
  const pi = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id;
  return {
    status: "COMPLETED", id: s.id, reference: s.client_reference_id ?? undefined, captureId: pi, provider: "stripe",
    email: s.customer_details?.email ?? undefined, name: ship?.name ?? s.customer_details?.name ?? undefined,
    address: a ? { name: ship?.name ?? s.customer_details?.name ?? undefined, line1: a.line1 ?? undefined, line2: a.line2 ?? undefined, city: a.city ?? undefined, region: a.state ?? undefined, postal_code: a.postal_code ?? undefined, country: a.country ?? undefined } : undefined,
  };
}

export async function retrieveSession(id: string): Promise<Sess> {
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) throw new Error("Session invalide.");
  return call<Sess>("GET", `checkout/sessions/${id}?expand[]=payment_intent`);
}

/** Vérifie la signature Stripe (en-tête « Stripe-Signature », secret « whsec_… »). Tolérance 5 minutes contre le rejeu. */
export function verifyWebhook(raw: string, header: string | null, secret = (process.env.STRIPE_WEBHOOK_SECRET ?? "").trim(), now = Date.now()): boolean {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.split("=") as [string, string]);
  const t = parts.find(([k]) => k === "t")?.[1];
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || !sigs.length || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${raw}`).digest();
  return sigs.some((s) => { const b = Buffer.from(s, "hex"); return b.length === expected.length && timingSafeEqual(b, expected); });
}
