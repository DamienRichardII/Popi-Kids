/** Accès Supabase (serveur uniquement) via l'API REST : aucune dépendance, clé service_role lue dans les variables d'environnement. */
const url = () => (process.env.SUPABASE_URL ?? "").trim().replace(/\/$/, "");
const key = () => (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
export const dbConfigured = () => Boolean(url() && key());

const headers = (extra: Record<string, string> = {}) => ({ apikey: key(), Authorization: `Bearer ${key()}`, "Content-Type": "application/json", ...extra });

async function check(r: Response, what: string) {
  if (r.ok) return;
  const body = await r.text().catch(() => "");
  console.error(`[db] ${what} refusé`, r.status, body.slice(0, 300));
  throw new Error(`Base de données : ${what} impossible (${r.status}).`);
}

/** query = chaîne PostgREST, ex. "select=*&status=eq.paid&order=paid_at.desc&limit=50". */
export async function dbSelect<T>(table: string, query = "select=*"): Promise<T[]> {
  const r = await fetch(`${url()}/rest/v1/${table}?${query}`, { headers: headers(), cache: "no-store" });
  await check(r, `lecture ${table}`);
  return (await r.json()) as T[];
}

export async function dbInsert<T>(table: string, row: Record<string, unknown>, opts: { onConflict?: string; ignoreDuplicates?: boolean } = {}): Promise<T[]> {
  const q = opts.onConflict ? `?on_conflict=${encodeURIComponent(opts.onConflict)}` : "";
  const prefer = ["return=representation", opts.ignoreDuplicates ? "resolution=ignore-duplicates" : opts.onConflict ? "resolution=merge-duplicates" : ""].filter(Boolean).join(",");
  const r = await fetch(`${url()}/rest/v1/${table}${q}`, { method: "POST", headers: headers({ Prefer: prefer }), body: JSON.stringify(row), cache: "no-store" });
  await check(r, `écriture ${table}`);
  return (await r.json()) as T[];
}

/** filter = chaîne PostgREST, ex. "id=eq.123". Renvoie les lignes modifiées. */
export async function dbUpdate<T>(table: string, filter: string, patch: Record<string, unknown>): Promise<T[]> {
  const r = await fetch(`${url()}/rest/v1/${table}?${filter}`, { method: "PATCH", headers: headers({ Prefer: "return=representation" }), body: JSON.stringify(patch), cache: "no-store" });
  await check(r, `mise à jour ${table}`);
  return (await r.json()) as T[];
}

export async function storageUpload(bucket: string, path: string, bytes: Uint8Array, contentType: string) {
  const r = await fetch(`${url()}/storage/v1/object/${bucket}/${path}`, { method: "POST", headers: { apikey: key(), Authorization: `Bearer ${key()}`, "Content-Type": contentType }, body: bytes as unknown as BodyInit, cache: "no-store" });
  await check(r, "téléversement du fichier");
}

/** Lien de téléchargement temporaire (fichier privé). */
export async function storageSignedUrl(bucket: string, path: string, seconds = 600): Promise<string | null> {
  const r = await fetch(`${url()}/storage/v1/object/sign/${bucket}/${path}`, { method: "POST", headers: headers(), body: JSON.stringify({ expiresIn: seconds }), cache: "no-store" });
  if (!r.ok) return null;
  const d = (await r.json()) as { signedURL?: string };
  return d.signedURL ? `${url()}/storage/v1${d.signedURL}` : null;
}
