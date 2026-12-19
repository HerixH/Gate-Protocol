-- Attendee identity bound to email and Stellar wallet.
-- Reconnecting the same wallet restores name and email after sign-out.

create table if not exists public.attendee_profiles (
  email text primary key,
  name text not null default '',
  wallet text,
  updated_at timestamptz not null default now()
);

create unique index if not exists attendee_profiles_wallet_uidx
  on public.attendee_profiles (wallet)
  where wallet is not null;

alter table public.attendee_profiles enable row level security;

drop policy if exists "Service role manages attendee_profiles" on public.attendee_profiles;
create policy "Service role manages attendee_profiles"
  on public.attendee_profiles for all using (true) with check (true);

comment on table public.attendee_profiles is 'Saved attendee name and email, bound to a Stellar wallet when connected.';

notify pgrst, 'reload schema';
