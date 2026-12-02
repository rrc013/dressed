-- Dressed — Phase 1 schema
-- Run this whole file once in Supabase: SQL Editor → New query → paste → Run.

-- ---------- Profiles (people in the household, all under one login) ----------
create table if not exists public.profiles (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name        text not null,
  color       text not null default '#7c5cff',
  created_at  timestamptz not null default now()
);

-- ---------- Clothing items ----------
create table if not exists public.items (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references auth.users(id) on delete cascade default auth.uid(),
  profile_id    uuid not null references public.profiles(id) on delete cascade,
  name          text not null,
  category      text not null check (category in
                  ('top','bottom','dress','outerwear','shoes','accessory','activewear','sleepwear','swimwear')),
  subcategory   text,                       -- e.g. "polo", "chinos", "loafers"
  colors        text[] not null default '{}',
  pattern       text not null default 'solid', -- solid, striped, plaid, floral, graphic, check, print, other
  formality     smallint not null default 2 check (formality between 1 and 5),  -- 1 lounge … 5 black tie
  warmth        smallint not null default 3 check (warmth between 1 and 5),     -- 1 very light … 5 very warm
  seasons       text[] not null default '{spring,summer,fall,winter}',
  occasions     text[] not null default '{}',  -- work, casual, date, church, workout, formal, outdoor
  brand         text,
  price         numeric(10,2),
  purchased_on  date,
  status        text not null default 'clean' check (status in ('clean','laundry','stored')),
  photo_path    text,
  notes         text,
  times_worn    integer not null default 0,
  last_worn     date,
  created_at    timestamptz not null default now()
);
create index if not exists items_profile_idx on public.items(profile_id);

-- ---------- Wear log (used by Phase 2 recommendations + Phase 3 insights) ----------
create table if not exists public.wear_log (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  item_ids    uuid[] not null,
  worn_on     date not null default current_date,
  occasion    text,
  created_at  timestamptz not null default now()
);

-- ---------- Outfit feedback (Phase 2) ----------
create table if not exists public.outfit_feedback (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  item_ids    uuid[] not null,
  verdict     text not null check (verdict in ('love','not_today','never')),
  context     jsonb not null default '{}',  -- occasion, weather, whether it was a wildcard
  created_at  timestamptz not null default now()
);

-- ---------- Row-level security: each login sees only its own household ----------
alter table public.profiles        enable row level security;
alter table public.items           enable row level security;
alter table public.wear_log        enable row level security;
alter table public.outfit_feedback enable row level security;

do $$
declare t text;
begin
  foreach t in array array['profiles','items','wear_log','outfit_feedback'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all
         using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;

-- ---------- Photo storage (private bucket, one folder per login) ----------
insert into storage.buckets (id, name, public)
values ('closet', 'closet', false)
on conflict (id) do nothing;

drop policy if exists "closet own folder" on storage.objects;
create policy "closet own folder" on storage.objects for all
  using      (bucket_id = 'closet' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'closet' and (storage.foldername(name))[1] = auth.uid()::text);
