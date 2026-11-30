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
