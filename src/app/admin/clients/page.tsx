import { requireAdmin } from "@/lib/adminAuth";
import { eur } from "@/lib/commerce";
import { dbConfigured } from "@/lib/db";
import { listOrders } from "@/lib/orders";
import { Card, Empty, NeedDb, fmtDate } from "../ui";

export default async function Clients() {
  await requireAdmin();
  const orders = dbConfigured() ? await listOrders({ limit: 2000 }) : [];
  const map = new Map<string, { name: string; email: string; n: number; total: number; last: string | null }>();
  for (const o of orders) {
    if (!o.customer_email) continue;
    const c = map.get(o.customer_email) ?? { name: o.customer_name ?? "", email: o.customer_email, n: 0, total: 0, last: null };
    c.n++; c.total += o.total; if (!c.last || (o.paid_at ?? "") > c.last) c.last = o.paid_at;
    map.set(o.customer_email, c);
  }
  const list = [...map.values()].sort((a, b) => (b.last ?? "").localeCompare(a.last ?? ""));
  return (
    <div>
      <h1 className="section-title text-4xl">Clients</h1>
      <p className="mt-2 text-sm text-muted">Clients ayant payé au moins une commande, regroupés par e-mail.</p>
      <div className="mt-4"><NeedDb /></div>
      <Card>
        {list.length ? (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Clients</caption>
            <thead className="text-xs text-muted"><tr><th className="py-2 pr-3">Client</th><th className="pr-3">Commandes</th><th className="pr-3">Total dépensé</th><th>Dernière commande</th></tr></thead>
            <tbody>{list.map((c) => <tr key={c.email} className="border-t border-line"><td className="py-2.5 pr-3">{c.name}<br /><a className="text-xs underline" href={`mailto:${c.email}`}>{c.email}</a></td><td className="pr-3">{c.n}</td><td className="pr-3">{eur(c.total)}</td><td>{fmtDate(c.last)}</td></tr>)}</tbody></table></div>
        ) : <Empty>Aucun client pour l&apos;instant.</Empty>}
      </Card>
    </div>
  );
}
