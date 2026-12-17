-- Fluxen Radar: cobrança pelo Asaas.
-- Rode depois do 03-planos.sql: SQL Editor -> New query -> cole tudo -> Run. Pode rodar de novo.
--
-- Tudo aqui é escrito só pelo servidor, com a chave secreta do Supabase (SUPABASE_SECRET_KEY):
-- RLS ligado e nenhuma regra para usuários. Pelo navegador ninguém lê nem altera estas tabelas.
-- O CPF/CNPJ fica só no Asaas; aqui guardamos apenas os identificadores.

/* Cliente do Asaas de cada conta (criado no primeiro "Assinar"). */
create table if not exists public.billing_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  asaas_customer_id text not null unique,
  created_at timestamptz not null default now()
);
alter table public.billing_customers enable row level security;

/*
  Assinatura criada no Asaas, à espera do pagamento. O plano e o preço ficam travados aqui no momento
  do "Assinar": é daqui que o webhook lê o que liberar (nunca do que chega na notificação).
*/
create table if not exists public.billing_checkouts (
  asaas_subscription_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id text not null references public.plans (id),
  billing_cycle text not null check (billing_cycle in ('mensal', 'anual')),
  price_cents integer not null check (price_cents > 0),
  status text not null default 'pendente' check (status in ('pendente', 'paga', 'cancelada')),
  created_at timestamptz not null default now()
);
create index if not exists billing_checkouts_user_idx on public.billing_checkouts (user_id, created_at desc);
alter table public.billing_checkouts enable row level security;

/* Notificações já processadas (o Asaas pode mandar a mesma mais de uma vez). */
create table if not exists public.billing_events (
  id text primary key,
  event text not null,
  resource_id text,
  received_at timestamptz not null default now()
);
alter table public.billing_events enable row level security;

/* Liga a assinatura do app à do Asaas (para cancelar e para reconhecer as renovações). */
alter table public.subscriptions add column if not exists asaas_subscription_id text unique;
