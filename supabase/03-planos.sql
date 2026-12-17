-- Fluxen Radar: planos, assinaturas, uso de buscas e limite de leads.
-- Rode depois do schema.sql e do 02-abordagem.sql: SQL Editor -> New query -> cole tudo -> Run.
-- Pode rodar de novo: só cria o que falta e não sobrescreve valores que você mudou no painel.
--
-- Quem muda plano e assinatura é só você (painel do Supabase) ou, no futuro, o servidor com a chave
-- secreta (webhook do pagamento). O usuário logado só consegue LER a própria assinatura.

/* ------------------------------------------------------------------ */
/* Planos                                                              */
/* ------------------------------------------------------------------ */

create table if not exists public.plans (
  id text primary key check (id ~ '^[a-z0-9-]{2,30}$'),
  name text not null,
  searches_per_month integer not null check (searches_per_month >= 0),
  -- mensagens com IA por mês (planos pagos); null no plano que usa limite total
  ai_per_month integer check (ai_per_month >= 0),
  -- mensagens com IA no total da conta (só no grátis); null nos planos pagos
  ai_lifetime integer check (ai_lifetime >= 0),
  -- leads salvos; null = ilimitado
  max_leads integer check (max_leads >= 0),
  price_month_cents integer not null default 0 check (price_month_cents >= 0),
  price_year_cents integer check (price_year_cents >= 0),
  active boolean not null default true,
  sort integer not null default 0
);

-- Valores de lançamento. "do nothing": rodar de novo não desfaz mudanças feitas no painel.
insert into public.plans (id, name, searches_per_month, ai_per_month, ai_lifetime, max_leads, price_month_cents, price_year_cents, sort)
values
  ('gratis',    'Grátis',    5,   null, 3,    20,   0,    null,  0),
  ('essencial', 'Essencial', 60,  100,  null, null, 3900, 39000, 1),
  ('pro',       'Pro',       150, 400,  null, null, 7900, 79000, 2)
on conflict (id) do nothing;

alter table public.plans enable row level security;

drop policy if exists "plans: leitura para quem está logado" on public.plans;
create policy "plans: leitura para quem está logado" on public.plans
  for select to authenticated using (true);
-- Sem regra de insert/update/delete: só o painel do Supabase altera planos.

/* ------------------------------------------------------------------ */
/* Assinaturas                                                         */
/* ------------------------------------------------------------------ */

create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan_id text not null references public.plans (id),
  status text not null default 'ativa' check (status in ('ativa', 'cancelada', 'atrasada')),
  billing_cycle text not null default 'mensal' check (billing_cycle in ('mensal', 'anual')),
  -- preço travado no momento da assinatura: muda o preço do plano, não muda o de quem já assina
  price_cents integer not null check (price_cents >= 0),
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists subscriptions_set_updated_at on public.subscriptions;
create trigger subscriptions_set_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

alter table public.subscriptions enable row level security;

drop policy if exists "subscriptions: ler a própria" on public.subscriptions;
create policy "subscriptions: ler a própria" on public.subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);
-- Sem regra de insert/update/delete: o usuário não consegue mudar o próprio plano.

/*
  Liberar um plano manualmente (depois de receber o pagamento):

  insert into public.subscriptions (user_id, plan_id, billing_cycle, price_cents, current_period_start, current_period_end)
  select id, 'essencial', 'mensal', 3900, now(), now() + interval '1 month'
  from auth.users where email = 'cliente@exemplo.com.br'
  on conflict (user_id) do update set
    plan_id = excluded.plan_id, status = 'ativa', billing_cycle = excluded.billing_cycle,
    price_cents = excluded.price_cents, current_period_start = excluded.current_period_start,
    current_period_end = excluded.current_period_end;

  Renovar: update public.subscriptions set current_period_end = current_period_end + interval '1 month'
           where user_id = (select id from auth.users where email = 'cliente@exemplo.com.br');
  Cancelar (mantém o acesso até o fim do período pago): update ... set status = 'cancelada' where ...;
*/

/* ------------------------------------------------------------------ */
/* Uso de buscas                                                       */
/* ------------------------------------------------------------------ */

-- Uma linha por busca paga no Google (inclusive "Carregar mais").
-- Sem regra de apagar nem de alterar: o usuário não consegue zerar o próprio contador.
create table if not exists public.search_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists search_usage_user_created_idx on public.search_usage (user_id, created_at desc);

alter table public.search_usage enable row level security;

