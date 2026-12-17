-- =====================================================================
-- Bonk! database setup
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Safe to run more than once.
--
-- Who can do what (enforced by the database itself, not just the site):
--   everyone, signed in or not : read profiles, ideas, likes, comments
--   signed-in users            : post ideas, like, comment, upload pictures
--   only the owner             : edit/delete their idea, delete their comment,
--                                edit their profile, delete their pictures
-- =====================================================================

-- ---------- helper: every item in a text array matches a pattern ----------
create or replace function public.all_match(arr text[], pattern text)
returns boolean
language sql immutable
set search_path = ''
as $$
  select coalesce(bool_and(x ~ pattern), true) from unnest(arr) as x
$$;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null default '' check (char_length(name) <= 50),
  github      text not null default '' check (github ~ '^[A-Za-z0-9-]{0,39}$'),
  portfolio   text not null default '' check (char_length(portfolio) <= 200 and (portfolio = '' or portfolio ~* '^https?://')),
  bio         text not null default '' check (char_length(bio) <= 160),
  avatar_url  text not null default '' check (avatar_url = '' or avatar_url ~* '^https://'),
  is_owner    boolean not null default false, -- the site owner; set only from the SQL editor (founder.sql)
  created_at  timestamptz not null default now()
);
-- for databases made before "is_owner" existed
alter table public.profiles add column if not exists is_owner boolean not null default false;

-- ---------- ideas ----------
create table if not exists public.ideas (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null default auth.uid()
               constraint ideas_author_id_fkey references public.profiles (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 80),
  description  text not null check (char_length(description) between 1 and 4000),
  tags         text[] not null default '{}' check (cardinality(tags) <= 5 and public.all_match(tags, '^[a-z0-9-]{1,20}$')),
  images       text[] not null default '{}' check (cardinality(images) <= 4 and public.all_match(images, '^https://')),
  emoji        text not null default '💡' check (char_length(emoji) between 1 and 8),
  gradient     text[] not null default '{"#c7b8ff","#ffb3d1"}'
               check (cardinality(gradient) = 2 and public.all_match(gradient, '^#[0-9A-Fa-f]{3,8}$')),
  pinned       boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
-- for databases made before "pinned" existed
alter table public.ideas add column if not exists pinned boolean not null default false;
create index if not exists ideas_created_at_idx on public.ideas (created_at desc);
create index if not exists ideas_author_idx on public.ideas (author_id);
create index if not exists ideas_tags_idx on public.ideas using gin (tags);

-- ---------- likes ----------
create table if not exists public.likes (
  idea_id     uuid not null references public.ideas (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (idea_id, user_id)
);
create index if not exists likes_user_idx on public.likes (user_id);

-- ---------- follows (who follows whom) ----------
create table if not exists public.follows (
  follower_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  followee_id  uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, followee_id),
  constraint follows_not_self check (follower_id <> followee_id)
);
create index if not exists follows_followee_idx on public.follows (followee_id);

-- ---------- comments ----------
create table if not exists public.comments (
  id          uuid primary key default gen_random_uuid(),
  idea_id     uuid not null references public.ideas (id) on delete cascade,
  author_id   uuid not null default auth.uid()
              constraint comments_author_id_fkey references public.profiles (id) on delete cascade,
  text        text not null check (char_length(text) between 1 and 1000),
  created_at  timestamptz not null default now()
);
create index if not exists comments_idea_idx on public.comments (idea_id, created_at);

-- ---------- timestamps can't be faked, authors can't be swapped ----------
create or replace function public.ideas_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
  else
    new.created_at := old.created_at;
    new.author_id  := old.author_id;
  end if;
  -- Only the site owner pins ideas, from the SQL editor (see founder.sql). Changes made through
  -- the website (as a signed-in member) can never pin or unpin anything.
  if current_user in ('authenticated', 'anon') then
    new.pinned := case when tg_op = 'INSERT' then false else old.pinned end;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists ideas_stamp on public.ideas;
create trigger ideas_stamp before insert or update on public.ideas
  for each row execute function public.ideas_stamp();

create or replace function public.created_now()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at := now();
  return new;
end $$;
drop trigger if exists comments_created_now on public.comments;
create trigger comments_created_now before insert on public.comments
  for each row execute function public.created_now();
drop trigger if exists follows_created_now on public.follows;
create trigger follows_created_now before insert on public.follows
  for each row execute function public.created_now();
drop trigger if exists likes_created_now on public.likes;
create trigger likes_created_now before insert on public.likes
  for each row execute function public.created_now();

-- ---------- make a profile automatically when someone signs up (email or GitHub) ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, name, github, avatar_url)
  values (
    new.id,
    left(coalesce(nullif(m ->> 'full_name', ''), nullif(m ->> 'name', ''), nullif(m ->> 'user_name', ''), 'New member'), 50),
    case when coalesce(m ->> 'user_name', '') ~ '^[A-Za-z0-9-]{1,39}$' then m ->> 'user_name' else '' end,
    case when coalesce(m ->> 'avatar_url', '') ~* '^https://' then m ->> 'avatar_url' else '' end
  )
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
-- it only runs as the sign-up trigger; nobody should be able to call it through the API
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------- table permissions ----------
revoke all on public.profiles, public.ideas, public.likes, public.comments, public.follows from anon, authenticated;
grant select on public.profiles, public.ideas, public.likes, public.comments, public.follows to anon, authenticated;
-- following: you only ever add yourself as the follower (follower_id comes from your sign-in)
grant insert (followee_id) on public.follows to authenticated;
grant delete on public.follows to authenticated;
grant insert (id, name, github, avatar_url) on public.profiles to authenticated;
grant update (name, github, portfolio, bio) on public.profiles to authenticated;
grant insert, update, delete on public.ideas to authenticated;
grant insert, delete on public.likes, public.comments to authenticated;

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.ideas    enable row level security;
alter table public.likes    enable row level security;
alter table public.comments enable row level security;
alter table public.follows  enable row level security;

