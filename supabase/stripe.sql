-- POPI KIDS — ajout du paiement Stripe (à coller dans Supabase > SQL Editor > Run). Sans risque : peut être relancé.
alter table public.orders add column if not exists payment_provider text not null default 'paypal';   -- paypal | stripe
alter table public.orders add column if not exists stripe_session_id text;
alter table public.orders add column if not exists stripe_payment_intent text;

create unique index if not exists orders_stripe_session_idx on public.orders (stripe_session_id) where stripe_session_id is not null;
create index if not exists orders_provider_idx on public.orders (payment_provider);

-- Les droits de service_role sur la table couvrent déjà les nouvelles colonnes.
grant all on table public.orders to service_role;
