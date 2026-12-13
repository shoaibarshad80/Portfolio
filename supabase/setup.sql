-- ─────────────────────────────────────────────────────────────────────────────
-- supabase/setup.sql — OPTIONAL manual bootstrap for the portfolio CMS.
--
-- The app does NOT need this script: with SUPABASE_URL + SUPABASE_SERVICE_KEY
-- set on Vercel, the `portfolio` bucket is created automatically on first
-- write (server/admin/supabase.js → sbEnsureBucket) and all writes ride the
-- service_role key, which bypasses RLS.
--
-- Run it only if you prefer to provision by hand (Supabase → SQL Editor →
-- New query → paste → Run). It is fully idempotent — safe to re-run.
--
-- What it creates:
--   1. public storage bucket "portfolio" (48 MB per object — matches the
--      signed-upload ceiling in api/upload-url.js)
--   2. an anon READ policy on that bucket (public CDN reads already work for
--      public buckets; this also allows storage-API downloads for anon users)
-- ─────────────────────────────────────────────────────────────────────────────

-- 1 · Bucket (upsert)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio', 'portfolio', true, 50331648, null)  -- 48 * 1024 * 1024
on conflict (id) do update
  set public           = true,
      file_size_limit  = 50331648;

-- 2 · Public read policy (idempotent)
drop policy if exists "Public read access for portfolio" on storage.objects;
create policy "Public read access for portfolio"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'portfolio');

-- Done. Nothing else is required: content.json / messages.json / uploads/*
-- are plain Storage objects managed by the app, not database rows.
