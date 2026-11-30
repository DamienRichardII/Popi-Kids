# Mise en route : commandes, e-mails, newsletter, administration

Aucune clé n'est dans le code : tout se règle dans Vercel > Settings > Environment Variables, puis **Redeploy**.

## 1. Supabase (base de données + fichiers PNG)
1. supabase.com > New project (région UE). Noter le mot de passe de la base (inutile pour le site).
2. SQL Editor > New query > coller `supabase/schema.sql` > Run.
3. Project Settings > API : copier **Project URL** → `SUPABASE_URL` et la clé **service_role** → `SUPABASE_SERVICE_ROLE_KEY` (secrète).

## 2. Resend (e-mails)
1. resend.com > Domains > Add Domain `popikids.com` > ajouter les enregistrements DNS demandés > Verify.
2. API Keys > Create (Sending access) → `RESEND_API_KEY`.
3. `MAIL_FROM` = `POPI KIDS <commandes@popikids.com>` ; `ORDER_NOTIFY_EMAIL` = adresse qui reçoit les nouvelles commandes.
   (Sans domaine validé, Resend n'envoie qu'à votre propre adresse : tester d'abord avec elle.)

## 3. Administration
`ADMIN_EMAIL`, `ADMIN_PASSWORD` (long, unique), `ADMIN_SESSION_SECRET` (32+ caractères aléatoires).
Connexion : `/admin/login`. Sans ces 3 variables, `/admin` reste en 404.

## Fonctionnement
- Achat : commande enregistrée à la création PayPal (en attente), passée « payée » à l'encaissement ; e-mail de confirmation au client + notification à la boutique, une seule fois.
- Personnalisation : prénom/phrase/police/couleur et fichier PNG (stocké dans un bucket privé) visibles dans la commande et dans « Personnalisations ».
- Newsletter : inscription depuis le pied de page (e-mail de bienvenue, désinscription en un clic), campagnes depuis l'admin, export CSV.
