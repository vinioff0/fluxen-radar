-- Fluxen Radar: preços novos e cupom de desconto (FLUXENOFF).
-- Rode depois do 05-stripe.sql: SQL Editor -> New query -> cole tudo -> Run. Pode rodar de novo.
--
-- Preços novos (quem já assina mantém o valor que pagou: price_cents fica travado na assinatura):
--   Essencial  R$ 49/mês  ou R$ 490/ano
--   Pro        R$ 97/mês  ou R$ 970/ano
-- Cupom FLUXENOFF: volta ao preço de lançamento (R$ 39 / R$ 79; R$ 390 / R$ 790 no anual),
-- só para as 10 primeiras assinaturas. O desconto continua enquanto a pessoa seguir assinando.
--
-- Segurança: cupons e usos só são lidos e gravados pelo servidor (chave secreta). RLS ligado,
-- nenhuma regra para usuários, e as funções só podem ser chamadas pelo service_role.

update public.plans set price_month_cents = 4900, price_year_cents = 49000 where id = 'essencial';
update public.plans set price_month_cents = 9700, price_year_cents = 97000 where id = 'pro';

create table if not exists public.coupons (
  code text primary key check (code = upper(code) and char_length(code) between 3 and 40),
  description text,
  max_uses integer not null check (max_uses > 0),
  -- preço com o cupom, em centavos: {"essencial": {"mensal": 3900, "anual": 39000}, "pro": {...}}
  prices jsonb not null,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.coupons enable row level security;

/*
  Uso de cada cupom por conta (uma vez por conta).
  - 'reservado': a pessoa abriu o pagamento com o cupom; segura a vaga por pouco tempo.
  - 'usado': o pagamento caiu. Conta para o limite de usos para sempre.
*/
create table if not exists public.coupon_redemptions (
  coupon_code text not null references public.coupons (code) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'reservado' check (status in ('reservado', 'usado')),
  reserved_until timestamptz,
  payment_ref text,
  created_at timestamptz not null default now(),
  used_at timestamptz,
  primary key (coupon_code, user_id)
);
create index if not exists coupon_redemptions_user_idx on public.coupon_redemptions (user_id);
alter table public.coupon_redemptions enable row level security;

insert into public.coupons (code, description, max_uses, prices)
values (
  'FLUXENOFF',
  'Preço de lançamento para as 10 primeiras assinaturas',
  10,
  '{"essencial": {"mensal": 3900, "anual": 39000}, "pro": {"mensal": 7900, "anual": 79000}}'
)
on conflict (code) do nothing;

/*
  Vagas ocupadas: usos confirmados + reservas que ainda valem (sem contar a própria pessoa).
*/
create or replace function public.coupon_taken(p_code text, p_except uuid default null)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.coupon_redemptions r
  where r.coupon_code = upper(p_code)
    and (p_except is null or r.user_id <> p_except)
    and (r.status = 'usado' or r.reserved_until > now());
$$;

/*
  Reserva o cupom para a conta e devolve os preços com desconto (ou null se não vale / acabou).
  Quem já usou o cupom continua com ele (renovação pelo Pix). A trava (for update) impede que
  duas pessoas peguem a última vaga ao mesmo tempo.
*/
create or replace function public.reserve_coupon(p_code text, p_user uuid, p_minutes integer default 90)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.coupons%rowtype;
  mine public.coupon_redemptions%rowtype;
begin
  select * into c from public.coupons where code = upper(p_code) for update;
  if not found or not c.active or (c.expires_at is not null and c.expires_at < now()) then
    return null;
  end if;

  select * into mine from public.coupon_redemptions where coupon_code = c.code and user_id = p_user;
  if found and mine.status = 'usado' then
    return c.prices;
  end if;

  if public.coupon_taken(c.code, p_user) >= c.max_uses then
    return null;
  end if;

  insert into public.coupon_redemptions (coupon_code, user_id, status, reserved_until)
  values (c.code, p_user, 'reservado', now() + make_interval(mins => p_minutes))
  on conflict (coupon_code, user_id) do update
    set reserved_until = excluded.reserved_until
    where public.coupon_redemptions.status = 'reservado';
  return c.prices;
end;
$$;

/* Pagamento com cupom aprovado: a vaga passa a ser definitiva. Pode rodar mais de uma vez. */
create or replace function public.mark_coupon_used(p_code text, p_user uuid, p_ref text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.coupon_redemptions (coupon_code, user_id, status, payment_ref, used_at)
  values (upper(p_code), p_user, 'usado', p_ref, now())
  on conflict (coupon_code, user_id) do update
    set status = 'usado',
        reserved_until = null,
        payment_ref = coalesce(public.coupon_redemptions.payment_ref, excluded.payment_ref),
        used_at = coalesce(public.coupon_redemptions.used_at, now());
end;
$$;

revoke all on function public.coupon_taken(text, uuid) from public, anon, authenticated;
revoke all on function public.reserve_coupon(text, uuid, integer) from public, anon, authenticated;
revoke all on function public.mark_coupon_used(text, uuid, text) from public, anon, authenticated;
grant execute on function public.coupon_taken(text, uuid) to service_role;
grant execute on function public.reserve_coupon(text, uuid, integer) to service_role;
grant execute on function public.mark_coupon_used(text, uuid, text) to service_role;
