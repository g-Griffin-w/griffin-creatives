-- One row per email thread that said yes, so nobody is ever sent the payment email twice.
create table if not exists public.yes_replies (
  thread_id   text primary key,
  message_id  text,
  email       text,
  product_key text,
  status      text not null,
  created_at  timestamptz not null default now()
);
alter table public.yes_replies enable row level security; -- server only

-- Check the inbox every 5 minutes.
create extension if not exists pg_cron;
select cron.schedule('yes-replies', '*/5 * * * *',
  $$select net.http_post(url := 'https://www.griffincreativelab.com/api/yes-replies', timeout_milliseconds := 60000)$$);
