# Paiement Stripe — mise en route

1. **Supabase** > SQL Editor : coller `supabase/stripe.sql` > Run (ajoute les colonnes Stripe, relançable sans risque).
2. **Vercel** > Settings > Environment Variables (Production) :
   - `STRIPE_SECRET_KEY` : clé secrète `sk_live_…` (ou `sk_test_…` pour tester)
   - `STRIPE_WEBHOOK_SECRET` : secret de signature `whsec_…` (étape 3)
   - `STRIPE_SHIPPING_COUNTRIES` (facultatif) : pays de livraison, ex. `FR,BE,LU,CH` (défaut `FR`)
3. **Stripe** > Développeurs > Webhooks > Ajouter un endpoint : `https://popikids.com/api/stripe/webhook`, événements `checkout.session.completed` et `checkout.session.async_payment_succeeded`. Copier le « Secret de signature » dans `STRIPE_WEBHOOK_SECRET`.
4. Redéployer (Vercel > Deployments > Redeploy) puis tester avec la carte `4242 4242 4242 4242` en mode test.

Aucune clé publique n'est nécessaire (page de paiement hébergée par Stripe). Les montants sont recalculés côté serveur ; la commande passe « payée » via le webhook (et au retour du client, de façon idempotente).
