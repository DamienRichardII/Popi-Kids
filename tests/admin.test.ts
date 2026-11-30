import { describe, expect, it } from "vitest";
import { checkUnsubToken, safeEqual, signSession, unsubToken, verifySession } from "@/lib/adminToken";
import { campaignMail, esc, orderConfirmationMail } from "@/lib/mail";
import { priceOrder } from "@/lib/order";
import type { OrderRow } from "@/lib/orders";

const S = "secret-secret-secret-secret-1234";

describe("session admin signée", () => {
  it("accepte un jeton valide", () => expect(verifySession(signSession("a@b.fr", S), S)).toBe("a@b.fr"));
  it("refuse un jeton falsifié ou un autre secret", () => {
    const t = signSession("a@b.fr", S);
    expect(verifySession(t.slice(0, -2) + "xx", S)).toBeNull();
    expect(verifySession(t, "autre-secret-autre-secret-autre")).toBeNull();
    expect(verifySession(undefined, S)).toBeNull();
    expect(verifySession("n.importe", S)).toBeNull();
  });
  it("expire", () => expect(verifySession(signSession("a@b.fr", S, 60, 0), S, 61_000)).toBeNull());
  it("compare les mots de passe sans fuite de longueur", () => { expect(safeEqual("abc", "abc")).toBe(true); expect(safeEqual("abc", "abcd")).toBe(false); });
});

describe("désinscription", () => {
  it("jeton lié à l'adresse", () => {
    const t = unsubToken("Jean@Mail.fr", S);
    expect(checkUnsubToken("jean@mail.fr", t, S)).toBe(true);
    expect(checkUnsubToken("autre@mail.fr", t, S)).toBe(false);
    expect(checkUnsubToken("jean@mail.fr", "", S)).toBe(false);
  });
});

const order = (over: Partial<OrderRow> = {}): OrderRow => ({
  id: "1", ref: "POPI-X", paypal_order_id: "P", paypal_capture_id: "C", status: "paid", fulfilment: "a_preparer",
  items: [{ name: "Urban", description: "", unit: 1950, qty: 1, sku: "urban", color: "Blanc", custom: { type: "prenom", text: "<b>Léa</b>", font: "Manuscrite", color: "Noir" } }, { name: "Personnalisation", description: "", unit: 500, qty: 1, sku: "personnalisation" }],
  item_total: 2450, discount: 0, shipping: 0, personalisation: 500, total: 2450, has_custom: true,
  customer_email: "c@d.fr", customer_name: "Léa Martin", shipping_address: { name: "Léa Martin", line1: "1 rue X", city: "Paris", postal_code: "75001", country: "FR" },
  tracking: null, note: null, created_at: "2026-11-01T10:00:00Z", paid_at: "2026-11-01T10:01:00Z", ...over,
});

describe("e-mails", () => {
  it("échappe le HTML saisi par le client", () => {
    const m = orderConfirmationMail(order());
    expect(m.html).not.toContain("<b>Léa</b>");
    expect(m.html).toContain("&lt;b&gt;Léa&lt;/b&gt;");
    expect(m.html).toContain("POPI-X");
    expect(m.to).toBe("c@d.fr");
  });
  it("campagne : lien de désinscription + échappement", () => {
    const m = campaignMail("a@b.fr", "Soldes", "Hello <script>x</script>\n\nSuite", "https://x.fr/u?e=1&t=2");
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("Se désinscrire");
    expect(m.headers?.["List-Unsubscribe"]).toContain("https://x.fr/u");
  });
  it("esc", () => expect(esc(`<a href="x">&'`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&#39;"));
});

describe("commande : personnalisation conservée", () => {
  it("garde le fichier PNG seulement s'il a une clé valide", async () => {
    const good = "123e4567-e89b-12d3-a456-426614174000.png";
    const o = await priceOrder([{ slug: "urban", qty: 1, custom: { type: "logo", text: "logo.png", file: good } }, { slug: "clasica", qty: 1, custom: { type: "logo", text: "x.png", file: "../../etc/passwd" } }]);
    expect(o.items[0]?.custom?.file).toBe(good);
    expect(o.items[1]?.custom?.file).toBeUndefined();
    expect(o.personalisation).toBe(1000);
  });
});
