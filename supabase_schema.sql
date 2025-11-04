create table if not exists public.token_insights (
  id uuid primary key default gen_random_uuid(),
  token_id text not null,
  vs_currency text not null,
  market_data jsonb not null,
  ai_insight jsonb not null,
  created_at timestamp with time zone not null default now()
);

create index if not exists token_insights_token_id_created_at_idx
  on public.token_insights (token_id, created_at desc);


