-- ============================================================================
-- FEXZY PRIME — PRODUCTION DATABASE SCHEMA (PHASE 1)
-- Protected Core File: core/database/001_init_fexzy_prime.sql
-- ============================================================================

create extension if not exists vector;
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. SINGLE-USER IDENTITY LOCK (FAIL-CLOSED BY DEFAULT)
-- Replace the placeholder UUID in Step 3 after creating your sole user account.
-- ----------------------------------------------------------------------------
create or replace function public.is_fexzy()
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid;
$$;

-- Helper trigger to auto-update updated_at timestamps
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. CONVERSATIONS & TIER-1 SHORT-TERM MEMORY (MESSAGES)
-- ----------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'New Session',
  mode text not null default 'general'
    check (mode in ('general', 'marketing', 'coding', 'video', 'inbox', 'self_improve')),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_conversations_updated_at
  before update on public.conversations
  for each row execute function public.touch_updated_at();

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  model_used text,
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  cache_read_tokens integer not null default 0,
  cost_usd numeric(10, 6) not null default 0,
  expires_at timestamptz, -- Set for 24h ephemeral working notes; NULL for normal chat logs
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_conversation_created
  on public.messages (conversation_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 3. TIER-3 CORE FACTS ABOUT FEXZY (PROTECTED FROM UNTRUSTED SOURCES)
-- ----------------------------------------------------------------------------
create table if not exists public.core_facts (
  id uuid primary key default gen_random_uuid(),
  category text not null
    check (category in ('identity', 'business', 'preference', 'contact', 'rule', 'marketing', 'anti_pattern')),
  fact_key text not null,
  fact_value text not null,
  -- Hard DB rule: untrusted external messages/webpages can NEVER write Core Facts
  source_type text not null default 'direct_user'
    check (source_type in ('direct_user', 'verified_edit', 'system_seed')),
  confidence real not null default 1.0 check (confidence >= 0 and confidence <= 1),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category, fact_key)
);

create trigger trg_core_facts_updated_at
  before update on public.core_facts
  for each row execute function public.touch_updated_at();

