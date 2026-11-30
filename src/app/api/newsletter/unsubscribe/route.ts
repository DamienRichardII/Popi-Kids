import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/db";
import { unsubscribe, validUnsub } from "@/lib/newsletter";

export async function POST(req: Request) {
  const to = (statut: string) => NextResponse.redirect(new URL(`/newsletter?statut=${statut}`, req.url), 303);
  const fd = await req.formData().catch(() => null);
  const email = String(fd?.get("e") ?? ""), token = String(fd?.get("t") ?? "");
  if (!email || !validUnsub(email, token)) return to("lien-invalide");
  if (!dbConfigured()) return to("indisponible");
  try { await unsubscribe(email); return to("desinscrit"); } catch { return to("erreur"); }
}
