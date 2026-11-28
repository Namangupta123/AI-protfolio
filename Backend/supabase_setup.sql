-- Idempotent Supabase setup for versioned résumé ingestion.
-- Run this entire file in the Supabase SQL Editor before using /admin.

create extension if not exists vector;

create table if not exists public.resume_versions (
  id uuid primary key,
  original_filename text not null,
  storage_path text unique,
  status text not null default 'processing'
    check (status in ('processing', 'active', 'archived')),
  chunk_count integer not null check (chunk_count > 0),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  activated_at timestamptz
);

create table if not exists public.documents (
  id bigserial primary key,
  resume_version_id uuid not null references public.resume_versions(id) on delete cascade,
  content text not null,
  embedding vector(384) not null
);

alter table public.documents
  add column if not exists resume_version_id uuid
  references public.resume_versions(id) on delete cascade;

-- Preserve chunks created by the original non-versioned setup.
do $$
declare
  legacy_version_id uuid;
  legacy_chunk_count integer;
begin
  select count(*) into legacy_chunk_count
  from public.documents
  where resume_version_id is null;

  if legacy_chunk_count > 0 then
    legacy_version_id := gen_random_uuid();
    update public.resume_versions set is_active = false where is_active;
    insert into public.resume_versions (
      id,
      original_filename,
      status,
      chunk_count,
      is_active,
      activated_at
    ) values (
      legacy_version_id,
      'legacy-knowledge-base.md',
      'active',
      legacy_chunk_count,
      true,
      now()
    );

    update public.documents
    set resume_version_id = legacy_version_id
    where resume_version_id is null;
  end if;
end $$;

alter table public.documents alter column resume_version_id set not null;

create unique index if not exists resume_versions_one_active_idx
  on public.resume_versions ((is_active))
  where is_active;

create index if not exists documents_resume_version_idx
  on public.documents (resume_version_id);

create index if not exists documents_embedding_idx
  on public.documents using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

create or replace function public.activate_resume_version(
  target_version_id uuid
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  expected_chunks integer;
  stored_chunks integer;
begin
  select chunk_count into expected_chunks
  from public.resume_versions
  where id = target_version_id and status = 'processing'
  for update;

  if expected_chunks is null then
    raise exception 'Resume version is missing or cannot be activated';
  end if;

  select count(*) into stored_chunks
  from public.documents
  where resume_version_id = target_version_id;

  if stored_chunks <> expected_chunks then
    raise exception 'Expected % chunks, found %', expected_chunks, stored_chunks;
  end if;

  update public.resume_versions
  set is_active = false, status = 'archived'
  where is_active and id <> target_version_id;

  update public.resume_versions
  set is_active = true, status = 'active', activated_at = now()
  where id = target_version_id;
end;
$$;

create or replace function public.match_documents(
  query_embedding vector(384),
  match_count integer default 3
)
returns table (
  id bigint,
  content text,
  similarity float
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    documents.id,
    documents.content,
    1 - (documents.embedding <=> query_embedding) as similarity
  from public.documents
  join public.resume_versions
    on resume_versions.id = documents.resume_version_id
   and resume_versions.is_active
  order by documents.embedding <=> query_embedding
  limit match_count;
$$;

alter table public.documents enable row level security;
alter table public.resume_versions enable row level security;

revoke all on table public.documents from anon, authenticated;
revoke all on table public.resume_versions from anon, authenticated;
grant all on table public.documents to service_role;
grant all on table public.resume_versions to service_role;
grant usage, select on sequence public.documents_id_seq to service_role;

revoke all on function public.activate_resume_version(uuid)
  from public, anon, authenticated;
revoke all on function public.match_documents(vector, integer)
  from public, anon, authenticated;
grant execute on function public.activate_resume_version(uuid) to service_role;
grant execute on function public.match_documents(vector, integer) to service_role;
