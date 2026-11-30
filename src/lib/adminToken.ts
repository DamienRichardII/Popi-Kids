import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** Jeton de session admin signé (HMAC-SHA256) : aucune base de sessions nécessaire. */
const b64 = (s: string) => Buffer.from(s).toString("base64url");
const mac = (data: string, secret: string) => createHmac("sha256", secret).update(data).digest("base64url");
const eq = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

export function signSession(email: string, secret: string, ttlSeconds = 7 * 24 * 3600, now = Date.now()) {
  const payload = b64(JSON.stringify({ e: email, x: Math.floor(now / 1000) + ttlSeconds }));
  return `${payload}.${mac(payload, secret)}`;
}

export function verifySession(token: string | undefined, secret: string, now = Date.now()): string | null {
  if (!token || !secret) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !eq(sig, mac(payload, secret))) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, "base64url").toString()) as { e?: string; x?: number };
    return d.e && d.x && d.x > now / 1000 ? d.e : null;
  } catch { return null; }
}

/** Comparaison à temps constant (on compare des empreintes de longueur fixe). */
export function safeEqual(a: string, b: string) {
  return timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
}

/** Jeton de désinscription newsletter : lié à l'adresse e-mail. */
export const unsubToken = (email: string, secret: string) => mac(`unsub:${email.toLowerCase()}`, secret).slice(0, 32);
export const checkUnsubToken = (email: string, token: string, secret: string) => !!secret && !!token && eq(token, unsubToken(email, secret));