drop policy if exists "search_usage: ler as próprias" on public.search_usage;
create policy "search_usage: ler as próprias" on public.search_usage
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "search_usage: registrar as próprias" on public.search_usage;
create policy "search_usage: registrar as próprias" on public.search_usage
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- created_at sempre do servidor: o navegador não consegue registrar uso "no mês passado".
create or replace function public.force_created_now() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists search_usage_created_now on public.search_usage;
create trigger search_usage_created_now before insert on public.search_usage
  for each row execute function public.force_created_now();

drop trigger if exists ai_generations_created_now on public.ai_generations;
create trigger ai_generations_created_now before insert on public.ai_generations
  for each row execute function public.force_created_now();

/* ------------------------------------------------------------------ */
/* Plano em vigor e uso do mês                                         */
/* ------------------------------------------------------------------ */

-- Plano em vigor: sem assinatura (ou vencida) = grátis.
-- "cancelada" mantém o acesso até o fim do período pago; "atrasada" tem 7 dias de tolerância.
create or replace function public.effective_plan_id(p_user uuid default auth.uid())
returns text
language sql stable security invoker set search_path = '' as $$
  select coalesce(
    (select s.plan_id
       from public.subscriptions s
       join public.plans p on p.id = s.plan_id
      where s.user_id = p_user
        and now() < s.current_period_end + case when s.status = 'atrasada' then interval '7 days' else interval '0' end),
    'gratis'
  );
$$;

-- Início do mês corrente no horário de Brasília.
create or replace function public.month_start_sp()
returns timestamptz
language sql stable set search_path = '' as $$
  select date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
$$;

-- Tudo o que a interface e o servidor precisam para conferir limites, numa chamada só.
-- security invoker: as regras RLS continuam valendo (cada um só enxerga o próprio uso).
drop function if exists public.my_usage();
create function public.my_usage()
returns table (
  plan_id text,
  plan_name text,
  status text,
  billing_cycle text,
  price_cents integer,
  current_period_end timestamptz,
  searches_per_month integer,
  ai_per_month integer,
  ai_lifetime integer,
  max_leads integer,
  searches_used_month integer,
  ai_used_month integer,
  ai_used_total integer,
  leads_total integer
)
language sql stable security invoker set search_path = '' as $$
  with me as (select auth.uid() as uid),
       pid as (select public.effective_plan_id((select uid from me)) as id)
  select
    p.id,
    p.name,
    s.status,
    s.billing_cycle,
    s.price_cents,
    s.current_period_end,
    p.searches_per_month,
    p.ai_per_month,
    p.ai_lifetime,
    p.max_leads,
    (select count(*)::int from public.search_usage u where u.user_id = (select uid from me) and u.created_at >= public.month_start_sp()),
    (select count(*)::int from public.ai_generations g where g.user_id = (select uid from me) and g.created_at >= public.month_start_sp()),
    (select count(*)::int from public.ai_generations g where g.user_id = (select uid from me)),
    (select count(*)::int from public.leads l where l.user_id = (select uid from me))
  from public.plans p
  left join public.subscriptions s on s.user_id = (select uid from me) and s.plan_id = p.id
  where p.id = (select id from pid);
$$;

revoke execute on function public.my_usage() from anon;
grant execute on function public.my_usage() to authenticated;

/* ------------------------------------------------------------------ */
/* Limite de leads (conferido no banco)                                */
/* ------------------------------------------------------------------ */

-- Antes de cada lead novo: se o plano tem limite e ele já foi atingido, recusa.
-- A mensagem "limite_leads" é reconhecida pela interface, que mostra o caminho de upgrade.
create or replace function public.enforce_lead_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_max integer;
  v_count integer;
begin
  select p.max_leads into v_max from public.plans p where p.id = public.effective_plan_id(new.user_id);
  if v_max is null then
    return new;
  end if;
  -- evita que dois salvamentos ao mesmo tempo passem do limite
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  select count(*) into v_count from public.leads l where l.user_id = new.user_id;
  if v_count >= v_max then
    raise exception 'limite_leads: o plano permite até % leads salvos', v_max
      using errcode = 'P0001', hint = 'upgrade';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_lead_limit() from public, anon, authenticated;

drop trigger if exists leads_enforce_limit on public.leads;
create trigger leads_enforce_limit before insert on public.leads
  for each row execute function public.enforce_lead_limit();

/* ------------------------------------------------------------------ */
/* Perfil: primeiro acesso                                             */
/* ------------------------------------------------------------------ */

alter table public.profiles add column if not exists home_uf text check (home_uf ~ '^[A-Z]{2}$');
alter table public.profiles add column if not exists home_city_code text check (home_city_code ~ '^\d{7}$');
alter table public.profiles add column if not exists home_city text check (char_length(home_city) <= 80);
alter table public.profiles add column if not exists onboarded_at timestamptz;
