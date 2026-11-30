import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/db";
import { subscribe, validEmail } from "@/lib/newsletter";

/** Inscription depuis le pied de page (formulaire sans JavaScript) : redirige vers /newsletter avec le résultat. */
export async function POST(req: Request) {
  const to = (statut: string) => NextResponse.redirect(new URL(`/newsletter?statut=${statut}`, req.url), 303);
  const fd = await req.formData().catch(() => null);
  if (!fd) return to("invalide");
  if (String(fd.get("website") ?? "")) return to("ok"); // champ piège anti-robots : on fait semblant
  const email = String(fd.get("email") ?? "").trim();
  if (!validEmail(email)) return to("invalide");
  if (!dbConfigured()) return to("indisponible");
  try { return to((await subscribe(email)) === "new" ? "ok" : "deja"); }
  catch (e) { console.error("[newsletter] inscription", e instanceof Error ? e.message : e); return to("erreur"); }
}
