import { CLAUDE_MODELS, type ModelTier, type TokenUsage } from "./core-guard.ts";

// Built-in Supabase Edge Runtime ONNX embedding model (384-dim, $0 cost)
// @ts-ignore Supabase.ai is injected by the Edge Runtime
const embedSession = new Supabase.ai.Session("gte-small");

export async function generateEmbedding(text: string): Promise<number[]> {
  // Keep within gte-small's 512-token window (~1,800 chars safe margin)
  const cleaned = text.trim().slice(0, 1800);
  const vector = await embedSession.run(cleaned, {
    mean_pool: true,
    normalize: true,
  });
  return Array.from(vector as number[]);
}

export function toVectorLiteral(vec: number[]): string {
  return `[${vec.join(",")}]`;
}

/**
 * Decides the optimal Claude 5.5 tier to stay well inside ₦50,000/month.
 */
export function chooseModel(
  mode: string,
  userMessage: string,
  requestedTier?: ModelTier,
): string {
  if (requestedTier && CLAUDE_MODELS[requestedTier]) {
    return CLAUDE_MODELS[requestedTier];
  }

  // Deep work modes default to Sonnet 5.5
  if (["marketing", "coding", "video", "self_improve"].includes(mode)) {
    return CLAUDE_MODELS.sonnet;
  }

  // Escalate general chat to Sonnet if message is long or asks for strategy/code/drafting
  const complexPattern =
    /\b(strategy|campaign|funnel|sql|react|typescript|architecture|script|capcut|analyze|plan|audit|email|whatsapp|write|draft)\b/i;

  if (userMessage.length > 260 || complexPattern.test(userMessage)) {
    return CLAUDE_MODELS.sonnet;
  }

  return CLAUDE_MODELS.haiku;
}

export interface AnthropicSystemBlock {
  type: "text";
  text: string;
  cache_control?: { type: "ephemeral" };
}

export interface AnthropicMessage {
  role: "user" | "assistant";
  content: string;
}

export interface CallAnthropicOptions {
  model: string;
  system: AnthropicSystemBlock[];
  messages: AnthropicMessage[];
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
}

export async function callAnthropicRaw(
  opts: CallAnthropicOptions,
): Promise<Response> {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY secret is not set.");
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: opts.model,
      max_tokens: opts.maxTokens ?? 2048,
      temperature: opts.temperature ?? 0.5,
      system: opts.system,
      messages: opts.messages,
      stream: opts.stream ?? false,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Anthropic API error (${res.status}): ${errText}`);
  }

  return res;
}

export async function callAnthropicJson(
  opts: Omit<CallAnthropicOptions, "stream">,
): Promise<{ text: string; usage: TokenUsage }> {
  const res = await callAnthropicRaw({ ...opts, stream: false });
  const data = await res.json();
  const text = (data.content ?? [])
    .filter((b: { type: string }) => b.type === "text")
    .map((b: { text: string }) => b.text)
    .join("");

  return {
    text,
    usage: data.usage ?? { input_tokens: 0, output_tokens: 0 },
  };
}