drop policy if exists "follows: anyone can read" on public.follows;
create policy "follows: anyone can read" on public.follows
  for select to anon, authenticated using (true);
drop policy if exists "follows: follow as yourself" on public.follows;
create policy "follows: follow as yourself" on public.follows
  for insert to authenticated with check ((select auth.uid()) = follower_id);
drop policy if exists "follows: unfollow as yourself" on public.follows;
create policy "follows: unfollow as yourself" on public.follows
  for delete to authenticated using ((select auth.uid()) = follower_id);

drop policy if exists "profiles: anyone can read" on public.profiles;
create policy "profiles: anyone can read" on public.profiles
  for select to anon, authenticated using (true);
drop policy if exists "profiles: create your own" on public.profiles;
create policy "profiles: create your own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "profiles: edit your own" on public.profiles;
create policy "profiles: edit your own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "ideas: anyone can read" on public.ideas;
create policy "ideas: anyone can read" on public.ideas
  for select to anon, authenticated using (true);
drop policy if exists "ideas: post as yourself" on public.ideas;
create policy "ideas: post as yourself" on public.ideas
  for insert to authenticated with check ((select auth.uid()) = author_id);
drop policy if exists "ideas: edit your own" on public.ideas;
create policy "ideas: edit your own" on public.ideas
  for update to authenticated using ((select auth.uid()) = author_id) with check ((select auth.uid()) = author_id);
drop policy if exists "ideas: delete your own" on public.ideas;
create policy "ideas: delete your own" on public.ideas
  for delete to authenticated using ((select auth.uid()) = author_id);

drop policy if exists "likes: anyone can read" on public.likes;
create policy "likes: anyone can read" on public.likes
  for select to anon, authenticated using (true);
drop policy if exists "likes: like as yourself" on public.likes;
create policy "likes: like as yourself" on public.likes
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "likes: unlike your own" on public.likes;
create policy "likes: unlike your own" on public.likes
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "comments: anyone can read" on public.comments;
create policy "comments: anyone can read" on public.comments
  for select to anon, authenticated using (true);
drop policy if exists "comments: comment as yourself" on public.comments;
create policy "comments: comment as yourself" on public.comments
  for insert to authenticated with check ((select auth.uid()) = author_id);
drop policy if exists "comments: delete your own" on public.comments;
create policy "comments: delete your own" on public.comments
  for delete to authenticated using ((select auth.uid()) = author_id);

-- ---------- picture storage ----------
-- Public bucket: anyone can view pictures by URL. Each user may only add or delete
-- files inside their own folder (<their user id>/...). Max 3 MB, images only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('idea-images', 'idea-images', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "idea images: upload to your folder" on storage.objects;
create policy "idea images: upload to your folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'idea-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "idea images: see your folder" on storage.objects;
create policy "idea images: see your folder" on storage.objects
  for select to authenticated
  using (bucket_id = 'idea-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "idea images: delete from your folder" on storage.objects;
create policy "idea images: delete from your folder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'idea-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- Top members list ----------
-- Members who have posted or have followers, ranked by followers (or by likes their ideas got).
create or replace function public.top_members(sort_by text default 'followers', max_rows int default 50)
returns table (id uuid, name text, github text, portfolio text, bio text, avatar_url text, created_at timestamptz,
               followers bigint, ideas bigint, likes bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select s.* from (
    select p.id, p.name, p.github, p.portfolio, p.bio, p.avatar_url, p.created_at,
           (select count(*) from public.follows f where f.followee_id = p.id) as followers,
           (select count(*) from public.ideas i where i.author_id = p.id) as ideas,
           (select count(*) from public.likes l join public.ideas i on i.id = l.idea_id where i.author_id = p.id) as likes
      from public.profiles p
     where not p.is_owner  -- the owner shows as the Founder icon instead of in the ranking
  ) s
  where s.ideas > 0 or s.followers > 0
  order by case when sort_by = 'likes' then s.likes else s.followers end desc, s.likes desc, s.ideas desc, s.created_at
  limit least(greatest(coalesce(max_rows, 50), 1), 100);
$$;
revoke all on function public.top_members(text, int) from public;
grant execute on function public.top_members(text, int) to anon, authenticated;

-- ---------- delete your own account ----------
-- The website calls this from Edit profile → Delete account (after removing the member's own pictures,
-- which the database isn't allowed to delete itself). Deleting the sign-in account removes the profile,
-- and with it every idea, like, comment and follow, through the "on delete cascade" links above.
-- The owner's account can't be deleted this way.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Please sign in first.' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = uid and is_owner) then
    raise exception 'The owner account can’t be deleted here.' using errcode = '42501';
  end if;
  delete from auth.users where id = uid;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
