import { requireAdmin } from "@/lib/adminAuth";
import Link from "next/link";
import { dbConfigured } from "@/lib/db";
import { eur } from "@/lib/commerce";
import { listOrders, type OrderRow } from "@/lib/orders";
import { listSubscribers } from "@/lib/newsletter";
import { Badge, Card, Empty, FulfilmentBadge, Kpi, NeedDb, fmtDate, fmtDay } from "./ui";

function Chart({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  const w = 300 / data.length;
  return (
    <svg viewBox="0 0 300 110" role="img" aria-label="Chiffre d'affaires par jour sur 30 jours" className="h-40 w-full">
      {data.map((d, i) => <rect key={i} x={i * w + 1} y={95 - (d.value / max) * 85} width={Math.max(w - 2, 1)} height={(d.value / max) * 85} rx="1.5" fill="var(--accent)"><title>{`${d.label} : ${eur(d.value)}`}</title></rect>)}
      <text x="0" y="108" fontSize="7" fill="currentColor" opacity=".6">{data[0]?.label}</text>
      <text x="300" y="108" fontSize="7" textAnchor="end" fill="currentColor" opacity=".6">{data[data.length - 1]?.label}</text>
    </svg>
  );
}

/** Tous les chiffres viennent de la base : aucune donnée inventée. */
export default async function Dashboard() {
  await requireAdmin();
  const ok = dbConfigured();
  const [orders, subs] = ok ? await Promise.all([listOrders({ limit: 1000 }), listSubscribers()]) : [[] as OrderRow[], []];
  const since = Date.now() - 30 * 864e5;
  const paid30 = orders.filter((o) => o.paid_at && new Date(o.paid_at).getTime() >= since);
  const revenue30 = paid30.reduce((n, o) => n + o.total, 0);
  const days: Record<string, number> = {};
  for (let i = 29; i >= 0; i--) days[new Date(Date.now() - i * 864e5).toISOString().slice(0, 10)] = 0;
  for (const o of paid30) { const k = (o.paid_at ?? "").slice(0, 10); if (k in days) days[k] = (days[k] ?? 0) + o.total; }
  const series = Object.entries(days).map(([k, v]) => ({ label: fmtDay(k), value: v }));
  const toPrepare = orders.filter((o) => o.fulfilment === "a_preparer");
  const perso = toPrepare.filter((o) => o.has_custom);
  return (
    <div>
      <h1 className="section-title text-4xl">Tableau de bord</h1>
      <div className="mt-4"><NeedDb /></div>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Chiffre d'affaires (30 j)" value={eur(revenue30)} hint={`${paid30.length} commande${paid30.length > 1 ? "s" : ""} payée${paid30.length > 1 ? "s" : ""}`} />
        <Kpi label="Panier moyen (30 j)" value={paid30.length ? eur(Math.round(revenue30 / paid30.length)) : "—"} />
        <Kpi label="À préparer" value={String(toPrepare.length)} hint={perso.length ? `dont ${perso.length} personnalisée${perso.length > 1 ? "s" : ""}` : undefined} />
        <Kpi label="Abonnés newsletter" value={String(subs.filter((s) => s.status === "active").length)} />
      </dl>
      <Card title="Ventes des 30 derniers jours" className="mt-6">{paid30.length ? <Chart data={series} /> : <Empty>Les ventes apparaîtront dès la première commande payée.</Empty>}</Card>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Dernières commandes">
          {orders.length ? (
            <div className="overflow-x-auto"><table className="w-full text-sm"><caption className="sr-only">Dernières commandes payées</caption><tbody>
              {orders.slice(0, 8).map((o) => (
                <tr key={o.id} className="border-t border-line"><td className="py-2"><Link className="underline" href={`/admin/commandes/${o.id}`}>{o.ref}</Link></td><td>{o.customer_name ?? "—"}</td><td className="whitespace-nowrap">{eur(o.total)}</td><td><FulfilmentBadge o={o} /></td></tr>
              ))}</tbody></table></div>
          ) : <Empty>Aucune commande payée pour l&apos;instant.</Empty>}
        </Card>
        <Card title="À faire">
          <ul className="space-y-3 text-sm">
            <li className="flex items-center justify-between"><span>Commandes à préparer</span><Link href="/admin/commandes?prep=a_preparer" className="underline">{toPrepare.length}</Link></li>
            <li className="flex items-center justify-between"><span>Personnalisations à imprimer</span><Link href="/admin/personnalisations" className="underline">{perso.length}</Link></li>
            <li className="flex items-center justify-between"><span>Dernière commande</span><span className="text-muted">{fmtDate(orders[0]?.paid_at ?? null)}</span></li>
          </ul>
          {perso.length > 0 && <p className="mt-4"><Badge tone="warn">Des personnalisations attendent d&apos;être imprimées</Badge></p>}
        </Card>
      </div>
    </div>
  );
}
