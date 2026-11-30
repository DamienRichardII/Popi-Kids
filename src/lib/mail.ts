import { SITE } from "./site";
import { eur } from "./commerce";
import { FULFILMENT, type OrderRow } from "./orders";

/** E-mails transactionnels et newsletter via Resend (serveur uniquement). Clé lue dans RESEND_API_KEY. */
export const mailConfigured = () => Boolean((process.env.RESEND_API_KEY ?? "").trim());
const FROM = () => (process.env.MAIL_FROM ?? "").trim() || "POPI KIDS <onboarding@resend.dev>";
export const shopInbox = () => (process.env.ORDER_NOTIFY_EMAIL ?? "").trim() || SITE.contactEmail;

export type Mail = { to: string; subject: string; html: string; text: string; headers?: Record<string, string> };

const payload = (m: Mail) => ({ from: FROM(), to: [m.to], subject: m.subject, html: m.html, text: m.text, reply_to: SITE.contactEmail, ...(m.headers ? { headers: m.headers } : {}) });
const auth = () => ({ Authorization: `Bearer ${(process.env.RESEND_API_KEY ?? "").trim()}`, "Content-Type": "application/json" });

export async function sendMail(m: Mail) {
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: auth(), body: JSON.stringify(payload(m)), cache: "no-store" });
  if (!r.ok) { console.error("[mail] envoi refusé", r.status, (await r.text().catch(() => "")).slice(0, 300)); throw new Error("Envoi d'e-mail impossible."); }
}

/** Envoi groupé (100 max par appel Resend). Renvoie le nombre d'e-mails acceptés. */
export async function sendBatch(list: Mail[]): Promise<number> {
  let sent = 0;
  for (let i = 0; i < list.length; i += 100) {
    const chunk = list.slice(i, i + 100);
    const r = await fetch("https://api.resend.com/emails/batch", { method: "POST", headers: auth(), body: JSON.stringify(chunk.map(payload)), cache: "no-store" });
    if (!r.ok) { console.error("[mail] lot refusé", r.status, (await r.text().catch(() => "")).slice(0, 300)); continue; }
    sent += chunk.length;
  }
  return sent;
}

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const paragraphs = (t: string) => esc(t).split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px;line-height:1.6">${p.replace(/\n/g, "<br>")}</p>`).join("");

