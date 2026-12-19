create table if not exists event_notifications (
    id uuid primary key default gen_random_uuid(),
    event_id text not null,
    attendee_email text not null,
    title text not null,
    body text not null,
    read_at timestamptz,
    created_at timestamptz not null default now()
);

create index if not exists event_notifications_email_idx
    on event_notifications (attendee_email, created_at desc);
