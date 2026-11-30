import { dbConfigured } from "@/lib/db";
import { FULFILMENT, type OrderRow } from "@/lib/orders";

export const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
export const fmtDay = (d: string) => new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" });

export const Card = ({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) => (
  <section className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>{title && <h2 className="serif mb-3 text-xl">{title}</h2>}{children}</section>
);
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">{children}</p>;
export const Kpi = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div className="rounded-2xl border border-line bg-surface p-5"><dt className="text-xs text-muted">{label}</dt><dd className="serif mt-1 text-3xl">{value}</dd>{hint && <p className="mt-1 text-xs text-muted">{hint}</p>}</div>
);
export const Badge = ({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "ok" | "warn" }) => (
  <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs ${tone === "ok" ? "bg-[#e3f1e3] text-[#1d5c2a]" : tone === "warn" ? "bg-[#fdebd0] text-[#8a4b08]" : "bg-surface-2 text-muted"}`}>{children}</span>
);
export const FulfilmentBadge = ({ o }: { o: OrderRow }) => o.status !== "paid" ? <Badge>En attente de paiement</Badge> : <Badge tone={o.fulfilment === "a_preparer" ? "warn" : "ok"}>{FULFILMENT[o.fulfilment]}</Badge>;

/** Affiché quand Supabase n'est pas encore branché : aucune donnée inventée. */
export function NeedDb() {
  if (dbConfigured()) return null;
  return <p role="status" className="mb-6 rounded-xl border border-dashed border-line p-4 text-sm text-muted">La base de données n&apos;est pas encore connectée (variables SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY). Les commandes et abonnés apparaîtront ici dès qu&apos;elle le sera : voir « Paramètres ».</p>;
}
export const inputCls = "mt-1 min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm";
