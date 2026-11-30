import { beforeEach, describe, expect, it, vi } from "vitest";

/** Faux Supabase (PostgREST + Storage), faux Resend et faux PayPal en mémoire : vérifie le parcours achat → base → e-mails. */
type Row = Record<string, unknown>;
let db: Record<string, Row[]>, mails: { to: string[]; subject: string }[], files: Record<string, number>;

function fakeFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const url = new URL(String(input));
  const json = (b: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } }));
  const body = init?.body && typeof init.body === "string" && init.body.startsWith("{") || (typeof init?.body === "string" && init.body.startsWith("[")) ? JSON.parse(init.body as string) : undefined;
  if (url.hostname === "api.resend.com") {
    const list = url.pathname.endsWith("/batch") ? (body as Row[]) : [body as Row];
    list.forEach((m) => mails.push({ to: m.to as string[], subject: m.subject as string }));
    return json({ id: "m" });
  }
  if (url.hostname === "api-m.paypal.com" || url.hostname === "api-m.sandbox.paypal.com") {
    if (url.pathname.endsWith("/token")) return json({ access_token: "tok" });
    return json({ id: "ORDER12345678", status: "COMPLETED", payer: { email_address: "Acheteur@Mail.fr", name: { given_name: "Léa", surname: "Martin" } },
      purchase_units: [{ custom_id: "POPI-T1", shipping: { name: { full_name: "Léa Martin" }, address: { address_line_1: "1 rue X", admin_area_2: "Paris", postal_code: "75001", country_code: "FR" } }, payments: { captures: [{ id: "CAP1" }] } }] });
  }
  if (url.pathname.startsWith("/storage/v1/object/sign/")) return json({ signedURL: "/object/sign/x?token=1" });
  if (url.pathname.startsWith("/storage/v1/object/")) { files[url.pathname] = 1; return json({}); }
  const table = url.pathname.replace("/rest/v1/", "");
  const rows = (db[table] ??= []);
  const filters = [...url.searchParams].filter(([k]) => !["select", "order", "limit", "on_conflict", "or"].includes(k));
  const match = (r: Row) => filters.every(([k, v]) => (v.startsWith("neq.") ? String(r[k]) !== v.slice(4) : String(r[k]) === v.replace(/^eq\./, "")));
  if (init?.method === "POST") {
    const key = url.searchParams.get("on_conflict");
    if (key && rows.some((r) => r[key] === body[key])) return json([]);
    const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...(table === "orders" ? { status: "created", fulfilment: "a_preparer" } : {}), ...(table === "subscribers" ? { status: "active" } : {}), ...body };
    rows.push(row); return json([row], 201);
  }
  if (init?.method === "PATCH") { const hit = rows.filter(match); hit.forEach((r) => Object.assign(r, body)); return json(hit); }
  return json(rows.filter(match));
}

beforeEach(() => {
  db = {}; mails = []; files = {};
  Object.assign(process.env, { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "svc", RESEND_API_KEY: "re_x", ORDER_NOTIFY_EMAIL: "boutique@popikids.test", PAYPAL_CLIENT_ID: "id", PAYPAL_CLIENT_SECRET: "sec", PAYPAL_ENV: "live", ADMIN_SESSION_SECRET: "secret-secret-secret-secret-1234" });
  vi.stubGlobal("fetch", vi.fn(fakeFetch));
});

