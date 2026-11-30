-- ============================================================
-- Urlaubsplaner in einem BESTEHENDEN Supabase-Projekt einrichten
--
-- Wofür? Supabase erlaubt nur zwei aktive kostenlose Projekte. Statt eines
-- dritten Projekts bekommt der Urlaubsplaner hier einen eigenen Bereich
-- ("Schema" namens urlaub) in einem Projekt, das du schon hast. Die Tabellen
-- deiner anderen App werden dabei NICHT angefasst.
--
-- So geht's:
-- 1. Im bestehenden Projekt: SQL Editor -> New query -> diese Datei komplett
--    einfügen -> Run.
-- 2. Project Settings -> Data API -> "Exposed schemas": "urlaub" hinzufügen
--    und speichern.
-- 3. In Vercel (Settings -> Environment Variables, für Production UND Preview):
--      NEXT_PUBLIC_SUPABASE_URL      = URL des bestehenden Projekts
--      NEXT_PUBLIC_SUPABASE_ANON_KEY = anon/publishable Key des Projekts
--      NEXT_PUBLIC_SUPABASE_SCHEMA   = urlaub
--      NEXT_PUBLIC_SUPABASE_BUCKET   = urlaub-bilder
--    Danach in Vercel neu deployen.
-- 4. Authentication -> URL Configuration: die Vercel-Adresse des
--    Urlaubsplaners zusätzlich unter "Redirect URLs" eintragen
--    (wichtig für "Passwort vergessen").
--
-- Hinweis: Die Anmeldung (Konten) teilen sich beide Apps. Wer sich bei der
-- einen App registriert hat, kann sich mit denselben Daten bei der anderen
-- anmelden – sieht dort aber nur die eigenen Reisen.
-- ============================================================

create extension if not exists "pgcrypto";
create schema if not exists urlaub;

grant usage on schema urlaub to anon, authenticated, service_role;

-- ---------- Tabellen ----------
create table if not exists urlaub.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  emoji text default '🧳',
  created_by uuid references auth.users(id) not null,
  invite_code text unique not null default substr(md5(random()::text), 1, 8),
  created_at timestamptz default now(),
  start_date date,
  end_date date
);

create table if not exists urlaub.project_members (
  project_id uuid references urlaub.projects(id) on delete cascade not null,
  user_id uuid references auth.users(id) not null,
  joined_at timestamptz default now(),
  primary key (project_id, user_id)
);

create table if not exists urlaub.items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references urlaub.projects(id) on delete cascade not null,
  section text not null,
  data jsonb not null default '{}'::jsonb,
  position int default 0,
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists items_project_section_idx on urlaub.items (project_id, section, position);

create table if not exists urlaub.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  updated_at timestamptz default now()
);

grant select, insert, update, delete on all tables in schema urlaub to authenticated;
grant all on all tables in schema urlaub to service_role;
alter default privileges in schema urlaub grant select, insert, update, delete on tables to authenticated;

-- ---------- Automatik ----------
create or replace function urlaub.add_creator_as_member()
returns trigger language plpgsql security definer set search_path = urlaub, public as $$
begin
  insert into urlaub.project_members (project_id, user_id)
  values (new.id, new.created_by)
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists trg_add_creator_as_member on urlaub.projects;
create trigger trg_add_creator_as_member
  after insert on urlaub.projects
  for each row execute function urlaub.add_creator_as_member();

create or replace function urlaub.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_items_updated_at on urlaub.items;
create trigger trg_items_updated_at
  before update on urlaub.items
  for each row execute function urlaub.set_updated_at();

-- ---------- Sicherheit (Row Level Security) ----------
alter table urlaub.projects enable row level security;
alter table urlaub.project_members enable row level security;
alter table urlaub.items enable row level security;
alter table urlaub.profiles enable row level security;

create or replace function urlaub.is_project_member(pid uuid)
returns boolean language sql security definer stable set search_path = urlaub, public as $$
  select exists (
    select 1 from urlaub.project_members
    where project_id = pid and user_id = auth.uid()
  );
$$;

drop policy if exists "projects_select" on urlaub.projects;
create policy "projects_select" on urlaub.projects for select using (urlaub.is_project_member(id));
drop policy if exists "projects_insert" on urlaub.projects;
create policy "projects_insert" on urlaub.projects for insert with check (auth.uid() = created_by);
drop policy if exists "projects_update" on urlaub.projects;
create policy "projects_update" on urlaub.projects for update using (urlaub.is_project_member(id));
drop policy if exists "projects_delete" on urlaub.projects;
create policy "projects_delete" on urlaub.projects for delete using (created_by = auth.uid());

drop policy if exists "members_select" on urlaub.project_members;
create policy "members_select" on urlaub.project_members for select using (urlaub.is_project_member(project_id));

