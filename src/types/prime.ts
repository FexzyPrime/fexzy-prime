export type ChatMode =
  | 'general'
  | 'study'
  | 'coding'
  | 'marketing'
  | 'brainstorm'
  | 'video'
  | 'inbox'
  | 'self_improve';

export type WritingChannel =
  | 'general'
  | 'whatsapp_personal'
  | 'whatsapp_business'
  | 'gmail'
  | 'marketing';

export type ModelTier =
  | 'auto'
  | 'claude-haiku-5-5'
  | 'claude-sonnet-5-5'
  | 'claude-opus-5-5'
  | 'gemini-4-hydrogen'
  | 'gemini-4-neon'
  | 'gemini-4-carbon';

export type AvatarState = 'idle' | 'listening' | 'thinking' | 'speaking';

export type NeonAccent = 'aurora' | 'violet' | 'emerald' | 'crimson' | 'solar';

export interface PrimeThemeConfig {
  theme: 'dark' | 'light';
  accent: NeonAccent;
}

export interface PrimeIllustration {
  id: string;
  title: string;
  caption?: string;
  svg: string;
}

export interface PrimeStreamMeta {
  conversation_id: string;
  model_used: string;
  provider?: string;
  laptop_online: boolean;
  mode?: ChatMode;
  mode_changed?: boolean;
  previous_model?: string | null;
  model_changed?: boolean;
  failover_used?: boolean;
  failover_reason?: string | null;
  thinking_enabled?: boolean;
}

export interface PrimeStreamDone {
  conversation_id: string;
  message_id?: string;
  model_used: string;
  mode?: ChatMode;
  failover_used?: boolean;
  cost_usd: number;
}

export interface Conversation {
  id: string;
  title: string;
  mode: ChatMode;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  thinking?: string | null;
  model_used?: string | null;
  provider?: string | null;
  mode_used?: ChatMode | null;
  model_changed?: boolean;
  failover_used?: boolean;
  failover_reason?: string | null;
  tokens_in?: number;
  tokens_out?: number;
  cache_read_tokens?: number;
  cost_usd?: number;
  created_at: string;
}

export interface CoreFact {
  id: string;
  category:
    | 'identity'
    | 'business'
    | 'preference'
    | 'contact'
    | 'rule'
    | 'marketing'
    | 'anti_pattern';
  fact_key: string;
  fact_value: string;
  source_type: 'direct_user' | 'verified_edit' | 'system_seed';
  confidence: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EpisodicMemory {
  id: string;
  summary: string;
  category:
    | 'general'
    | 'marketing'
    | 'project'
    | 'client'
    | 'decision'
    | 'preference'
    | 'inbox';
  source_type: 'direct_user' | 'session_summary' | 'unverified_external';
  confidence: number;
  is_pinned: boolean;
  expires_at: string | null;
  created_at: string;
  similarity?: number;
}

export interface StyleSample {
  id: string;
  channel: WritingChannel;
  recipient_type: 'lead' | 'customer' | 'friend' | 'vendor' | 'audience' | 'general';
  context_prompt: string;
  fexzy_reply: string;
  created_at: string;
}

export interface ApprovalItem {
  id: string;
  action_type:
    | 'whatsapp_personal_send'
    | 'whatsapp_business_send'
    | 'email_send'
    | 'web_deploy'
    | 'code_pr'
    | 'fact_update'
    | 'tool_install'
    | 'shell_command';
  risk_level: 'low' | 'medium' | 'high';
  title: string;
  payload: Record<string, unknown>;
  diff_preview: string | null;
  status: 'pending' | 'approved' | 'edited_and_approved' | 'rejected' | 'expired';
  user_edited_payload: Record<string, unknown> | null;
  created_at: string;
  resolved_at: string | null;
}

export interface DeviceStatus {
  device_id: string;
  device_name: string;
  is_online: boolean;
  remote_mode: 'live_control' | 'queue_only';
  safe_mode: boolean;
  current_git_tag: string;
  last_heartbeat_at: string | null;
  metadata: Record<string, unknown>;
  updated_at: string;
}

export interface TaskQueueItem {
  id: string;
  device_id: string;
  task_type:
    | 'web_build'
    | 'video_edit'
    | 'capcut_edit'
    | 'whatsapp_check'
    | 'gmail_check'
    | 'self_improve'
    | 'custom';
  instruction: string;
  payload: Record<string, unknown>;
  status: 'queued' | 'awaiting_approval' | 'running' | 'completed' | 'failed' | 'cancelled';
  result: Record<string, unknown> | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface ChangelogEntry {
  id: string;
  git_branch: string;
  git_commit: string | null;
  title: string;
  what_changed: string;
  why_changed: string;
  expected_gain: string;
  test_summary: Record<string, unknown>;
  status: 'proposed' | 'deployed' | 'rolled_back' | 'rejected';
  created_at: string;
  deployed_at: string | null;
}

export interface SpendSummary {
  month_usd: number;
  month_ngn: number;
  cap_usd: number;
  percent_used: number;
}

export interface BudgetConfig {
  id: number;
  monthly_cap_usd: number;
  fx_rate_ngn_per_usd: number;
  updated_at: string;
}

export interface ApiUsageLog {
  id: string;
  provider: string;
  model: string;
  task_category: string;
  tokens_in: number;
  tokens_out: number;
  cache_read_tokens: number;
  cost_usd: number;
  created_at: string;
}