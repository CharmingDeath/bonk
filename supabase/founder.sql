-- Bonk!: add the site owner's first post (Subtotal) and pin it to the top of Explore.
--
-- Ran on the live Bonk project on 2026-12-15.
-- When: AFTER schema.sql, and after you've made your own account on the live site
--       (Create account with joshuadsouza069@gmail.com, then confirm the email).
-- How:  Supabase → SQL Editor → paste all of this → Run. Safe to run again: it won't add a second copy.
--
-- Picture: uses img/subtotal.jpg from the live site (https://bonk.joshua-dsouza.com/img/subtotal.jpg).

do $$
declare
  owner uuid;
begin
  select id into owner from auth.users where lower(email) = 'joshuadsouza069@gmail.com';
  if owner is null then
    raise exception 'No account with that email yet. Create your account on the live site first, then run this again.';
  end if;

  -- your profile: links shown next to your ideas (your name stays as you chose it at sign-up)
  update public.profiles
     set github = 'CharmingDeath',
         portfolio = 'https://joshua-dsouza.com/',
         bio = case when bio = '' then 'Building Bonk! and Subtotal.' else bio end,
         is_owner = true  -- shows you as the Founder icon on Top members, outside the ranking
   where id = owner;

  -- the post itself
  if not exists (select 1 from public.ideas where author_id = owner and title like 'Subtotal%') then
    insert into public.ideas (author_id, title, description, tags, emoji, gradient, images)
    values (
      owner,
      'Subtotal: a calm subscription tracker',
      'Subtotal is a minimal subscription tracker, and it’s live at https://subtotal.work' || E'\n\n' ||
      'Add everything you pay for each month or year, each in its own currency, and see what it all really costs: monthly and yearly totals, a breakdown by category, and which payment is coming up next.' || E'\n\n' ||
      'Everyone gets their own private account with email sign-up, so your list is only ever yours. No ads, no bank logins.' || E'\n\n' ||
      'I’d love feedback: what would make you open it every month?',
      array['finance', 'productivity', 'live'],
      '💸',
      array['#b9a6ff', '#8fe3ff'],
      array['https://bonk.joshua-dsouza.com/img/subtotal.jpg']
    );
  end if;

  -- pin it (only the SQL editor can do this; the website can't pin or unpin)
  update public.ideas set pinned = true where author_id = owner and title like 'Subtotal%';

  -- your own like on it (kept for good by the rule below)
  insert into public.likes (idea_id, user_id)
  select id, owner from public.ideas where author_id = owner and title like 'Subtotal%'
  on conflict do nothing;
end $$;

-- An owner's like on their own pinned idea can't be removed through the website.
-- (Deleting the whole idea still works, and the SQL editor can still remove it.)
create or replace function public.keep_pinned_owner_like()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') and exists (
    select 1 from public.ideas i where i.id = old.idea_id and i.pinned and i.author_id = old.user_id
  ) then
    raise exception 'This like is pinned and stays.' using errcode = '42501';
  end if;
  return old;
end $$;
drop trigger if exists keep_pinned_owner_like on public.likes;
create trigger keep_pinned_owner_like before delete on public.likes
  for each row execute function public.keep_pinned_owner_like();
