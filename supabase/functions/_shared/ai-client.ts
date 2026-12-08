import { AI_MODELS, type ModelTier, type TokenUsage } from "./core-guard.ts";

// Built-in Supabase Edge Runtime ONNX embedding model (384-dim, $0 cost)
// @ts-ignore Supabase.ai is injected by the Edge Runtime
const embedSession = new Supabase.ai.Session("gte-small");

export async function generateEmbedding(text: string): Promise<number[]> {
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

export interface SelectedEngine {
  provider: "google" | "anthropic";
  model: string;
  displayName: string;
}

/**
 * Study Mode -> Google Gemini.
 * Building, Marketing & Brainstorming -> Claude Sonnet 5.5.
 * General -> Auto-routes between Claude Haiku 5.5 and Sonnet 5.5.
 */
export function chooseModel(
  mode: string,
  userMessage: string,
  requestedTier?: ModelTier,
): SelectedEngine {
  if (requestedTier === "gemini" || mode === "study") {
    return {
      provider: "google",
      model: AI_MODELS.gemini,
      displayName: "Google Gemini 2.5 Flash",
    };
  }

  if (requestedTier && AI_MODELS[requestedTier]) {
    const m = AI_MODELS[requestedTier];
    return {
      provider: "anthropic",
      model: m,
      displayName:
        requestedTier === "opus"
          ? "Claude Opus 5.5"
          : requestedTier === "sonnet"
          ? "Claude Sonnet 5.5"
          : "Claude Haiku 5.5",
    };
  }

  if (["coding", "marketing", "brainstorm", "video", "self_improve"].includes(mode)) {
    return {
      provider: "anthropic",
      model: AI_MODELS.sonnet,
      displayName: "Claude Sonnet 5.5",
    };
  }

  const complexPattern =
    /\b(strategy|campaign|funnel|sql|react|typescript|architecture|script|capcut|analyze|plan|audit|email|whatsapp|write|draft|brainstorm|idea)\b/i;

  if (userMessage.length > 260 || complexPattern.test(userMessage)) {
    return {
      provider: "anthropic",
      model: AI_MODELS.sonnet,
      displayName: "Claude Sonnet 5.5",
    };
  }

  return {
    provider: "anthropic",
    model: AI_MODELS.haiku,
    displayName: "Claude Haiku 5.5",
  };
}

export interface AnthropicSystemBlock {
  type: "text";
  text: string;
  cache_control?: { type: "ephemeral" };
}

export interface ChatTurnMessage {
  role: "user" | "assistant";
  content: string;
}

export interface CallModelOptions {
  model: string;
  system: AnthropicSystemBlock[];
  messages: ChatTurnMessage[];
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
}

export async function callAnthropicRaw(opts: CallModelOptions): Promise<Response> {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY secret is not set in Supabase.");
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
      temperature: opts.temperature ?? 0.55,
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
  opts: Omit<CallModelOptions, "stream">,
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

export async function callGeminiRaw(opts: CallModelOptions): Promise<Response> {
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY secret is not set in Supabase. Create a free key at aistudio.google.com/apikey and add it via 'npx supabase secrets set GEMINI_API_KEY=your-key'.",
    );
  }

  const systemText = opts.system.map((b) => b.text).join("\n\n");
  const contents = opts.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const endpoint = opts.stream
    ? `https://generativelanguage.googleapis.com/v1beta/models/${opts.model}:streamGenerateContent?alt=sse&key=${apiKey}`
    : `https://generativelanguage.googleapis.com/v1beta/models/${opts.model}:generateContent?key=${apiKey}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemText }],
      },
      contents,
      generationConfig: {
        maxOutputTokens: opts.maxTokens ?? 3072,
        temperature: opts.temperature ?? 0.45,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
  }

  return res;
}

export async function callGeminiJson(
  opts: Omit<CallModelOptions, "stream">,
): Promise<{ text: string; usage: TokenUsage }> {
  const res = await callGeminiRaw({ ...opts, stream: false });
  const data = await res.json();
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const text = parts.map((p: { text?: string }) => p.text ?? "").join("");
  const meta = data.usageMetadata ?? {};

  return {
    text,
    usage: {
      input_tokens: meta.promptTokenCount ?? 0,
      output_tokens: meta.candidatesTokenCount ?? 0,
    },
  };
}