drop policy if exists "items_select" on urlaub.items;
create policy "items_select" on urlaub.items for select using (urlaub.is_project_member(project_id));
drop policy if exists "items_insert" on urlaub.items;
create policy "items_insert" on urlaub.items for insert with check (urlaub.is_project_member(project_id));
drop policy if exists "items_update" on urlaub.items;
create policy "items_update" on urlaub.items for update using (urlaub.is_project_member(project_id));
drop policy if exists "items_delete" on urlaub.items;
create policy "items_delete" on urlaub.items for delete using (urlaub.is_project_member(project_id));

drop policy if exists "profiles_select" on urlaub.profiles;
create policy "profiles_select" on urlaub.profiles for select using (auth.role() = 'authenticated');
drop policy if exists "profiles_insert" on urlaub.profiles;
create policy "profiles_insert" on urlaub.profiles for insert with check (id = auth.uid());
drop policy if exists "profiles_update" on urlaub.profiles;
create policy "profiles_update" on urlaub.profiles for update using (id = auth.uid());

-- ---------- Beitreten per Einladungscode ----------
create or replace function urlaub.join_project_by_code(code text)
returns uuid language plpgsql security definer set search_path = urlaub, public as $$
declare
  pid uuid;
begin
  select id into pid from urlaub.projects where invite_code = code;
  if pid is null then
    raise exception 'Ungültiger Einladungscode';
  end if;
  insert into urlaub.project_members (project_id, user_id)
  values (pid, auth.uid())
  on conflict do nothing;
  return pid;
end;
$$;
grant execute on function urlaub.join_project_by_code(text) to authenticated;
grant execute on function urlaub.is_project_member(uuid) to authenticated;

-- ---------- Bilder (Profil- und Titelbilder) ----------
insert into storage.buckets (id, name, public)
values ('urlaub-bilder', 'urlaub-bilder', true)
on conflict (id) do nothing;

drop policy if exists "urlaub_bilder_write_own" on storage.objects;
create policy "urlaub_bilder_write_own" on storage.objects
  for all to authenticated
  using (bucket_id = 'urlaub-bilder' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'urlaub-bilder' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Live-Synchronisierung ----------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'urlaub' and tablename = 'items'
  ) then
    alter publication supabase_realtime add table urlaub.items;
  end if;
end $$;

-- ---------- Persönliche Daten (Merkliste, Sammlungen, Präferenzen) ----------
create table if not exists urlaub.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  merkliste jsonb not null default '[]'::jsonb,
  sammlungen jsonb not null default '[]'::jsonb,
  praeferenzen jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table urlaub.user_data enable row level security;

-- Jede Person sieht und ändert nur ihre eigene Zeile
drop policy if exists "user_data_own_select" on urlaub.user_data;
create policy "user_data_own_select" on urlaub.user_data for select using (user_id = auth.uid());
drop policy if exists "user_data_own_insert" on urlaub.user_data;
create policy "user_data_own_insert" on urlaub.user_data for insert with check (user_id = auth.uid());
drop policy if exists "user_data_own_update" on urlaub.user_data;
create policy "user_data_own_update" on urlaub.user_data for update using (user_id = auth.uid());

grant select, insert, update on urlaub.user_data to authenticated;


-- ============================================================
-- Phase 1: Dokumente & Tickets + Reise verlassen
--
-- 1. Privater Speicher "reise-dokumente" für PDFs und Fotos von Buchungen.
--    Nur Mitreisende der jeweiligen Reise können die Dateien sehen und
--    hochladen (Ordner = ID der Reise).
-- 2. Mitreisende dürfen eine Reise verlassen (eigene Mitgliedschaft löschen).
--
-- So geht's: Supabase -> SQL Editor -> New query -> diese Datei einfügen -> Run.
-- Funktioniert für beide Varianten (eigenes Projekt oder Schema "urlaub")
-- und ist gefahrlos mehrfach ausführbar.
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit)
values ('reise-dokumente', 'reise-dokumente', false, 15728640) -- max. 15 MB pro Datei
on conflict (id) do update set public = false, file_size_limit = 15728640;

do $$
declare
  s text := case when exists (select 1 from pg_namespace where nspname = 'urlaub')
                  and to_regclass('urlaub.project_members') is not null
             then 'urlaub' else 'public' end;
begin
  -- Dateien: lesen, hochladen, löschen nur als Mitglied der Reise
  execute 'drop policy if exists "reise_dokumente_member" on storage.objects';
  execute format($p$
    create policy "reise_dokumente_member" on storage.objects for all
    using (bucket_id = 'reise-dokumente' and %1$I.is_project_member(((storage.foldername(name))[1])::uuid))
    with check (bucket_id = 'reise-dokumente' and %1$I.is_project_member(((storage.foldername(name))[1])::uuid))
  $p$, s);

  -- Reise verlassen: eigene Mitgliedschaft löschen
  execute format('drop policy if exists "members_leave" on %I.project_members', s);
  execute format('create policy "members_leave" on %I.project_members for delete using (user_id = auth.uid())', s);
end $$;
