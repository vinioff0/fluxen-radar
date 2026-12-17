-- Fluxen Radar: acompanhamento dos leads (lembrete de próximo contato).
-- Rode depois do schema.sql: SQL Editor -> New query -> cole tudo -> Run. Pode rodar de novo.
-- As regras de segurança (RLS) da tabela leads continuam valendo: cada pessoa só mexe nos próprios leads.

alter table public.leads add column if not exists follow_up_on date;            -- dia do próximo contato
alter table public.leads add column if not exists last_contact_at timestamptz; -- última vez que abriu o WhatsApp
alter table public.leads add column if not exists contact_count integer not null default 0
  check (contact_count >= 0 and contact_count <= 1000);

-- Lista "Para hoje": leads com retorno marcado, por dia.
create index if not exists leads_user_follow_up_idx on public.leads (user_id, follow_up_on)
  where follow_up_on is not null;
