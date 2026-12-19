-- Fluxen Radar — página Mensagens (modelos de mensagem do usuário)
-- Rode uma vez no SQL Editor do Supabase, depois de 03-planos.sql.
--
-- message_templates: os modelos que a pessoa salvou (texto com variáveis como {nome} e {bairro}).
--   Não guarda nada do Google: só o texto escrito pela pessoa.
--   Plano grátis: até 2 modelos salvos (conferido no banco, por gatilho).
-- template_generations: uma linha por modelo gerado com IA, para o limite do plano
--   (grátis: 2 no total). Sem regra de apagar nem de alterar: ninguém zera o próprio contador.

create table if not exists public.message_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  channel text not null default 'whatsapp' check (channel in ('whatsapp', 'ligacao', 'email')),
  offer text not null default 'site' check (offer in ('site', 'design', 'trafego', 'google', 'automacao', 'outro')),
  body text not null check (char_length(body) between 1 and 2000),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists message_templates_user_idx on public.message_templates (user_id, offer);
-- um modelo padrão por tipo de oferta
create unique index if not exists message_templates_one_default on public.message_templates (user_id, offer) where is_default;

alter table public.message_templates enable row level security;

drop policy if exists "message_templates: ler os próprios" on public.message_templates;
create policy "message_templates: ler os próprios" on public.message_templates
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "message_templates: criar os próprios" on public.message_templates;
create policy "message_templates: criar os próprios" on public.message_templates
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "message_templates: alterar os próprios" on public.message_templates;
create policy "message_templates: alterar os próprios" on public.message_templates
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "message_templates: apagar os próprios" on public.message_templates;
create policy "message_templates: apagar os próprios" on public.message_templates
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Plano grátis: no máximo 2 modelos salvos. A mensagem "limite_modelos" é reconhecida pela interface.
create or replace function public.enforce_template_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if public.effective_plan_id(new.user_id) <> 'gratis' then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('tpl:' || new.user_id::text, 0));
  select count(*) into v_count from public.message_templates t where t.user_id = new.user_id;
  if v_count >= 2 then
    raise exception 'limite_modelos: o plano grátis permite até 2 modelos salvos'
      using errcode = 'P0001', hint = 'upgrade';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_template_limit() from public, anon, authenticated;

drop trigger if exists message_templates_enforce_limit on public.message_templates;
create trigger message_templates_enforce_limit before insert on public.message_templates
  for each row execute function public.enforce_template_limit();

-- Mantém updated_at e impede trocar o dono do modelo.
create or replace function public.touch_message_template() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.user_id := old.user_id;
  return new;
end;
$$;

drop trigger if exists message_templates_touch on public.message_templates;
create trigger message_templates_touch before update on public.message_templates
  for each row execute function public.touch_message_template();

/* ------------------------------------------------------------------ */
/* Uso da IA na página Mensagens                                       */
/* ------------------------------------------------------------------ */

create table if not exists public.template_generations (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists template_generations_user_idx on public.template_generations (user_id, created_at desc);

alter table public.template_generations enable row level security;

drop policy if exists "template_generations: ler as próprias" on public.template_generations;
create policy "template_generations: ler as próprias" on public.template_generations
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "template_generations: registrar as próprias" on public.template_generations;
create policy "template_generations: registrar as próprias" on public.template_generations
  for insert to authenticated with check ((select auth.uid()) = user_id);
