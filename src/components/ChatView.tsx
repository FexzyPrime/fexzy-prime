import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Send,
  Plus,
  Mic,
  MicOff,
  Sparkles,
  Laptop,
  Trash2,
  AlertCircle,
  MessageSquare,
  SlidersHorizontal,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { streamPrimeChat } from '../lib/primeApi';
import { TextSkeleton } from './ui/Skeleton';
import type {
  ChatMessage,
  ChatMode,
  Conversation,
  DeviceStatus,
  ModelTier,
  WritingChannel,
} from '../types/prime';

const MODES: { id: ChatMode; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'coding', label: 'Web Build' },
  { id: 'video', label: 'Video / CapCut' },
  { id: 'inbox', label: 'Inbox Draft' },
  { id: 'self_improve', label: 'Self-Improve' },
];

const CHANNELS: { id: WritingChannel; label: string }[] = [
  { id: 'general', label: 'Default Tone' },
  { id: 'whatsapp_business', label: 'WA Business' },
  { id: 'whatsapp_personal', label: 'WA Personal' },
  { id: 'gmail', label: 'Gmail' },
  { id: 'marketing', label: 'Marketing Copy' },
];

const TIERS: { id: ModelTier; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'haiku', label: 'Haiku' },
  { id: 'sonnet', label: 'Sonnet' },
  { id: 'opus', label: 'Opus' },
];

interface Props {
  device: DeviceStatus | null;
  onQueueLaptopTask: (instruction: string) => Promise<void>;
}

