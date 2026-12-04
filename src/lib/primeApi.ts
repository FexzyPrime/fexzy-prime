import { supabase } from './supabase';
import type { ChatMode, ModelTier, WritingChannel } from '../types/prime';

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
  onMeta?: (meta: {
    conversation_id: string;
    model_used: string;
    laptop_online: boolean;
  }) => void;
  onDelta: (chunk: string) => void;
  onDone?: (done: {
    conversation_id: string;
    message_id?: string;
    model_used: string;
    cost_usd: number;
  }) => void;
}

export async function streamPrimeChat(params: StreamChatParams): Promise<void> {
  const headers = await getAuthHeaders();

  const body: Record<string, unknown> = {
    message: params.message,
    mode: params.mode,
    channel: params.channel,
    stream: true,
  };
  if (params.conversation_id) body.conversation_id = params.conversation_id;
  if (params.model_tier !== 'auto') body.model_tier = params.model_tier;

  const res = await fetch(`${SUPABASE_URL}/functions/v1/prime-chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    let errMsg = `Edge Function error (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.error) errMsg = errJson.error;
    } catch {
      if (res.status === 404) {
        errMsg =
          'prime-chat Edge Function is not deployed yet. Deploy Milestone 1.2 functions and add your Anthropic API key in Supabase to start chatting.';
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

    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() ?? '';

    for (const block of blocks) {
      let eventName = 'message';
      const dataLines: string[] = [];

      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim());
        }
      }

      if (dataLines.length === 0) continue;
      const rawData = dataLines.join('\n');
      if (rawData === '[DONE]') continue;

      const parsed = JSON.parse(rawData);

      if (eventName === 'meta' && params.onMeta) {
        params.onMeta(parsed);
      } else if (eventName === 'delta' && parsed.text) {
        params.onDelta(parsed.text);
      } else if (eventName === 'done' && params.onDone) {
        params.onDone(parsed);
      } else if (eventName === 'error') {
        throw new Error(parsed.message ?? 'Prime stream failed.');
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
          'prime-memory Edge Function is not deployed yet (needed for vector embeddings on Episodic Memories & Style Samples).';
      }
    }
    throw new Error(errMsg);
  }

  return res.json();
} 