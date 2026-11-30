-- POPI KIDS : à exécuter une fois dans Supabase > SQL Editor > New query > Run.
-- Les tables ne sont accessibles QUE par le serveur du site (clé service_role) : RLS activé, aucune policy publique.

create extension if not exists pgcrypto;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  ref text unique not null,
  paypal_order_id text unique,
  paypal_capture_id text,
  status text not null default 'created',            -- created | paid
  fulfilment text not null default 'a_preparer',     -- a_preparer | en_preparation | expediee | livree
  items jsonb not null default '[]'::jsonb,
  item_total integer not null default 0,
  discount integer not null default 0,
  shipping integer not null default 0,
  personalisation integer not null default 0,
  total integer not null default 0,
  currency text not null default 'EUR',
  has_custom boolean not null default false,
  customer_email text,
  customer_name text,
  shipping_address jsonb,
  tracking text,
  note text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists orders_status_idx on public.orders (status, paid_at desc);
create index if not exists orders_email_idx on public.orders (customer_email);

-- Stripe (voir aussi supabase/stripe.sql, à lancer sur une base existante)
alter table public.orders add column if not exists payment_provider text not null default 'paypal';
alter table public.orders add column if not exists stripe_session_id text;
alter table public.orders add column if not exists stripe_payment_intent text;
create unique index if not exists orders_stripe_session_idx on public.orders (stripe_session_id) where stripe_session_id is not null;

create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  status text not null default 'active',             -- active | unsubscribed
  source text,
  created_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  body text not null,
  sent_count integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;
alter table public.subscribers enable row level security;
alter table public.campaigns enable row level security;

-- Droits pour le serveur du site (nécessaires sur les nouveaux projets Supabase, qui n'accordent plus les droits automatiquement).
grant usage on schema public to service_role;
grant all on table public.orders, public.subscribers, public.campaigns to service_role;

-- Fichiers PNG de personnalisation : bucket privé (téléchargement via lien signé depuis l'admin).
insert into storage.buckets (id, name, public) values ('custom-files', 'custom-files', false)
on conflict (id) do nothing;