function layout(title: string, inner: string, footer = "") {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f6f0e4;font-family:Arial,Helvetica,sans-serif;color:#1d2433">
<div style="max-width:600px;margin:0 auto;padding:24px 16px"><div style="background:#fff;border-radius:16px;padding:28px">
<p style="margin:0 0 4px;font-family:Georgia,serif;font-size:26px;letter-spacing:3px">POPI KIDS</p>
<h1 style="font-family:Georgia,serif;font-size:22px;margin:18px 0">${esc(title)}</h1>${inner}</div>
<p style="font-size:12px;color:#6b7280;text-align:center;margin:16px 0 0">${footer || `POPI KIDS · <a href="${SITE.url}" style="color:#6b7280">${SITE.url.replace(/^https?:\/\//, "")}</a>`}</p></div></body></html>`;
}

const line = (i: OrderRow["items"][number]) => {
  const c = i.custom;
  const perso = c ? ` — personnalisation ${c.type === "logo" ? "(fichier PNG)" : c.type === "prenom" ? "(prénom)" : "(phrase)"} « ${c.text} »${c.font ? `, police ${c.font}` : ""}${c.color ? `, couleur ${c.color}` : ""}` : "";
  const opts = [i.color, i.size].filter(Boolean).join(", ");
  return { label: `${i.name}${opts ? ` (${opts})` : ""}${perso}`, qty: i.qty, total: i.unit * i.qty };
};
const addr = (a: OrderRow["shipping_address"]) => a ? [a.name, a.line1, a.line2, [a.postal_code, a.city].filter(Boolean).join(" "), a.region, a.country].filter(Boolean).join("\n") : "";

function summary(o: OrderRow) {
  const rows = o.items.map(line);
  const html = `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows.map((r) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eee">${esc(r.label)} × ${r.qty}</td><td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;white-space:nowrap">${eur(r.total)}</td></tr>`).join("")}
${o.discount ? `<tr><td style="padding:8px 0">Offre 4ᵉ article offert</td><td style="text-align:right">−${eur(o.discount)}</td></tr>` : ""}
<tr><td style="padding:8px 0">Livraison</td><td style="text-align:right">${o.shipping ? eur(o.shipping) : "Offerte"}</td></tr>
<tr><td style="padding:8px 0;font-weight:bold">Total</td><td style="text-align:right;font-weight:bold">${eur(o.total)}</td></tr></table>`;
  const text = [...rows.map((r) => `- ${r.label} × ${r.qty} : ${eur(r.total)}`), o.discount ? `Offre 4e article offert : -${eur(o.discount)}` : "", `Livraison : ${o.shipping ? eur(o.shipping) : "offerte"}`, `Total : ${eur(o.total)}`].filter(Boolean).join("\n");
  return { html, text };
}

export function orderConfirmationMail(o: OrderRow): Mail {
  const s = summary(o), a = addr(o.shipping_address);
  const html = layout(`Merci pour votre commande, ${o.customer_name?.split(" ")[0] ?? ""}`.replace(/, $/, ""),
    `<p style="line-height:1.6">Votre paiement est bien reçu. Votre commande <strong>${esc(o.ref)}</strong> est en cours de préparation.</p>${s.html}
${a ? `<p style="margin:18px 0 4px;font-weight:bold">Adresse de livraison</p><p style="margin:0;line-height:1.6">${esc(a).replace(/\n/g, "<br>")}</p>` : ""}
<p style="margin:18px 0 0;line-height:1.6">Une question ? Répondez simplement à cet e-mail ou écrivez-nous à ${esc(SITE.contactEmail)}.</p>`);
  return { to: o.customer_email ?? "", subject: `Votre commande POPI KIDS ${o.ref}`, html, text: `Merci pour votre commande ${o.ref}.\n\n${s.text}\n\n${a ? `Livraison :\n${a}\n\n` : ""}Une question ? ${SITE.contactEmail}` };
}

export function orderNotificationMail(o: OrderRow, adminUrl: string): Mail {
  const s = summary(o), a = addr(o.shipping_address);
  const html = layout(`Nouvelle commande ${o.ref}`, `<p style="line-height:1.6"><strong>${esc(o.customer_name ?? "Client")}</strong> · ${esc(o.customer_email ?? "")}${o.has_custom ? `<br><strong style="color:#b45309">Contient une personnalisation à préparer.</strong>` : ""}</p>${s.html}
${a ? `<p style="margin:18px 0 4px;font-weight:bold">Livraison</p><p style="margin:0;line-height:1.6">${esc(a).replace(/\n/g, "<br>")}</p>` : ""}
<p style="margin:20px 0 0"><a href="${esc(adminUrl)}" style="background:#1d2433;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;display:inline-block">Ouvrir la commande</a></p>`);
  return { to: shopInbox(), subject: `Nouvelle commande ${o.ref} · ${eur(o.total)}${o.has_custom ? " · personnalisation" : ""}`, html, text: `Nouvelle commande ${o.ref} (${eur(o.total)})\n${o.customer_name ?? ""} ${o.customer_email ?? ""}\n\n${s.text}\n\n${a}\n\n${adminUrl}` };
}

export function shippedMail(o: OrderRow): Mail {
  const html = layout("Votre commande est expédiée", `<p style="line-height:1.6">Bonne nouvelle : votre commande <strong>${esc(o.ref)}</strong> est ${FULFILMENT[o.fulfilment] === "Livrée" ? "livrée" : "en route"}.</p>${o.tracking ? `<p style="line-height:1.6">Numéro de suivi : <strong>${esc(o.tracking)}</strong></p>` : ""}`);
  return { to: o.customer_email ?? "", subject: `Votre commande ${o.ref} est expédiée`, html, text: `Votre commande ${o.ref} est expédiée.${o.tracking ? ` Suivi : ${o.tracking}` : ""}` };
}

const unsubFooter = (url: string) => `Vous recevez cet e-mail car vous êtes inscrit à la newsletter POPI KIDS. <a href="${esc(url)}" style="color:#6b7280">Se désinscrire</a>`;
const unsubHeaders = (url: string) => ({ "List-Unsubscribe": `<${url}>` });

export function welcomeMail(to: string, unsubUrl: string): Mail {
  const html = layout("Bienvenue chez POPI KIDS", `<p style="line-height:1.6">Merci pour votre inscription ! Vous recevrez nos nouveautés et nos offres, sans spam.</p><p style="margin:20px 0 0"><a href="${SITE.url}/shop" style="background:#1d2433;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;display:inline-block">Découvrir la boutique</a></p>`, unsubFooter(unsubUrl));
  return { to, subject: "Bienvenue chez POPI KIDS", html, text: `Merci pour votre inscription à la newsletter POPI KIDS.\n\nSe désinscrire : ${unsubUrl}`, headers: unsubHeaders(unsubUrl) };
}

export function campaignMail(to: string, subject: string, body: string, unsubUrl: string): Mail {
  const html = layout(subject, `${paragraphs(body)}<p style="margin:20px 0 0"><a href="${SITE.url}/shop" style="background:#1d2433;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;display:inline-block">Voir la boutique</a></p>`, unsubFooter(unsubUrl));
  return { to, subject, html, text: `${body}\n\nSe désinscrire : ${unsubUrl}`, headers: unsubHeaders(unsubUrl) };
}
