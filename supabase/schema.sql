-- Fluxen Radar: tabela de leads.
-- Rode uma vez no Supabase: SQL Editor -> New query -> cole tudo -> Run.
-- Pode rodar de novo sem problema (só cria o que ainda não existe).

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  -- dono do lead: preenchido automaticamente com o usuário logado
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- "<fonte>:<id na fonte>", ex.: "google:ChIJ..." (do Google só o place_id pode ser guardado)
  company_id text not null check (char_length(company_id) <= 320),
  -- segmento e cidade da busca em que o lead foi salvo (dados nossos, para reconsultar a empresa)
  context jsonb,
  -- cópia dos dados da empresa: só para empresas de demonstração (o Google não permite guardar)
  company jsonb,
  status text not null default 'A contatar'
    check (status in ('A contatar', 'Em conversa', 'Proposta enviada', 'Fechado', 'Sem interesse')),
  note text not null default '' check (char_length(note) <= 4000),
  saved_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, company_id)
);

create index if not exists leads_user_saved_idx on public.leads (user_id, saved_at desc);

-- Mantém updated_at em dia a cada alteração.
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists leads_set_updated_at on public.leads;
create trigger leads_set_updated_at before update on public.leads
  for each row execute function public.set_updated_at();

-- Segurança (RLS): cada usuário só vê, cria, altera e apaga os próprios leads.
alter table public.leads enable row level security;

drop policy if exists "leads: ler os próprios" on public.leads;
create policy "leads: ler os próprios" on public.leads
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "leads: criar os próprios" on public.leads;
create policy "leads: criar os próprios" on public.leads
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "leads: alterar os próprios" on public.leads;
create policy "leads: alterar os próprios" on public.leads
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "leads: apagar os próprios" on public.leads;
create policy "leads: apagar os próprios" on public.leads
  for delete to authenticated using ((select auth.uid()) = user_id);
