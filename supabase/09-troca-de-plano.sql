-- Fluxen Radar: data real da renovação (base para a troca de plano).
-- Rode depois do 08-mensagens.sql: SQL Editor -> New query -> cole tudo -> Run.
-- Pode rodar de novo. Não apaga nenhum dado.

/*
  current_period_end continua mandando no ACESSO e tem 3 dias de folga no cartão.
  renews_at é a data real em que o período pago termina na Stripe: é a que aparece nas telas.
  Só o servidor grava (o RLS de subscriptions não muda: o usuário só lê a própria linha).
*/
alter table public.subscriptions add column if not exists renews_at timestamptz;

-- Assinaturas no cartão que já existem: tira a folga de 3 dias. A próxima cobrança grava a data exata.
update public.subscriptions
   set renews_at = current_period_end - interval '3 days'
 where renews_at is null
   and payment_method = 'cartao'
   and stripe_subscription_id is not null
   and current_period_end > now();

-- my_usage() passa a devolver também renews_at (só para quem paga no cartão). O resto é igual ao 03.
-- Numa transação: nenhuma tela fica sem a função enquanto ela é trocada.
begin;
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
  leads_total integer,
  renews_at timestamptz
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
    (select count(*)::int from public.leads l where l.user_id = (select uid from me)),
    -- Pix e plano liberado pelo atendimento não renovam: sem data de renovação.
    case when s.stripe_subscription_id is not null then s.renews_at end
  from public.plans p
  left join public.subscriptions s on s.user_id = (select uid from me) and s.plan_id = p.id
  where p.id = (select id from pid);
$$;

revoke execute on function public.my_usage() from public, anon;
grant execute on function public.my_usage() to authenticated;
commit;

-- Avisa a API do Supabase que a tabela e a função mudaram.
notify pgrst, 'reload schema';
