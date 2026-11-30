import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
let db: Row[], mails: string[], stripeCalls: { path: string; body: string }[];

function fakeFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const url = new URL(String(input));
  const json = (b: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } }));
  if (url.hostname === "api.stripe.com") {
    stripeCalls.push({ path: url.pathname, body: String(init?.body ?? "") });
    if (url.pathname.endsWith("/coupons")) return json({ id: "cpn_1" });
    if (init?.method === "POST") return json({ id: "cs_test_abc", url: "https://checkout.stripe.com/c/pay/cs_test_abc" });
    return json({ id: "cs_test_abc", payment_status: "paid", client_reference_id: "POPI-S1", payment_intent: { id: "pi_1" }, customer_details: { email: "Client@Mail.fr", name: "Léa" }, collected_information: { shipping_details: { name: "Léa Martin", address: { line1: "1 rue X", city: "Paris", postal_code: "75001", country: "FR" } } } });
  }
  if (url.hostname === "api.resend.com") { mails.push(JSON.parse(String(init?.body)).to[0]); return json({ id: "m" }); }
  const rows = db;
  const body = init?.body ? JSON.parse(String(init.body)) : {};
  const filters = [...url.searchParams].filter(([k]) => !["select", "order", "limit", "on_conflict"].includes(k));
  const match = (r: Row) => filters.every(([k, v]) => (v.startsWith("neq.") ? String(r[k]) !== v.slice(4) : String(r[k]) === v.replace(/^eq\./, "")));
  if (init?.method === "POST") { const key = url.searchParams.get("on_conflict"); if (key && rows.some((r) => r[key] === body[key])) return json([]); const row = { id: crypto.randomUUID(), status: "created", fulfilment: "a_preparer", ...body }; rows.push(row); return json([row], 201); }
  if (init?.method === "PATCH") { const hit = rows.filter(match); hit.forEach((r) => Object.assign(r, body)); return json(hit); }
  return json(rows.filter(match));
}

beforeEach(() => {
  db = []; mails = []; stripeCalls = [];
  Object.assign(process.env, { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "svc", RESEND_API_KEY: "re_x", ORDER_NOTIFY_EMAIL: "boutique@popikids.test", STRIPE_SECRET_KEY: "sk_test_abc", STRIPE_WEBHOOK_SECRET: "whsec_test" });
  vi.stubGlobal("fetch", vi.fn(fakeFetch));
});

const sign = (raw: string, secret = "whsec_test", t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex")}`;
const hook = (raw: string, sig: string | null) => new Request("https://popikids.test/api/stripe/webhook", { method: "POST", headers: sig ? { "stripe-signature": sig } : {}, body: raw });

describe("Stripe", () => {
  it("signature : valide, falsifiée, expirée, absente", async () => {
    const { verifyWebhook } = await import("@/lib/stripe");
    const raw = '{"a":1}';
    expect(verifyWebhook(raw, sign(raw))).toBe(true);
    expect(verifyWebhook(raw + " ", sign(raw))).toBe(false);
    expect(verifyWebhook(raw, sign(raw, "autre"))).toBe(false);
    expect(verifyWebhook(raw, sign(raw, "whsec_test", Math.floor(Date.now() / 1000) - 3600))).toBe(false);
    expect(verifyWebhook(raw, null)).toBe(false);
  });

  it("création de session : prix serveur, coupon, commande enregistrée", async () => {
    const { POST } = await import("@/app/api/stripe/checkout/route");
    const r = await POST(new Request("https://popikids.test/api/stripe/checkout", { method: "POST", body: JSON.stringify({ lines: [{ slug: "urban", qty: 1, unit: 1 }] }) }));
    const j = await r.json(); expect(j, JSON.stringify(j)).toMatchObject({ url: expect.stringContaining("checkout.stripe.com") });
    const session = stripeCalls.find((c) => c.path.endsWith("/checkout/sessions"))?.body ?? "";
    expect(session).toContain("line_items%5B0%5D%5Bprice_data%5D%5Bcurrency%5D=eur");
    expect(session).toContain("client_reference_id=POPI-");
    expect(db[0]).toMatchObject({ status: "created", payment_provider: "stripe", stripe_session_id: "cs_test_abc" });
  });

  it("webhook : refuse sans signature, encaisse une seule fois, 2 e-mails", async () => {
    const { POST } = await import("@/app/api/stripe/webhook/route");
    const { saveStripeOrder } = await import("@/lib/orders");
    const { priceOrder } = await import("@/lib/order");
    await saveStripeOrder("POPI-S1", "cs_test_abc", await priceOrder([{ slug: "urban", qty: 1 }]));
    const raw = JSON.stringify({ type: "checkout.session.completed", data: { object: { id: "cs_test_abc", payment_status: "paid", client_reference_id: "POPI-S1", payment_intent: "pi_1", customer_details: { email: "Client@Mail.fr", name: "Léa" }, shipping_details: { name: "Léa Martin", address: { line1: "1 rue X", city: "Paris", postal_code: "75001", country: "FR" } } } } });
    expect((await POST(hook(raw, null))).status).toBe(400);
    expect(db[0]?.status).toBe("created");
    expect((await POST(hook(raw, sign(raw)))).status).toBe(200);
    expect(db[0]).toMatchObject({ status: "paid", customer_email: "client@mail.fr", stripe_payment_intent: "pi_1", customer_name: "Léa Martin" });
    expect([...mails].sort()).toEqual(["boutique@popikids.test", "client@mail.fr"]);
    await POST(hook(raw, sign(raw))); // rejeu Stripe
    expect(mails).toHaveLength(2);
  });

  it("clé collée avec retours à la ligne : nettoyée, jamais renvoyée au navigateur", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_ab\ncd ef";
    let auth = "";
    vi.stubGlobal("fetch", vi.fn((i: string | URL | Request, init?: RequestInit) => { if (String(i).includes("stripe.com")) auth = String((init?.headers as Record<string, string>).Authorization); return fakeFetch(i, init); }));
    const { createCheckoutSession } = await import("@/lib/stripe");
    const { priceOrder } = await import("@/lib/order");
    await createCheckoutSession(await priceOrder([{ slug: "urban", qty: 1 }]), "POPI-K");
    expect(auth).toBe("Bearer sk_test_abcdef");
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error('invalid header "Bearer sk_test_SECRET"'))));
    await expect(createCheckoutSession(await priceOrder([{ slug: "urban", qty: 1 }]), "POPI-K2")).rejects.toThrow(/^Stripe : connexion impossible\.$/);
  });

  it("session non payée : rien n'est encaissé", async () => {
    const { toCaptured } = await import("@/lib/stripe");
    expect(toCaptured({ id: "cs_test_x", payment_status: "unpaid" })).toBeNull();
  });
});
