-- The AI assistant for missed-call text-back: what it may say per business, and the conversation (kept 30 days).
alter table textback_clients add column if not exists ai_enabled boolean not null default false;
alter table textback_clients add column if not exists business_info text;

create table if not exists textback_messages (
  id bigint generated always as identity primary key,
  client_id uuid not null references textback_clients(id) on delete cascade,
  caller_hash text not null,
  direction text not null check (direction in ('in', 'out')),
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists textback_messages_caller on textback_messages (client_id, caller_hash, created_at);
alter table textback_messages enable row level security; -- server key only
