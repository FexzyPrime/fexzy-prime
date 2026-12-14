import { supabase } from './supabase';
import type {
  ChatMode,
  ModelTier,
  PrimeIllustration,
  PrimeStreamDone,
  PrimeStreamMeta,
  PrimeThemeConfig,
  WritingChannel,
} from '../types/prime';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error('Session expired. Please lock and unlock Fexzy Prime again.');
  }
  return {
    Authorization: `Bearer ${token}`,
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
  };
}

export interface StreamChatParams {
  message: string;
  conversation_id?: string;
  mode: ChatMode;
  channel: WritingChannel;
  model_tier: ModelTier;
  voice_mode?: boolean;
  signal?: AbortSignal;
  onMeta?: (meta: PrimeStreamMeta) => void;
  onThinking?: (chunk: string) => void;
  onUiCommand?: (cmd: Partial<PrimeThemeConfig>) => void;
  onIllustration?: (ill: Omit<PrimeIllustration, 'id'>) => void;
  onDelta: (chunk: string) => void;
  onDone?: (done: PrimeStreamDone) => void;
}

export async function streamPrimeChat(params: StreamChatParams): Promise<void> {
  const headers = await getAuthHeaders();

  const body: Record<string, unknown> = {
    message: params.message,
    mode: params.mode,
    channel: params.channel,
    stream: true,
    voice_mode: Boolean(params.voice_mode),
  };

  if (params.conversation_id) {
    body.conversation_id = params.conversation_id;
  }
  if (params.model_tier !== 'auto') {
    body.model = params.model_tier;
    body.model_tier = params.model_tier;
  }

  const res = await fetch(`${SUPABASE_URL}/functions/v1/prime-chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: params.signal,
  });

  if (!res.ok) {
    let errMsg = `Edge Function error (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.error) errMsg = errJson.error;
    } catch {
      if (res.status === 404) {
        errMsg =
          'prime-chat Edge Function is not deployed yet. Run "npx supabase functions deploy prime-chat".';
      }
    }
    throw new Error(errMsg);
  }

  if (!res.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split(/\r?\n\r?\n/);
    buffer = blocks.pop() ?? '';

    for (const block of blocks) {
      let eventName = 'message';
      const dataLines: string[] = [];

      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim());
        }
      }

      if (dataLines.length === 0) continue;
      const rawData = dataLines.join('\n');
      if (rawData === '[DONE]') continue;

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawData) as Record<string, unknown>;
      } catch {
        continue;
      }

      if (eventName === 'meta' && params.onMeta) {
        params.onMeta(parsed as unknown as PrimeStreamMeta);
      } else if (
        eventName === 'thinking' &&
        typeof parsed.text === 'string' &&
        params.onThinking
      ) {
        params.onThinking(parsed.text);
      } else if (eventName === 'ui_command' && params.onUiCommand) {
        params.onUiCommand(parsed as Partial<PrimeThemeConfig>);
      } else if (
        eventName === 'illustration' &&
        typeof parsed.svg === 'string' &&
        params.onIllustration
      ) {
        params.onIllustration({
          title: typeof parsed.title === 'string' ? parsed.title : 'Live Visual',
          caption: typeof parsed.caption === 'string' ? parsed.caption : undefined,
          svg: parsed.svg,
        });
      } else if (eventName === 'delta' && typeof parsed.text === 'string') {
        params.onDelta(parsed.text);
      } else if (eventName === 'done' && params.onDone) {
        params.onDone(parsed as unknown as PrimeStreamDone);
      } else if (eventName === 'error') {
        const errMessage =
          typeof parsed.message === 'string' ? parsed.message : 'Prime stream failed.';
        throw new Error(errMessage);
      }
    }
  }
}

export async function callMemoryFunction(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  query = '',
  payload?: Record<string, unknown>
) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/prime-memory${query}`, {
    method,
    headers,
    body: payload ? JSON.stringify(payload) : undefined,
  });

  if (!res.ok) {
    let errMsg = `Memory service error (${res.status})`;
    try {
      const j = await res.json();
      if (j?.error) errMsg = j.error;
    } catch {
      if (res.status === 404) {
        errMsg =
          'prime-memory Edge Function is not deployed yet. Run "npx supabase functions deploy prime-memory".';
      }
    }
    throw new Error(errMsg);
  }

  return res.json();
}