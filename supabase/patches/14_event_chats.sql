-- Attendee chats with event hosts, plus platform support.
-- Host threads stay private until an attendee or host escalates them.

create table if not exists public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('host', 'platform')),
  event_id text,
  attendee_email text not null,
  attendee_name text not null default '',
  status text not null default 'open' check (status in ('open', 'escalated', 'resolved')),
  escalated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chat_threads_host_event_chk check (
    (kind = 'host' and event_id is not null) or (kind = 'platform')
  )
);

create unique index if not exists chat_threads_host_uidx
  on public.chat_threads (lower(event_id), lower(attendee_email))
  where kind = 'host';

create unique index if not exists chat_threads_platform_uidx
  on public.chat_threads (lower(attendee_email))
  where kind = 'platform' and event_id is null;

create index if not exists chat_threads_event_idx on public.chat_threads (event_id);
create index if not exists chat_threads_status_idx on public.chat_threads (status);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  sender_role text not null check (sender_role in ('attendee', 'host', 'platform')),
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_thread_idx
  on public.chat_messages (thread_id, created_at);

alter table public.chat_threads enable row level security;
alter table public.chat_messages enable row level security;

drop policy if exists "Service role manages chat_threads" on public.chat_threads;
create policy "Service role manages chat_threads"
  on public.chat_threads for all using (true) with check (true);

drop policy if exists "Service role manages chat_messages" on public.chat_messages;
create policy "Service role manages chat_messages"
  on public.chat_messages for all using (true) with check (true);

comment on table public.chat_threads is 'Host chats are private to the attendee and event owner until escalated. Platform chats go to the platform owner.';
comment on table public.chat_messages is 'Messages for host or platform chat threads.';

notify pgrst, 'reload schema';
