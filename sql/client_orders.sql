-- One row per purchase. Written by /api/stripe-webhook (lib/client-brain.js).
-- Run once in Supabase before the webhook goes live. Adds a new table; changes nothing that exists.
create table if not exists public.client_orders (
  id                bigint generated always as identity primary key,
  stripe_session_id text        not null unique,   -- stops a Stripe retry creating a second order
  stripe_event_id   text,
  product_key       text        not null,
  product_name      text        not null,
  customer_email    text,
  customer_name     text,
  business_name     text,
  phone             text,
  niche             text,
  amount_total      integer,                       -- cents
  livemode          boolean     not null default true,
  status            text        not null default 'new',
  jobs              jsonb       not null default '[]'::jsonb,  -- what the brain has to get done
  welcome_status    text,                          -- sent | held | test | failed | no_email
  created_at        timestamptz not null default now()
);

-- Row level security on with no policies: only the server's service key can read or write it.
alter table public.client_orders enable row level security;

-- Step 2: what the workers produced (website check, draft report, fact check).
alter table public.client_orders add column if not exists results jsonb;
