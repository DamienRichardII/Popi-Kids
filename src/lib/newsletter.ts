import { tokenSecret } from "./adminAuth";
import { checkUnsubToken, unsubToken } from "./adminToken";
import { dbInsert, dbSelect, dbUpdate } from "./db";
import { campaignMail, mailConfigured, sendBatch, sendMail, welcomeMail } from "./mail";
import { SITE } from "./site";

export type Subscriber = { id: string; email: string; status: "active" | "unsubscribed"; source: string | null; created_at: string; unsubscribed_at: string | null };
export type Campaign = { id: string; subject: string; body: string; sent_count: number; created_at: string };

export const validEmail = (e: string) => /^[^@\s]{1,64}@[^@\s]{1,255}\.[^@\s]{2,}$/.test(e) && e.length <= 254;
export const unsubUrl = (email: string) => `${SITE.url}/newsletter/desinscription?e=${encodeURIComponent(email)}&t=${unsubToken(email, tokenSecret())}`;
export const validUnsub = (email: string, token: string) => checkUnsubToken(email, token, tokenSecret());

/** Inscription (ou réinscription). L'e-mail de bienvenue n'est envoyé qu'à une nouvelle inscription. */
export async function subscribe(emailRaw: string, source = "footer"): Promise<"new" | "already"> {
  const email = emailRaw.trim().toLowerCase();
  const found = (await dbSelect<Subscriber>("subscribers", `select=*&email=eq.${encodeURIComponent(email)}&limit=1`))[0];
  if (found?.status === "active") return "already";
  if (found) await dbUpdate("subscribers", `id=eq.${found.id}`, { status: "active", unsubscribed_at: null });
  else await dbInsert("subscribers", { email, source });
  if (mailConfigured()) await sendMail(welcomeMail(email, unsubUrl(email))).catch((e) => console.error("[newsletter] bienvenue non envoyée", e instanceof Error ? e.message : e));
  return "new";
}

export async function unsubscribe(emailRaw: string) {
  await dbUpdate("subscribers", `email=eq.${encodeURIComponent(emailRaw.trim().toLowerCase())}`, { status: "unsubscribed", unsubscribed_at: new Date().toISOString() });
}

export const listSubscribers = () => dbSelect<Subscriber>("subscribers", "select=*&order=created_at.desc&limit=5000");
export const listCampaigns = () => dbSelect<Campaign>("campaigns", "select=*&order=created_at.desc&limit=20");

/** Envoie une campagne aux abonnés actifs, ou seulement à `testTo`. */
export async function sendCampaign(subject: string, body: string, testTo?: string): Promise<number> {
  const targets = testTo ? [testTo] : (await listSubscribers()).filter((s) => s.status === "active").map((s) => s.email);
  const sent = await sendBatch(targets.map((e) => campaignMail(e, subject, body, unsubUrl(e))));
  if (!testTo && sent > 0) await dbInsert("campaigns", { subject, body, sent_count: sent });
  return sent;
}
