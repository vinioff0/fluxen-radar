-- Fluxen Radar: cobrança pela Stripe (substitui o Asaas).
-- Rode depois do 03-planos.sql (e do 04-asaas.sql, se já rodou): SQL Editor -> New query -> cole tudo -> Run.
-- Pode rodar de novo.
--
-- Tudo aqui é escrito só pelo servidor, com a chave secreta do Supabase (SUPABASE_SECRET_KEY):
-- RLS ligado e nenhuma regra para usuários. Dados de cartão e CPF ficam só na Stripe.

/* Cliente da Stripe de cada conta. */
create table if not exists public.billing_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.billing_customers add column if not exists stripe_customer_id text unique;
-- Coluna do Asaas (se existir) deixa de ser obrigatória.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'billing_customers' and column_name = 'asaas_customer_id') then
    alter table public.billing_customers alter column asaas_customer_id drop not null;
  end if;
end $$;
alter table public.billing_customers enable row level security;

/* Notificações e pagamentos já processados (a Stripe pode repetir; o Pix não pode somar 2 vezes). */
create table if not exists public.billing_events (
  id text primary key,
  event text not null,
  resource_id text,
  received_at timestamptz not null default now()
);
alter table public.billing_events enable row level security;

/*
  Como a assinatura foi paga:
  - 'cartao': assinatura da Stripe, renova sozinha (stripe_subscription_id preenchido);
  - 'pix': pagamento avulso de 30 dias ou 1 ano, sem renovação automática.
*/
alter table public.subscriptions add column if not exists stripe_subscription_id text unique;
alter table public.subscriptions add column if not exists payment_method text
  check (payment_method in ('cartao', 'pix', 'manual'));
