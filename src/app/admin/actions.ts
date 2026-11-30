"use server";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { adminEnabled, checkLogin, endSession, requireAdmin, startSession } from "@/lib/adminAuth";
import { mailConfigured, sendMail, shippedMail, orderConfirmationMail } from "@/lib/mail";
import { sendCampaign, validEmail } from "@/lib/newsletter";
import { FULFILMENT, getOrder, updateOrder } from "@/lib/orders";

const fails = new Map<string, { n: number; t: number }>();

export async function login(fd: FormData) {
  if (!adminEnabled()) notFound();
  const ip = ((await headers()).get("x-forwarded-for") ?? "?").split(",")[0]?.trim() ?? "?";
  const f = fails.get(ip);
  if (f && Date.now() - f.t < 15 * 60_000 && f.n >= 8) redirect("/admin/login?erreur=trop");
  if (checkLogin(String(fd.get("email") ?? ""), String(fd.get("password") ?? ""))) {
    fails.delete(ip);
    await startSession(String(fd.get("email")));
    redirect("/admin");
  }
  fails.set(ip, { n: (f && Date.now() - f.t < 15 * 60_000 ? f.n : 0) + 1, t: Date.now() });
  await new Promise((r) => setTimeout(r, 700));
  redirect("/admin/login?erreur=1");
}

export async function logout() { await endSession(); redirect("/admin/login"); }

export async function saveOrderAction(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const order = await getOrder(id);
  if (!order) notFound();
  const fulfilment = String(fd.get("fulfilment") ?? "");
  const patch = {
    ...(fulfilment in FULFILMENT ? { fulfilment: fulfilment as keyof typeof FULFILMENT } : {}),
    tracking: String(fd.get("tracking") ?? "").trim().slice(0, 120) || null,
    note: String(fd.get("note") ?? "").trim().slice(0, 2000) || null,
  };
  const [updated] = await updateOrder(id, patch);
  let msg = "ok";
  const becameShipped = updated && ["expediee", "livree"].includes(updated.fulfilment) && order.fulfilment !== updated.fulfilment;
  if (fd.get("notify") && becameShipped && updated.customer_email) {
    if (!mailConfigured()) msg = "mail-non-configure";
    else { try { await sendMail(shippedMail(updated)); msg = "ok-mail"; } catch { msg = "mail-echec"; } }
  }
  redirect(`/admin/commandes/${id}?msg=${msg}`);
}

export async function resendConfirmation(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const o = await getOrder(id);
  if (!o || o.status !== "paid" || !o.customer_email) redirect(`/admin/commandes/${id}?msg=mail-echec`);
  if (!mailConfigured()) redirect(`/admin/commandes/${id}?msg=mail-non-configure`);
  try { await sendMail(orderConfirmationMail(o)); } catch { redirect(`/admin/commandes/${id}?msg=mail-echec`); }
  redirect(`/admin/commandes/${id}?msg=ok-mail`);
}

export async function sendNewsletter(fd: FormData) {
  await requireAdmin();
  if (!mailConfigured()) redirect("/admin/newsletter?msg=mail-non-configure");
  const subject = String(fd.get("subject") ?? "").trim().slice(0, 150);
  const body = String(fd.get("body") ?? "").trim().slice(0, 10000);
  if (!subject || !body) redirect("/admin/newsletter?msg=incomplet");
  const test = String(fd.get("mode")) === "test";
  const to = String(fd.get("test_to") ?? "").trim().toLowerCase();
  if (test) {
    if (!validEmail(to)) redirect("/admin/newsletter?msg=test-invalide");
    const n = await sendCampaign(subject, body, to);
    redirect(`/admin/newsletter?msg=${n ? "test-ok" : "echec"}`);
  }
  if (!fd.get("confirm")) redirect("/admin/newsletter?msg=confirmer");
  const n = await sendCampaign(subject, body);
  redirect(`/admin/newsletter?msg=envoye&n=${n}`);
}