export function ChatView({ device, onQueueLaptopTask }: Props) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [convsLoading, setConvsLoading] = useState(true);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [msgsLoading, setMsgsLoading] = useState(false);

  const [mode, setMode] = useState<ChatMode>('general');
  const [channel, setChannel] = useState<WritingChannel>('general');
  const [tier, setTier] = useState<ModelTier>('auto');
  const [showOptions, setShowOptions] = useState(false);

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [queuedNotice, setQueuedNotice] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<unknown>(null);

  const loadConversations = async () => {
    setConvsLoading(true);
    const { data } = await supabase
      .from('conversations')
      .select('*')
      .eq('is_archived', false)
      .order('updated_at', { ascending: false })
      .limit(30);

    const list = (data ?? []) as Conversation[];
    setConversations(list);
    setConvsLoading(false);
    return list;
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }

    const loadMessages = async () => {
      setMsgsLoading(true);
      const { data } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', activeConvId)
        .order('created_at', { ascending: true });
      setMessages((data ?? []) as ChatMessage[]);
      setMsgsLoading(false);
    };

    loadMessages();
  }, [activeConvId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, sending]);

  const startNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setError(null);
  };

  const deleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await supabase.from('conversations').delete().eq('id', id);
    if (activeConvId === id) {
      setActiveConvId(null);
      setMessages([]);
    }
    setConversations((prev) => prev.filter((c) => c.id !== id));
  };

  const toggleVoiceDictation = () => {
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError('Voice dictation is not supported in this browser.');
      return;
    }

    if (listening && recognitionRef.current) {
      (recognitionRef.current as { stop: () => void }).stop();
      setListening(false);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SpeechRec as any)();
    rec.lang = 'en-NG';
    rec.interimResults = false;
    rec.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    setError(null);
    setSending(true);
    setInput('');

    const tempUserId = `temp-u-${Date.now()}`;
    const tempAssistantId = `temp-a-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      {
        id: tempUserId,
        conversation_id: activeConvId ?? 'pending',
        role: 'user',
        content: trimmed,
        created_at: new Date().toISOString(),
      },
      {
        id: tempAssistantId,
        conversation_id: activeConvId ?? 'pending',
        role: 'assistant',
        content: '',
        created_at: new Date().toISOString(),
      },
    ]);

    try {
      let resolvedConvId = activeConvId;

      await streamPrimeChat({
        message: trimmed,
        conversation_id: activeConvId ?? undefined,
        mode,
        channel,
        model_tier: tier,
        onMeta: (meta) => {
          resolvedConvId = meta.conversation_id;
          if (!activeConvId) {
            setActiveConvId(meta.conversation_id);
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? { ...m, conversation_id: meta.conversation_id, model_used: meta.model_used }
                : m
            )
          );
        },
        onDelta: (chunk) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId ? { ...m, content: m.content + chunk } : m
            )
          );
        },
        onDone: (done) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? {
                    ...m,
                    id: done.message_id ?? m.id,
                    model_used: done.model_used,
                    cost_usd: done.cost_usd,
                  }
                : m
            )
          );
        },
      });

      if (resolvedConvId) {
        await loadConversations();
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId));
      setError(err instanceof Error ? err.message : 'Unable to reach Prime.');
    } finally {
      setSending(false);
    }
  };

  const handleQuickQueue = async () => {
    const text = input.trim();
    if (!text) return;
    await onQueueLaptopTask(text);
    setInput('');
    setQueuedNotice('Task queued for your HP EliteBook.');
    setTimeout(() => setQueuedNotice(null), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 h-[calc(100vh-140px)] md:h-[calc(100vh-96px)]">
      {/* Sessions List (Desktop Sidebar / Mobile Horizontal Strip) */}
      <div className="lg:col-span-3 flex flex-col rounded-2xl bg-white/75 backdrop-blur-xl border border-black/[0.06] p-3 overflow-hidden">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Sessions
          </span>
          <button
            onClick={startNewChat}
            className="inline-flex items-center gap-1 rounded-lg bg-[#1d1d1f] px-2 py-1 text-[11px] font-medium text-white hover:bg-black/85 transition-colors"
          >
            <Plus className="h-3 w-3" />
            <span>New</span>
          </button>
        </div>

        <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-y-auto pb-1 lg:pb-0">
          {convsLoading ? (
            <div className="space-y-2 py-1">
              <div className="px-2 py-1.5">
                <TextSkeleton width="w-32" />
              </div>
              <div className="px-2 py-1.5">
                <TextSkeleton width="w-24" />
              </div>
            </div>
          ) : conversations.length === 0 ? (
            <p className="text-[11px] text-neutral-400 px-1 py-2">
              No sessions yet. Start talking to Prime.
            </p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => {
                  setActiveConvId(conv.id);
                  setMode(conv.mode);
                }}
                className={`group shrink-0 lg:shrink flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 cursor-pointer transition-colors ${
                  activeConvId === conv.id
                    ? 'bg-[#1d1d1f] text-white'
                    : 'hover:bg-black/[0.04] text-[#1d1d1f]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MessageSquare className="h-3 w-3 shrink-0 opacity-60" />
                  <span className="text-xs font-medium truncate max-w-[150px] lg:max-w-none">
                    {conv.title}
                  </span>
                </div>
                <button
                  onClick={(e) => deleteConversation(conv.id, e)}
                  title="Delete session"
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-white/20 transition-opacity"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Conversation Pane */}
      <div className="lg:col-span-9 flex flex-col rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] overflow-hidden">
        {/* Mode Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] px-3.5 py-2.5">
          <div className="flex items-center gap-1 overflow-x-auto">
            {MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all ${
                  mode === m.id
                    ? 'bg-[#1d1d1f] text-white shadow-sm'
                    : 'text-neutral-600 hover:bg-black/[0.05]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowOptions((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
              showOptions
                ? 'border-[#1d1d1f] bg-[#1d1d1f] text-white'
                : 'border-black/10 bg-white text-neutral-600 hover:bg-neutral-50'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>Tone & Model</span>
          </button>
        </div>

        {/* Collapsible Tone / Tier Bar */}
        {showOptions && (
          <div className="flex flex-wrap items-center gap-3 border-b border-black/[0.06] bg-neutral-50/70 px-3.5 py-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-neutral-500">Channel:</span>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as WritingChannel)}
                className="rounded-md border border-black/10 bg-white px-2 py-1 text-[11px] font-medium text-[#1d1d1f] focus:outline-none"
              >
                {CHANNELS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-medium text-neutral-500">Model:</span>
              <div className="inline-flex rounded-md border border-black/10 bg-white p-0.5">
                {TIERS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTier(t.id)}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      tier === t.id ? 'bg-[#1d1d1f] text-white' : 'text-neutral-600'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Laptop Offline Notice */}
        {device && !device.is_online && (
          <div className="flex items-center justify-between gap-2 bg-neutral-100/80 border-b border-black/[0.05] px-3.5 py-1.5 text-[11px] text-neutral-600">
            <span className="flex items-center gap-1.5">
              <Laptop className="h-3 w-3 text-neutral-400" />
              <span>
                HP EliteBook is currently <strong className="font-semibold">Offline</strong> — cloud chat & strategy active, laptop actions will queue.
              </span>
            </span>
          </div>
        )}

        {/* Messages Feed */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {msgsLoading ? (
            <div className="space-y-3">
              <div className="max-w-xs rounded-2xl bg-neutral-100 px-3.5 py-2.5">
                <TextSkeleton width="w-40" />
              </div>
              <div className="max-w-sm rounded-2xl bg-neutral-100 px-3.5 py-2.5">
                <TextSkeleton width="w-56" />
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <div className="h-9 w-9 rounded-2xl bg-[#1d1d1f] text-white flex items-center justify-center mb-3 shadow-sm">
                <Sparkles className="h-4 w-4" />
              </div>
              <h2 className="text-sm font-semibold text-[#1d1d1f]">Fexzy Prime Ready</h2>
              <p className="mt-1 max-w-sm text-xs text-neutral-500">
                Plan marketing campaigns, draft WhatsApp or Gmail replies in your voice, architect websites, or queue tasks for your Windows 11 laptop.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#1d1d1f] text-white'
                      : 'bg-[#f5f5f7] text-[#1d1d1f] border border-black/[0.05]'
                  }`}
                >
                  {msg.content ? (
                    msg.content
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-neutral-400">
                      <TextSkeleton width="w-24" />
                    </span>
                  )}

                  {msg.role === 'assistant' && msg.model_used && (
                    <div className="mt-2 pt-1.5 border-t border-black/[0.06] flex items-center gap-2 text-[10px] text-neutral-400">
                      <span>{msg.model_used}</span>
                      {typeof msg.cost_usd === 'number' && msg.cost_usd > 0 && (
                        <span>· ${msg.cost_usd.toFixed(4)}</span>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            ))
          )}
        </div>

        {/* Error / Queue Notice */}
        {error && (
          <div className="mx-3.5 mb-2 flex items-start gap-2 rounded-xl bg-red-50 border border-red-200/70 px-3 py-2 text-[11px] text-red-700">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {queuedNotice && (
          <div className="mx-3.5 mb-2 rounded-xl bg-emerald-50 border border-emerald-200/70 px-3 py-2 text-[11px] font-medium text-emerald-800">
            {queuedNotice}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="border-t border-black/[0.06] bg-white/90 px-3 py-2.5 flex items-end gap-2"
        >
          <button
            type="button"
            onClick={toggleVoiceDictation}
            title="Dictate with mic"
            className={`h-8 w-8 shrink-0 rounded-xl flex items-center justify-center border transition-colors ${
              listening
                ? 'bg-red-500 border-red-500 text-white'
                : 'border-black/10 bg-white text-neutral-600 hover:bg-neutral-50'
            }`}
          >
            {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          </button>

          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={`Ask Prime (${mode})...`}
            className="flex-1 resize-none rounded-xl border border-black/10 bg-[#f5f5f7]/70 px-3 py-2 text-xs text-[#1d1d1f] placeholder:text-neutral-400 focus:bg-white focus:border-[#1d1d1f] focus:outline-none max-h-28"
          />

          {device && !device.is_online && input.trim().length > 0 && (
            <button
              type="button"
              onClick={handleQuickQueue}
              title="Queue directly for HP EliteBook"
              className="h-8 shrink-0 rounded-xl border border-black/10 bg-white px-2.5 text-[11px] font-medium text-neutral-700 hover:bg-neutral-50 transition-colors"
            >
              Queue
            </button>
          )}

          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="h-8 w-8 shrink-0 rounded-xl bg-[#1d1d1f] text-white flex items-center justify-center hover:bg-black/85 disabled:opacity-40 transition-all"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}