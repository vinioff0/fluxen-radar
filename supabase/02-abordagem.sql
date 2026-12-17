-- Fluxen Radar: perfil do usuário e uso da IA de abordagem.
-- Rode depois do schema.sql: SQL Editor -> New query -> cole tudo -> Run. Pode rodar de novo.

-- Perfil: o que o usuário vende e como assina as mensagens.
create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  offer text not null default '' check (char_length(offer) <= 300),
  seller_name text not null default '' check (char_length(seller_name) <= 80),
  updated_at timestamptz not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

drop policy if exists "profiles: ler o próprio" on public.profiles;
create policy "profiles: ler o próprio" on public.profiles
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "profiles: criar o próprio" on public.profiles;
create policy "profiles: criar o próprio" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "profiles: alterar o próprio" on public.profiles;
create policy "profiles: alterar o próprio" on public.profiles
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Uso da IA: uma linha por mensagem gerada, para o limite diário.
-- Sem regra de apagar nem de alterar: o usuário não consegue zerar o próprio contador.
create table if not exists public.ai_generations (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  company_id text not null check (char_length(company_id) <= 320),
  created_at timestamptz not null default now()
);

create index if not exists ai_generations_user_day_idx on public.ai_generations (user_id, created_at desc);

alter table public.ai_generations enable row level security;

drop policy if exists "ai_generations: ler as próprias" on public.ai_generations;
create policy "ai_generations: ler as próprias" on public.ai_generations
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "ai_generations: registrar as próprias" on public.ai_generations;
create policy "ai_generations: registrar as próprias" on public.ai_generations
  for insert to authenticated with check ((select auth.uid()) = user_id);
