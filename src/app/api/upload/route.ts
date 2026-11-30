import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { dbConfigured, storageUpload } from "@/lib/db";
import { inspectPng, PNG_MAX_BYTES } from "@/lib/png";

/** Téléversement du fichier PNG de personnalisation : validé côté serveur, stocké dans un bucket privé. */
export async function POST(req: Request) {
  if (!dbConfigured()) return NextResponse.json({ error: "Le téléversement de fichier n'est pas encore disponible." }, { status: 503 });
  const f = (await req.formData().catch(() => null))?.get("file");
  if (!(f instanceof File)) return NextResponse.json({ error: "Aucun fichier reçu." }, { status: 400 });
  if (f.size > PNG_MAX_BYTES) return NextResponse.json({ error: "Fichier trop lourd (10 Mo max)." }, { status: 413 });
  const bytes = new Uint8Array(await f.arrayBuffer());
  const check = inspectPng(bytes);
  if (!check.ok) return NextResponse.json({ error: check.error ?? "Fichier invalide." }, { status: 400 });
  const key = `${randomUUID()}.png`;
  try { await storageUpload("custom-files", key, bytes, "image/png"); } catch { return NextResponse.json({ error: "Échec du téléversement, réessayez." }, { status: 502 }); }
  return NextResponse.json({ key });
}