-- ----------------------------------------------------------------------------
-- 4. TIER-2 LONG-TERM EPISODIC MEMORY (384-DIM PGVECTOR)
-- ----------------------------------------------------------------------------
create table if not exists public.episodic_memories (
  id uuid primary key default gen_random_uuid(),
  summary text not null,
  category text not null default 'general'
    check (category in ('general', 'marketing', 'project', 'client', 'decision', 'preference', 'inbox')),
  source_type text not null default 'session_summary'
    check (source_type in ('direct_user', 'session_summary', 'unverified_external')),
  confidence real not null default 0.85 check (confidence >= 0 and confidence <= 1),
  embedding vector(384) not null,
  is_pinned boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_episodic_memories_embedding
  on public.episodic_memories
  using hnsw (embedding vector_cosine_ops);

-- ----------------------------------------------------------------------------
-- 5. FEW-SHOT WRITING & STYLE BANK (384-DIM PGVECTOR)
-- ----------------------------------------------------------------------------
create table if not exists public.style_samples (
  id uuid primary key default gen_random_uuid(),
  channel text not null
    check (channel in ('whatsapp_personal', 'whatsapp_business', 'gmail', 'marketing', 'general')),
  recipient_type text not null default 'general'
    check (recipient_type in ('lead', 'customer', 'friend', 'vendor', 'audience', 'general')),
  context_prompt text not null,
  fexzy_reply text not null,
  embedding vector(384) not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_style_samples_embedding
  on public.style_samples
  using hnsw (embedding vector_cosine_ops);

-- ----------------------------------------------------------------------------
-- 6. APPROVAL QUEUE (DRAFTS, DEPLOYS, FACT UPDATES, SELF-IMPROVEMENT PRs)
-- ----------------------------------------------------------------------------
create table if not exists public.approval_queue (
  id uuid primary key default gen_random_uuid(),
  action_type text not null
    check (action_type in (
      'whatsapp_personal_send', 'whatsapp_business_send', 'email_send',
      'web_deploy', 'code_pr', 'fact_update', 'tool_install', 'shell_command'
    )),
  risk_level text not null default 'medium'
    check (risk_level in ('low', 'medium', 'high')),
  title text not null,
  payload jsonb not null default '{}'::jsonb,
  diff_preview text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'edited_and_approved', 'rejected', 'expired')),
  user_edited_payload jsonb,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists idx_approval_queue_status
  on public.approval_queue (status, created_at desc);

-- ----------------------------------------------------------------------------
-- 7. WINDOWS 11 LAPTOP PRESENCE & OFFLINE TASK QUEUE
-- ----------------------------------------------------------------------------
create table if not exists public.device_status (
  device_id text primary key,
  device_name text not null default 'FEXZY',
  is_online boolean not null default false,
  remote_mode text not null default 'queue_only'
    check (remote_mode in ('live_control', 'queue_only')),
  safe_mode boolean not null default false,
  current_git_tag text not null default 'v0.1.0',
  last_heartbeat_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create trigger trg_device_status_updated_at
  before update on public.device_status
  for each row execute function public.touch_updated_at();

create table if not exists public.task_queue (
  id uuid primary key default gen_random_uuid(),
  device_id text not null default 'fexzy-elitebook' references public.device_status(device_id),
  task_type text not null
    check (task_type in ('web_build', 'video_edit', 'capcut_edit', 'whatsapp_check', 'gmail_check', 'self_improve', 'custom')),
  instruction text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued'
    check (status in ('queued', 'awaiting_approval', 'running', 'completed', 'failed', 'cancelled')),
  result jsonb,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);

-- Seed your HP EliteBook row so presence works immediately
insert into public.device_status (device_id, device_name, is_online, remote_mode)
values ('fexzy-elitebook', 'FEXZY (HP EliteBook x360)', false, 'queue_only')
on conflict (device_id) do nothing;

-- ----------------------------------------------------------------------------
-- 8. SELF-IMPROVEMENT CHANGE LOG
-- ----------------------------------------------------------------------------
create table if not exists public.prime_changelog (
  id uuid primary key default gen_random_uuid(),
  git_branch text not null,
  git_commit text,
  title text not null,
  what_changed text not null,
  why_changed text not null,
  expected_gain text not null,
  test_summary jsonb not null default '{}'::jsonb,
  status text not null default 'proposed'
    check (status in ('proposed', 'deployed', 'rolled_back', 'rejected')),
  created_at timestamptz not null default now(),
  deployed_at timestamptz
);

-- ----------------------------------------------------------------------------
-- 9. API COST & BUDGET TRACKING (ENFORCES ₦50,000 / ~$33 MONTHLY CAP)
-- ----------------------------------------------------------------------------
create table if not exists public.api_usage_logs (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'anthropic',
  model text not null,
  task_category text not null default 'chat',
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  cache_read_tokens integer not null default 0,
  cost_usd numeric(10, 6) not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_api_usage_created_at
  on public.api_usage_logs (created_at desc);

create table if not exists public.budget_config (
  id integer primary key default 1 check (id = 1),
  monthly_cap_usd numeric(10, 2) not null default 28.00, -- Leaves $5/mo for Railway inside ₦50k
  fx_rate_ngn_per_usd numeric(10, 2) not null default 1460.00,
  updated_at timestamptz not null default now()
);

insert into public.budget_config (id, monthly_cap_usd, fx_rate_ngn_per_usd)
values (1, 28.00, 1460.00)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 10. VECTOR RETRIEVAL & SPEND SUMMARY RPC FUNCTIONS
-- ----------------------------------------------------------------------------
create or replace function public.match_episodic_memories(
  query_embedding vector(384),
  match_threshold real default 0.45,
  match_count integer default 6
)
returns table (
  id uuid,
  summary text,
  category text,
  source_type text,
  confidence real,
  similarity real,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    e.id,
    e.summary,
    e.category,
    e.source_type,
    e.confidence,
    (1 - (e.embedding <=> query_embedding))::real as similarity,
    e.created_at
  from public.episodic_memories e
  where (e.expires_at is null or e.expires_at > now())
    and (1 - (e.embedding <=> query_embedding)) >= match_threshold
  order by e.is_pinned desc, e.embedding <=> query_embedding
  limit match_count;
$$;

create or replace function public.match_style_samples(
  query_embedding vector(384),
  target_channel text default null,
  match_count integer default 4
)
returns table (
  id uuid,
  channel text,
  recipient_type text,
  context_prompt text,
  fexzy_reply text,
  similarity real
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    s.id,
    s.channel,
    s.recipient_type,
    s.context_prompt,
    s.fexzy_reply,
    (1 - (s.embedding <=> query_embedding))::real as similarity
  from public.style_samples s
  where (target_channel is null or s.channel = target_channel)
  order by s.embedding <=> query_embedding
  limit match_count;
$$;

create or replace function public.get_current_month_spend()
returns table (
  month_usd numeric,
  month_ngn numeric,
  cap_usd numeric,
  percent_used numeric
)
language sql
stable
security invoker
set search_path = public
as $$
  with usage as (
    select coalesce(sum(cost_usd), 0) as total_usd
    from public.api_usage_logs
    where created_at >= date_trunc('month', now())
  ),
  cfg as (
    select monthly_cap_usd, fx_rate_ngn_per_usd from public.budget_config where id = 1
  )
  select
    round(usage.total_usd, 4) as month_usd,
    round(usage.total_usd * cfg.fx_rate_ngn_per_usd, 2) as month_ngn,
    cfg.monthly_cap_usd as cap_usd,
    round((usage.total_usd / nullif(cfg.monthly_cap_usd, 0)) * 100, 1) as percent_used
  from usage, cfg;
$$;

-- ----------------------------------------------------------------------------
-- 11. STRICT SINGLE-USER ROW LEVEL SECURITY (ALL TABLES LOCKED TO FEXZY ONLY)
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
  tables text[] := array[
    'conversations', 'messages', 'core_facts', 'episodic_memories',
    'style_samples', 'approval_queue', 'device_status', 'task_queue',
    'prime_changelog', 'api_usage_logs', 'budget_config'
  ];
begin
  foreach t in array tables loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('drop policy if exists fexzy_only_all on public.%I;', t);
    execute format(
      'create policy fexzy_only_all on public.%I for all using (public.is_fexzy()) with check (public.is_fexzy());',
      t
    );
  end loop;
end $$;