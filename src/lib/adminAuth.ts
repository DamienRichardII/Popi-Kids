import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { safeEqual, signSession, verifySession } from "./adminToken";

export const COOKIE = "popi_admin";
const secret = () => (process.env.ADMIN_SESSION_SECRET ?? "").trim();
/** L'espace admin n'existe (hors 404) que si les 3 variables sont définies et le secret est assez long. */
export const adminEnabled = () => Boolean((process.env.ADMIN_EMAIL ?? "").trim() && process.env.ADMIN_PASSWORD && secret().length >= 24);
/** Secret commun pour les jetons (désinscription). */
export const tokenSecret = () => secret() || (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();

export function checkLogin(email: string, password: string) {
  const okE = safeEqual(email.trim().toLowerCase(), (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase());
  const okP = safeEqual(password, process.env.ADMIN_PASSWORD ?? "");
  return okE && okP;
}

export async function startSession(email: string) {
  (await cookies()).set(COOKIE, signSession(email.trim().toLowerCase(), secret()), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/admin", maxAge: 7 * 24 * 3600 });
}
export async function endSession() { (await cookies()).delete({ name: COOKIE, path: "/admin" }); }
export async function isAdmin() { return adminEnabled() && !!verifySession((await cookies()).get(COOKIE)?.value, secret()); }

/** À appeler dans chaque page, route et action admin. */
export async function requireAdmin() {
  if (!adminEnabled()) notFound();
  if (!(await isAdmin())) redirect("/admin/login");
}
