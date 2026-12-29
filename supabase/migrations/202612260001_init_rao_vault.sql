-- RAO VAULT — Stage 5 Initial Schema, RLS Policies, and Private Storage Bucket
-- Run this migration in your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).

-- Enable UUID generation if not already enabled
create extension if not exists "pgcrypto";

-- Shared trigger function for automatic updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- 1. vault_keyrings: Per-user client-side E2EE key-wrapping metadata
--    Never stores plaintext passphrases or unwrapped keys.
-- ============================================================================
create table if not exists public.vault_keyrings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  kdf_salt text not null,
  kdf_iterations integer not null default 310000 check (kdf_iterations >= 100000),
  wrapped_dek_passphrase text not null,
  passphrase_iv text not null,
  wrapped_dek_recovery text not null,
  recovery_iv text not null,
  recovery_salt text not null,
  passkey_credential_id text,
  passkey_wrapped_dek text,
  passkey_iv text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_vault_keyrings_updated_at on public.vault_keyrings;
create trigger trg_vault_keyrings_updated_at
  before update on public.vault_keyrings
  for each row execute function public.set_updated_at();

alter table public.vault_keyrings enable row level security;

drop policy if exists "Users can view own keyring" on public.vault_keyrings;
create policy "Users can view own keyring"
  on public.vault_keyrings for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own keyring" on public.vault_keyrings;
create policy "Users can insert own keyring"
  on public.vault_keyrings for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own keyring" on public.vault_keyrings;
create policy "Users can update own keyring"
  on public.vault_keyrings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own keyring" on public.vault_keyrings;
create policy "Users can delete own keyring"
  on public.vault_keyrings for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 2. vault_folders: Standing Order 11 tree + custom user folders
--    Folder names & acronyms are encrypted client-side with AES-GCM.
-- ============================================================================
create table if not exists public.vault_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  parent_id uuid references public.vault_folders (id) on delete cascade,
  section text not null check (section in ('I', 'II', 'III', 'IV')),
  code text not null,
  encrypted_name text not null,
  name_iv text not null,
  encrypted_acronym text,
  acronym_iv text,
  is_custom boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_vault_folders_user_parent
  on public.vault_folders (user_id, parent_id);

create index if not exists idx_vault_folders_user_sort
  on public.vault_folders (user_id, sort_order);

drop trigger if exists trg_vault_folders_updated_at on public.vault_folders;
create trigger trg_vault_folders_updated_at
  before update on public.vault_folders
  for each row execute function public.set_updated_at();

alter table public.vault_folders enable row level security;

drop policy if exists "Users can view own folders" on public.vault_folders;
create policy "Users can view own folders"
  on public.vault_folders for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own folders" on public.vault_folders;
create policy "Users can insert own folders"
  on public.vault_folders for insert
  with check (
    auth.uid() = user_id
    and (
      parent_id is null
      or exists (
        select 1 from public.vault_folders p
        where p.id = parent_id and p.user_id = auth.uid()
      )
    )
  );

drop policy if exists "Users can update own folders" on public.vault_folders;
create policy "Users can update own folders"
  on public.vault_folders for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own folders" on public.vault_folders;
create policy "Users can delete own folders"
  on public.vault_folders for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 3. vault_records: Encrypted documents (Storage refs) & Proforma notes
-- ============================================================================
create table if not exists public.vault_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  folder_id uuid not null references public.vault_folders (id) on delete cascade,
  kind text not null check (kind in ('document', 'proforma')),
  proforma_part text check (
    proforma_part is null
    or proforma_part in (
      'part-1-background',
      'part-2-office-bearers',
      'part-3-leader-dossiers',
      'part-4-running-notes'
    )
  ),
  encrypted_title text not null,
  title_iv text not null,
  encrypted_body text,
  body_iv text,
  storage_path text,
  file_iv text,
  mime_type text not null,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_vault_records_user_folder
  on public.vault_records (user_id, folder_id);

drop trigger if exists trg_vault_records_updated_at on public.vault_records;
create trigger trg_vault_records_updated_at
  before update on public.vault_records
  for each row execute function public.set_updated_at();

alter table public.vault_records enable row level security;

drop policy if exists "Users can view own records" on public.vault_records;
create policy "Users can view own records"
  on public.vault_records for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own records" on public.vault_records;
create policy "Users can insert own records"
  on public.vault_records for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.vault_folders f
      where f.id = folder_id and f.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update own records" on public.vault_records;
create policy "Users can update own records"
  on public.vault_records for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own records" on public.vault_records;
create policy "Users can delete own records"
  on public.vault_records for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 4. Private Storage Bucket: vault-files
--    Stores encrypted binary blobs at path: <user_id>/<record_id>.enc
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vault-files',
  'vault-files',
  false,
  52428800,
  array['application/octet-stream']
)
on conflict (id) do update
set public = false,
    file_size_limit = 52428800;

drop policy if exists "Users can read own encrypted vault files" on storage.objects;
create policy "Users can read own encrypted vault files"
  on storage.objects for select
  using (
    bucket_id = 'vault-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can upload own encrypted vault files" on storage.objects;
create policy "Users can upload own encrypted vault files"
  on storage.objects for insert
  with check (
    bucket_id = 'vault-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can update own encrypted vault files" on storage.objects;
create policy "Users can update own encrypted vault files"
  on storage.objects for update
  using (
    bucket_id = 'vault-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'vault-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can delete own encrypted vault files" on storage.objects;
create policy "Users can delete own encrypted vault files"
  on storage.objects for delete
  using (
    bucket_id = 'vault-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
