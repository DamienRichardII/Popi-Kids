import { requireAdmin } from "@/lib/adminAuth";
import Link from "next/link";
import { eur } from "@/lib/commerce";
import { dbConfigured } from "@/lib/db";
import { FULFILMENT, listOrders } from "@/lib/orders";
import { Card, Empty, FulfilmentBadge, NeedDb, Badge, fmtDate, inputCls } from "../ui";

type SP = { q?: string; prep?: string; perso?: string; tout?: string };

export default async function Commandes({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const orders = dbConfigured() ? await listOrders({ paidOnly: !sp.tout, fulfilment: sp.prep, custom: sp.perso === "1", q: sp.q }) : [];
  return (
    <div>
      <h1 className="section-title text-4xl">Commandes</h1>
      <div className="mt-4"><NeedDb /></div>
      <form className="mb-6 grid gap-3 sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-end" role="search">
        <label className="text-sm">Recherche<input name="q" defaultValue={sp.q} placeholder="Référence, nom ou e-mail" className={inputCls} /></label>
        <label className="text-sm">Préparation
          <select name="prep" defaultValue={sp.prep ?? ""} className={inputCls}><option value="">Toutes</option>{Object.entries(FULFILMENT).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="perso" value="1" defaultChecked={sp.perso === "1"} />Personnalisées</label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="tout" value="1" defaultChecked={!!sp.tout} />Inclure non payées</label>
        <button className="btn btn-primary !min-h-11">Filtrer</button>
      </form>
      <Card>
        {orders.length ? (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Liste des commandes</caption>
            <thead className="text-xs text-muted"><tr><th className="py-2 pr-3">Référence</th><th className="pr-3">Date</th><th className="pr-3">Client</th><th className="pr-3">Total</th><th>Statut</th></tr></thead>
            <tbody>{orders.map((o) => (
              <tr key={o.id} className="border-t border-line">
                <td className="py-2.5 pr-3"><Link className="underline" href={`/admin/commandes/${o.id}`}>{o.ref}</Link>{o.has_custom && <> <Badge tone="warn">Perso</Badge></>}</td>
                <td className="whitespace-nowrap pr-3">{fmtDate(o.paid_at ?? o.created_at)}</td><td className="pr-3">{o.customer_name ?? "—"}<br /><span className="text-xs text-muted">{o.customer_email}</span></td>
                <td className="whitespace-nowrap pr-3">{eur(o.total)}</td><td><FulfilmentBadge o={o} /></td></tr>
            ))}</tbody></table></div>
        ) : <Empty>Aucune commande ne correspond.</Empty>}
      </Card>
    </div>
  );
}