const post = (path: string, body: unknown) => new Request(`https://popikids.test${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const form = (path: string, f: Record<string, string>) => { const fd = new FormData(); for (const [k, v] of Object.entries(f)) fd.append(k, v); return new Request(`https://popikids.test${path}`, { method: "POST", body: fd }); };

describe("achat : commande → paiement → e-mails", () => {
  it("enregistre, encaisse, envoie 2 e-mails une seule fois", async () => {
    const { priceOrder } = await import("@/lib/order");
    const { saveOrder } = await import("@/lib/orders");
    const { POST } = await import("@/app/api/paypal/capture-order/route");
    await saveOrder("POPI-T1", "ORDER12345678", await priceOrder([{ slug: "urban", qty: 1, color: "Blanc", custom: { type: "prenom", text: "Léa", font: "manuscrite", color: "Noir" } }]));
    expect(db.orders?.[0]?.status).toBe("created");
    expect(db.orders?.[0]?.has_custom).toBe(true);

    const r1 = await POST(post("/api/paypal/capture-order", { orderID: "ORDER12345678" }));
    const j1 = await r1.json(); expect(j1, JSON.stringify(j1)).toMatchObject({ status: "COMPLETED" });
    expect(db.orders?.[0]).toMatchObject({ status: "paid", customer_email: "acheteur@mail.fr", customer_name: "Léa Martin", paypal_capture_id: "CAP1" });
    expect(mails.map((m) => m.to[0]).sort()).toEqual(["acheteur@mail.fr", "boutique@popikids.test"]);

    await POST(post("/api/paypal/capture-order", { orderID: "ORDER12345678" })); // double clic / rejeu
    expect(mails).toHaveLength(2);
  });

  it("une panne d'e-mail ou de base ne casse pas la réponse au client", async () => {
    vi.stubGlobal("fetch", vi.fn((i: string | URL | Request, init?: RequestInit) => (String(i).includes("resend") || String(i).includes("supabase") ? Promise.resolve(new Response("boom", { status: 500 })) : fakeFetch(i, init))));
    const { POST } = await import("@/app/api/paypal/capture-order/route");
    const r = await POST(post("/api/paypal/capture-order", { orderID: "ORDER12345678" }));
    expect((await r.json()).status).toBe("COMPLETED");
  });
});

describe("newsletter", () => {
  it("inscription, bienvenue, doublon, désinscription", async () => {
    const { POST } = await import("@/app/api/newsletter/route");
    const { POST: UNSUB } = await import("@/app/api/newsletter/unsubscribe/route");
    const { unsubUrl } = await import("@/lib/newsletter");
    const loc = (r: Response) => r.headers.get("location") ?? "";
    expect(loc(await POST(form("/api/newsletter", { email: "A@B.fr" })))).toContain("statut=ok");
    expect(db.subscribers?.[0]).toMatchObject({ email: "a@b.fr", status: "active" });
    expect(mails).toHaveLength(1);
    expect(loc(await POST(form("/api/newsletter", { email: "a@b.fr" })))).toContain("statut=deja");
    expect(mails).toHaveLength(1);
    expect(loc(await POST(form("/api/newsletter", { email: "pas-un-mail" })))).toContain("statut=invalide");
    expect(loc(await POST(form("/api/newsletter", { email: "bot@x.fr", website: "spam" })))).toContain("statut=ok");
    expect(db.subscribers).toHaveLength(1);

    const u = new URL(unsubUrl("a@b.fr"));
    expect(loc(await UNSUB(form("/api/newsletter/unsubscribe", { e: "a@b.fr", t: "faux" })))).toContain("lien-invalide");
    expect(loc(await UNSUB(form("/api/newsletter/unsubscribe", { e: "a@b.fr", t: u.searchParams.get("t") ?? "" })))).toContain("desinscrit");
    expect(db.subscribers?.[0]?.status).toBe("unsubscribed");
  });

  it("campagne : uniquement les abonnés actifs", async () => {
    db.subscribers = [{ id: "1", email: "a@x.fr", status: "active" }, { id: "2", email: "b@x.fr", status: "unsubscribed" }, { id: "3", email: "c@x.fr", status: "active" }];
    const { sendCampaign } = await import("@/lib/newsletter");
    expect(await sendCampaign("Hello", "Corps")).toBe(2);
    expect(mails.map((m) => m.to[0])).toEqual(["a@x.fr", "c@x.fr"]);
    expect(db.campaigns?.[0]).toMatchObject({ subject: "Hello", sent_count: 2 });
  });
});

describe("téléversement PNG", () => {
  const png = () => { const b = new Uint8Array(40); b.set([137, 80, 78, 71, 13, 10, 26, 10]); b[25] = 6; return b; };
  it("accepte un PNG, refuse le reste", async () => {
    const { POST } = await import("@/app/api/upload/route");
    const up = (f: File) => { const fd = new FormData(); fd.append("file", f); return POST(new Request("https://popikids.test/api/upload", { method: "POST", body: fd })); };
    const ok = await up(new File([png()], "a.png", { type: "image/png" }));
    expect(ok.status).toBe(200); expect((await ok.json()).key).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect(Object.keys(files)).toHaveLength(1);
    expect((await up(new File(["pas un png"], "a.png"))).status).toBe(400);
  });
});
