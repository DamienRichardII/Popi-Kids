import { requireAdmin } from "@/lib/adminAuth";
import { adminEnabled } from "@/lib/adminAuth";
import { dbConfigured } from "@/lib/db";
import { mailConfigured, shopInbox } from "@/lib/mail";
import { paypalConfigured, paypalEnv } from "@/lib/paypal";
import { FREE_SHIPPING_FROM, SHIPPING_FEE } from "@/lib/shipping";
import { eur } from "@/lib/commerce";
import { SITE } from "@/lib/site";
import { Badge, Card } from "../ui";

/** État des branchements : ne montre jamais les valeurs des clés, seulement présent / absent. */
export default async function Parametres() {
  await requireAdmin();
  const rows: [string, boolean, string, string][] = [
    ["Paiement PayPal", paypalConfigured(), paypalEnv() === "live" ? "Mode réel (Live)" : "Mode test (Sandbox)", "PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV"],
    ["Base de données (Supabase)", dbConfigured(), "Commandes, abonnés, fichiers PNG", "SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY"],
    ["E-mails (Resend)", mailConfigured(), `Notifications envoyées à ${shopInbox()}`, "RESEND_API_KEY, MAIL_FROM, ORDER_NOTIFY_EMAIL"],
    ["Accès administration", adminEnabled(), "Compte unique", "ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_SESSION_SECRET"],
  ];
  return (
    <div className="space-y-6">
      <h1 className="section-title text-4xl">Paramètres</h1>
      <Card title="Branchements">
        <ul className="divide-y divide-line text-sm">{rows.map(([n, ok, d, vars]) => (
          <li key={n} className="flex flex-wrap items-center justify-between gap-2 py-3"><span><strong>{n}</strong><br /><span className="text-xs text-muted">{d} · variables : {vars}</span></span>{ok ? <Badge tone="ok">Branché</Badge> : <Badge tone="warn">À configurer</Badge>}</li>
        ))}</ul>
      </Card>
      <Card title="Boutique">
        <ul className="space-y-2 text-sm">
          <li>E-mail de contact : {SITE.contactEmail}</li>
          <li>Frais de livraison : {SHIPPING_FEE ? eur(SHIPPING_FEE) : "0 € (à définir avec le client)"}{FREE_SHIPPING_FROM ? ` · gratuite dès ${eur(FREE_SHIPPING_FROM)}` : ""}</li>
          <li className="text-muted">Le catalogue (produits, prix, photos) est géré dans le code du site : toute modification passe par une mise en ligne.</li>
        </ul>
      </Card>
    </div>
  );
}
