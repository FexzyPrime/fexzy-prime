import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://prime.fexzy.me",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

export function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowedOrigin = ALLOWED_ORIGINS.has(origin)
    ? origin
    : "https://prime.fexzy.me";

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Vary": "Origin",
  };
}

export function jsonResponse(
  req: Request,
  body: unknown,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...getCorsHeaders(req),
      "Content-Type": "application/json",
    },
  });
}

export interface AuthContext {
  supabase: SupabaseClient;
  userId: string;
}

/**
 * Verifies the caller is Fexzy's single locked account and returns an RLS-scoped client.
 */
export async function requireFexzy(req: Request): Promise<AuthContext> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const expectedUid = Deno.env.get("FEXZY_USER_ID");

  if (!supabaseUrl || !supabaseAnonKey || !expectedUid) {
    throw new HttpError(500, "Server environment not configured.");
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new HttpError(401, "Missing Bearer token.");
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) {
    throw new HttpError(401, "Invalid or expired session.");
  }

  if (data.user.id !== expectedUid) {
    throw new HttpError(403, "Forbidden: unauthorized identity.");
  }

  return { supabase, userId: data.user.id };
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Strips high-risk secrets before anything is written to episodic memory or core facts.
 */
export function redactSecrets(input: string): string {
  return input
    // Anthropic, OpenAI, Stripe, GitHub, AWS-style tokens
    .replace(/\b(sk-ant-[A-Za-z0-9\-_]{16,}|sk-[A-Za-z0-9\-_]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})\b/g, "[REDACTED_API_KEY]")
    // JWTs
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "[REDACTED_JWT]")
    // 13-19 digit payment card sequences
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, (match) => {
      const digits = match.replace(/\D/g, "");
      return digits.length >= 13 && digits.length <= 19 ? "[REDACTED_CARD]" : match;
    })
    // Explicit password / pin / otp / cvv assignments
    .replace(/\b(password|passwd|pin|otp|cvv|secret|token)\s*[:=]\s*\S+/gi, "$1: [REDACTED]");
}

/**
 * Verified Anthropic Claude 5.5 pricing per 1,000,000 tokens (USD).
 */
export const CLAUDE_MODELS = {
  haiku: "claude-haiku-5-5",
  sonnet: "claude-sonnet-5-5",
  opus: "claude-opus-5-5",
} as const;

export type ModelTier = keyof typeof CLAUDE_MODELS;

interface PricingRates {
  input: number;
  output: number;
  cacheWrite5m: number;
  cacheRead: number;
}

const MODEL_PRICING: Record<string, PricingRates> = {
  "claude-haiku-5-5": {
    input: 0.10,
    output: 0.50,
    cacheWrite5m: 0.125,
    cacheRead: 0.01,
  },
  "claude-sonnet-5-5": {
    input: 2.00,
    output: 10.00,
    cacheWrite5m: 2.50,
    cacheRead: 0.10,
  },
  "claude-opus-5-5": {
    input: 4.00,
    output: 20.00,
    cacheWrite5m: 5.00,
    cacheRead: 0.20,
  },
};

export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}

export function calculateCostUsd(model: string, usage: TokenUsage): number {
  const rates = MODEL_PRICING[model] ?? MODEL_PRICING["claude-sonnet-5-5"];
  const inputTokens = usage.input_tokens ?? 0;
  const outputTokens = usage.output_tokens ?? 0;
  const cacheWrite = usage.cache_creation_input_tokens ?? 0;
  const cacheRead = usage.cache_read_input_tokens ?? 0;

  // Haiku 5.5 long-prompt tier over 100k tokens
  const isHaikuLong = model === "claude-haiku-5-5" &&
    (inputTokens + cacheWrite + cacheRead) > 100_000;
  const multiplier = isHaikuLong ? 5 : 1;

  const cost =
    (inputTokens * rates.input * multiplier +
      outputTokens * rates.output * multiplier +
      cacheWrite * rates.cacheWrite5m * multiplier +
      cacheRead * rates.cacheRead * multiplier) /
    1_000_000;

  return Number(cost.toFixed(6));
}

export interface SpendStatus {
  month_usd: number;
  month_ngn: number;
  cap_usd: number;
  percent_used: number;
}

/**
 * Hard-blocks AI calls if the current month's spend reaches 100% of budget_config.monthly_cap_usd.
 */
export async function enforceMonthlyBudget(
  supabase: SupabaseClient,
): Promise<SpendStatus> {
  const { data, error } = await supabase.rpc("get_current_month_spend");
  if (error || !data || data.length === 0) {
    throw new HttpError(500, "Failed to verify monthly budget status.");
  }

  const status = data[0] as SpendStatus;
  if (Number(status.month_usd) >= Number(status.cap_usd)) {
    throw new HttpError(
      429,
      `Monthly AI cap reached ($${status.month_usd} / $${status.cap_usd} — ₦${status.month_ngn}). Raise cap in Budget settings to continue.`,
    );
  }
  return status;
}