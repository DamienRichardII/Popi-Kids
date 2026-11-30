import { requireAdmin } from "@/lib/adminAuth";
import { dbConfigured } from "@/lib/db";
import { mailConfigured } from "@/lib/mail";
import { listCampaigns, listSubscribers } from "@/lib/newsletter";
import { Badge, Card, Empty, NeedDb, fmtDate, inputCls } from "../ui";
import { sendNewsletter } from "../actions";

export const maxDuration = 60;

const MSG: Record<string, string> = {
  envoye: "Campagne envoyée.", "test-ok": "E-mail de test envoyé.", "test-invalide": "Adresse de test invalide.", incomplet: "Renseignez l'objet et le message.",
  confirmer: "Cochez la case de confirmation avant l'envoi à tous les abonnés.", "mail-non-configure": "L'envoi d'e-mails n'est pas configuré (RESEND_API_KEY).", echec: "L'envoi a échoué : consultez les logs Vercel.",
};

export default async function Newsletter({ searchParams }: { searchParams: Promise<{ msg?: string; n?: string }> }) {
  await requireAdmin();
  const { msg, n } = await searchParams;
  const db = dbConfigured();
  const [subs, campaigns] = db ? await Promise.all([listSubscribers(), listCampaigns()]) : [[], []];
  const active = subs.filter((s) => s.status === "active");
  return (
    <div>
      <h1 className="section-title text-4xl">Newsletter</h1>
      <div className="mt-4"><NeedDb /></div>
      {msg && MSG[msg] && <p role="status" className="mb-6 rounded-lg bg-surface-2 p-3 text-sm">{MSG[msg]}{msg === "envoye" && n ? ` (${n} e-mail${Number(n) > 1 ? "s" : ""})` : ""}</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Écrire une campagne">
          <form action={sendNewsletter} className="space-y-4 text-sm">
            <label className="block">Objet<input name="subject" required maxLength={150} className={inputCls} /></label>
            <label className="block">Message<textarea name="body" required rows={8} maxLength={10000} className="mt-1 w-full rounded-lg border border-line bg-bg p-3 text-sm" placeholder={"Bonjour,\n\nNouvelle collection disponible…"} /></label>
            <p className="text-xs text-muted">Un bouton « Voir la boutique » et le lien de désinscription sont ajoutés automatiquement.</p>
            <div className="rounded-lg border border-line p-3">
              <label className="block">Envoyer un test à<input name="test_to" type="email" placeholder="votre@email.fr" className={inputCls} /></label>
              <button name="mode" value="test" formNoValidate className="btn mt-3 w-full border border-line" disabled={!mailConfigured()}>Envoyer le test</button>
            </div>
            <label className="flex items-start gap-2"><input type="checkbox" name="confirm" className="mt-1" />Je confirme l&apos;envoi à tous les abonnés actifs ({active.length}).</label>
            <button name="mode" value="all" className="btn btn-primary w-full" disabled={!mailConfigured() || active.length === 0}>Envoyer à {active.length} abonné{active.length > 1 ? "s" : ""}</button>
            {!mailConfigured() && <p className="text-xs text-muted">Envoi désactivé tant que RESEND_API_KEY n&apos;est pas configurée.</p>}
          </form>
        </Card>
        <Card title="Campagnes envoyées">
          {campaigns.length ? <ul className="divide-y divide-line text-sm">{campaigns.map((c) => <li key={c.id} className="py-2.5"><strong>{c.subject}</strong><br /><span className="text-xs text-muted">{fmtDate(c.created_at)} · {c.sent_count} envoi{c.sent_count > 1 ? "s" : ""}</span></li>)}</ul> : <Empty>Aucune campagne envoyée.</Empty>}
        </Card>
      </div>
      <Card title={`Abonnés (${active.length} actifs sur ${subs.length})`} className="mt-6">
        <p className="mb-3 text-sm"><a className="underline" href="/admin/newsletter/export">Exporter en CSV</a></p>
        {subs.length ? (
          <div className="max-h-96 overflow-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Abonnés</caption>
            <thead className="sticky top-0 bg-surface text-xs text-muted"><tr><th className="py-2 pr-3">E-mail</th><th className="pr-3">Inscrit le</th><th>Statut</th></tr></thead>
            <tbody>{subs.slice(0, 500).map((s) => <tr key={s.id} className="border-t border-line"><td className="py-2 pr-3">{s.email}</td><td className="whitespace-nowrap pr-3">{fmtDate(s.created_at)}</td><td>{s.status === "active" ? <Badge tone="ok">Actif</Badge> : <Badge>Désinscrit</Badge>}</td></tr>)}</tbody></table></div>
        ) : <Empty>Aucun abonné pour l&apos;instant.</Empty>}
      </Card>
    </div>
  );
}
