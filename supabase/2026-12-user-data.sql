-- ============================================================
-- Persönliche Daten in eine eigene Tabelle (statt im Login-Token)
--
-- Merkliste, Sammlungen und Reisepräferenzen lagen bisher in den
-- Benutzerdaten des Kontos (user_metadata). Diese werden bei JEDER Anfrage
-- im Anmelde-Token mitgeschickt – bei einer großen Merkliste macht das die
-- App langsamer. Diese Tabelle ersetzt das.
--
-- So geht's: Supabase -> SQL Editor -> New query -> diese Datei einfügen -> Run.
-- Danach übernimmt die App beim nächsten Öffnen deine vorhandenen Einträge
-- automatisch (einmalig) – du musst nichts weiter tun.
-- Gefahrlos mehrfach ausführbar.
-- ============================================================

create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  merkliste jsonb not null default '[]'::jsonb,
  sammlungen jsonb not null default '[]'::jsonb,
  praeferenzen jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

-- Jede Person sieht und ändert nur ihre eigene Zeile
drop policy if exists "user_data_own_select" on public.user_data;
create policy "user_data_own_select" on public.user_data for select using (user_id = auth.uid());
drop policy if exists "user_data_own_insert" on public.user_data;
create policy "user_data_own_insert" on public.user_data for insert with check (user_id = auth.uid());
drop policy if exists "user_data_own_update" on public.user_data;
create policy "user_data_own_update" on public.user_data for update using (user_id = auth.uid());

grant select, insert, update on public.user_data to authenticated;
