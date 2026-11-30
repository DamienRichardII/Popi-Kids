import { requireAdmin } from "@/lib/adminAuth";
import Link from "next/link";
import { dbConfigured, storageSignedUrl } from "@/lib/db";
import { listOrders } from "@/lib/orders";
import { Card, Empty, NeedDb, fmtDate } from "../ui";

/** File de production : uniquement les articles personnalisés des commandes payées et non encore expédiées. */
export default async function Personnalisations() {
  await requireAdmin();
  const orders = dbConfigured() ? (await listOrders({ custom: true })).filter((o) => o.fulfilment === "a_preparer" || o.fulfilment === "en_preparation") : [];
  const rows = await Promise.all(orders.flatMap((o) => o.items.filter((i) => i.custom).map(async (i) => ({ o, i, url: i.custom?.file ? await storageSignedUrl("custom-files", i.custom.file) : null }))));
  return (
    <div>
      <h1 className="section-title text-4xl">Personnalisations à imprimer</h1>
      <p className="mt-2 text-sm text-muted">Articles personnalisés des commandes payées, pas encore expédiées.</p>
      <div className="mt-4"><NeedDb /></div>
      <Card>
        {rows.length ? (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Personnalisations à imprimer</caption>
            <thead className="text-xs text-muted"><tr><th className="py-2 pr-3">Commande</th><th className="pr-3">Article</th><th className="pr-3">Qté</th><th className="pr-3">Personnalisation</th><th>Fichier</th></tr></thead>
            <tbody>{rows.map(({ o, i, url }, k) => (
              <tr key={k} className="border-t border-line align-top">
                <td className="py-2.5 pr-3"><Link className="underline" href={`/admin/commandes/${o.id}`}>{o.ref}</Link><br /><span className="text-xs text-muted">{fmtDate(o.paid_at)}</span></td>
                <td className="pr-3">{i.name}<br /><span className="text-xs text-muted">{[i.color, i.size].filter(Boolean).join(" · ")}</span></td><td className="pr-3">{i.qty}</td>
                <td className="pr-3"><strong>« {i.custom?.text} »</strong><br /><span className="text-xs text-muted">{i.custom?.type === "logo" ? "Fichier PNG" : [i.custom?.font, i.custom?.color].filter(Boolean).join(" · ")}</span></td>
                <td>{url ? <a className="underline" href={url} target="_blank" rel="noopener">Télécharger</a> : "—"}</td></tr>
            ))}</tbody></table></div>
        ) : <Empty>Aucune personnalisation en attente.</Empty>}
      </Card>
    </div>
  );
}
