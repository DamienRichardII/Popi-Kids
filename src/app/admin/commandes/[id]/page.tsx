import { requireAdmin } from "@/lib/adminAuth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eur } from "@/lib/commerce";
import { storageSignedUrl } from "@/lib/db";
import { FULFILMENT, getOrder } from "@/lib/orders";
import { Card, FulfilmentBadge, fmtDate, inputCls } from "../../ui";
import { resendConfirmation, saveOrderAction } from "../../actions";

const MSG: Record<string, string> = {
  ok: "Modifications enregistrées.", "ok-mail": "Enregistré et e-mail envoyé au client.", "mail-non-configure": "Enregistré, mais l'envoi d'e-mails n'est pas configuré (RESEND_API_KEY).", "mail-echec": "Enregistré, mais l'e-mail n'a pas pu être envoyé.",
};

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string }> }) {
  await requireAdmin();
  const [{ id }, { msg }] = await Promise.all([params, searchParams]);
  const o = await getOrder(id);
  if (!o) notFound();
  const a = o.shipping_address;
  const files = Object.fromEntries(await Promise.all(o.items.filter((i) => i.custom?.file).map(async (i) => [i.custom!.file!, await storageSignedUrl("custom-files", i.custom!.file!)] as const)));
  return (
    <div>
      <p className="text-sm"><Link href="/admin/commandes" className="underline">← Commandes</Link></p>
      <h1 className="section-title mt-2 text-4xl">{o.ref}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted"><FulfilmentBadge o={o} /> Payée le {fmtDate(o.paid_at)} · créée le {fmtDate(o.created_at)}</p>
      {msg && MSG[msg] && <p role="status" className="mt-4 rounded-lg bg-surface-2 p-3 text-sm">{MSG[msg]}</p>}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card title="Articles">
            <ul className="divide-y divide-line text-sm">
              {o.items.length === 0 && <li className="py-2 text-muted">Détail indisponible (commande créée sans enregistrement initial).</li>}
              {o.items.map((i, k) => (
                <li key={k} className="py-3">
                  <div className="flex justify-between gap-4"><span><strong>{i.name}</strong> × {i.qty}{[i.color, i.size].filter(Boolean).length > 0 && <span className="text-muted"> · {[i.color, i.size].filter(Boolean).join(" · ")}</span>}</span><span className="whitespace-nowrap">{eur(i.unit * i.qty)}</span></div>
                  {i.custom && (
                    <div className="mt-2 rounded-lg border border-[#e8c98f] bg-[#fdf6e7] p-3 text-[#5b3b06]">
                      <p className="font-medium">Personnalisation à imprimer : {i.custom.type === "prenom" ? "prénom" : i.custom.type === "phrase" ? "phrase" : "fichier PNG"}</p>
                      <p className="mt-1">{i.custom.type === "logo" ? "Fichier : " : "Texte : "}<strong>« {i.custom.text} »</strong></p>
                      {i.custom.font && <p>Police : {i.custom.font}</p>}{i.custom.color && <p>Couleur d&apos;impression : {i.custom.color}</p>}
                      {i.custom.file && (files[i.custom.file] ? <p className="mt-2"><a className="underline" href={files[i.custom.file] as string} target="_blank" rel="noopener">Télécharger le fichier PNG</a> <span className="text-xs">(lien valable 10 min)</span></p> : <p className="mt-2 text-xs">Fichier introuvable dans le stockage.</p>)}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-1 border-t border-line pt-3 text-sm">
              {o.discount > 0 && <div className="flex justify-between"><dt>Offre 4ᵉ article offert</dt><dd>−{eur(o.discount)}</dd></div>}
              <div className="flex justify-between"><dt>Livraison</dt><dd>{o.shipping ? eur(o.shipping) : "Offerte"}</dd></div>
              <div className="flex justify-between text-base font-medium"><dt>Total</dt><dd>{eur(o.total)}</dd></div>
            </dl>
          </Card>
          <Card title="Client">
            <p className="text-sm">{o.customer_name ?? "—"}<br /><a className="underline" href={`mailto:${o.customer_email}`}>{o.customer_email}</a></p>
            {a && <p className="mt-3 text-sm leading-relaxed">{[a.name, a.line1, a.line2, [a.postal_code, a.city].filter(Boolean).join(" "), a.region, a.country].filter(Boolean).map((l, k) => <span key={k}>{l}<br /></span>)}</p>}
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Suivi">
            <form action={saveOrderAction} className="space-y-4 text-sm">
              <input type="hidden" name="id" value={o.id} />
              <label className="block">Préparation<select name="fulfilment" defaultValue={o.fulfilment} className={inputCls}>{Object.entries(FULFILMENT).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
              <label className="block">Numéro de suivi<input name="tracking" defaultValue={o.tracking ?? ""} maxLength={120} className={inputCls} /></label>
              <label className="block">Note interne<textarea name="note" defaultValue={o.note ?? ""} rows={3} maxLength={2000} className="mt-1 w-full rounded-lg border border-line bg-bg p-3 text-sm" /></label>
              <label className="flex items-center gap-2"><input type="checkbox" name="notify" />Prévenir le client par e-mail (si « Expédiée » ou « Livrée »)</label>
              <button className="btn btn-primary w-full">Enregistrer</button>
            </form>
          </Card>
          {o.status === "paid" && o.customer_email && (
            <Card title="E-mails"><form action={resendConfirmation}><input type="hidden" name="id" value={o.id} /><button className="btn w-full border border-line">Renvoyer la confirmation au client</button></form></Card>
          )}
          {o.payment_provider === "stripe"
            ? <Card title="Stripe"><p className="break-all text-xs text-muted">Session : {o.stripe_session_id ?? "—"}<br />Paiement : {o.stripe_payment_intent ?? "—"}</p></Card>
            : <Card title="PayPal"><p className="break-all text-xs text-muted">Commande : {o.paypal_order_id ?? "—"}<br />Transaction : {o.paypal_capture_id ?? "—"}</p></Card>}
        </div>
      </div>
    </div>
  );
}
