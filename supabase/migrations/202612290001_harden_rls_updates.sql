-- RAO VAULT — Stage 6.5 RLS UPDATE Policy Hardening
-- Ensures UPDATE operations cannot reassign parent_id / folder_id to rows owned by another user.

drop policy if exists "Users can update own folders" on public.vault_folders;
create policy "Users can update own folders"
  on public.vault_folders for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      parent_id is null
      or (
        parent_id <> id
        and exists (
          select 1 from public.vault_folders p
          where p.id = parent_id and p.user_id = auth.uid()
        )
      )
    )
  );

drop policy if exists "Users can update own records" on public.vault_records;
create policy "Users can update own records"
  on public.vault_records for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.vault_folders f
      where f.id = folder_id and f.user_id = auth.uid()
    )
  );
