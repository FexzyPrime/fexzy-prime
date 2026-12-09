import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FaMicrophone,
  FaMicrophoneSlash,
  FaPaperPlane,
  FaStop,
  FaBolt,
  FaChevronDown,
  FaCheck,
  FaLightbulb,
  FaMicrochip,
  FaTriangleExclamation,
  FaCircleExclamation,
} from 'react-icons/fa6';
import { supabase } from '../lib/supabase';
import { streamPrimeChat } from '../lib/primeApi';
import { TextSkeleton } from './ui/Skeleton';
import { PrimeAvatar, type AvatarState } from './PrimeAvatar';
import type { ChatMessage, ChatMode, ModelTier } from '../types/prime';

const MODE_LABELS: Record<ChatMode, string> = {
  general: 'General',
  study: 'Study',
  coding: 'Building',
  marketing: 'Marketing',
  brainstorm: 'Brainstorm',
  video: 'Video',
  inbox: 'Inbox',
  self_improve: 'Self-Improve',
};

const MODEL_OPTIONS: { id: ModelTier; label: string; desc: string }[] = [
  { id: 'auto', label: 'Auto', desc: 'Smart mode routing + Claude ↔ Gemini failover' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', desc: 'Build, marketing & reasoning' },
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', desc: 'Deep architecture & self-improve' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', desc: 'Ultra-fast everyday chat' },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon', desc: 'Deep study & hard problem solving' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', desc: 'Fast study & rapid thinking' },
  { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon', desc: 'Maximum Gemini reasoning tier' },
];

function formatModelName(modelId?: string | null): string {
  if (!modelId) return 'Auto';
  if (modelId.includes('opus')) return 'Claude Opus 5.5';
  if (modelId.includes('sonnet')) return 'Claude Sonnet 5.5';
  if (modelId.includes('haiku')) return 'Claude Haiku 5.5';
  if (modelId.includes('carbon')) return 'Gemini 4 Carbon';
  if (modelId.includes('neon')) return 'Gemini 4 Neon';
  if (modelId.includes('hydrogen')) return 'Gemini 4 Hydrogen';
  return modelId;
}

interface Props {
  activeConvId: string | null;
  mode: ChatMode;
  onActiveConvChange: (id: string) => void;
  onModeChange: (mode: ChatMode) => void;
  onActiveModelChange: (label: string) => void;
}

export function ChatView({
  activeConvId,
  mode,
  onActiveConvChange,
  onModeChange,
  onActiveModelChange,
}: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [msgsLoading, setMsgsLoading] = useState(false);

  const [tier, setTier] = useState<ModelTier>('auto');
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [activeEngineName, setActiveEngineName] = useState<string>('Auto');

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [isResponding, setIsResponding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [systemNotice, setSystemNotice] = useState<string | null>(null);
  const [expandedThinking, setExpandedThinking] = useState<Record<string, boolean>>({});

  const [listening, setListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const modelMenuRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const closeOnOutside = (e: MouseEvent) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOnOutside);
    return () => document.removeEventListener('mousedown', closeOnOutside);
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      setSystemNotice(null);
      return;
    }

    let cancelled = false;
    const loadMessages = async () => {
      setMsgsLoading(true);
      const { data } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', activeConvId)
        .order('created_at', { ascending: true });

      if (!cancelled) {
        setMessages((data ?? []) as ChatMessage[]);
        setMsgsLoading(false);
      }
    };

    loadMessages();
    return () => {
      cancelled = true;
    };
  }, [activeConvId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, sending, isResponding]);

  const avatarState: AvatarState = listening
    ? 'listening'
    : isResponding
    ? 'speaking'
    : sending
    ? 'thinking'
    : 'idle';

  const stopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setSending(false);
    setIsResponding(false);
  };

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const SpeechRec =
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError('Voice capture is unavailable in this browser. Try Chrome or Edge.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-NG';
    rec.interimResults = true;
    rec.continuous = false;

    let finalSpoken = '';

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalSpoken += piece;
        } else {
          interim += piece;
        }
      }
      const combined = (finalSpoken + ' ' + interim).trim();
      setLiveTranscript(combined);
      if (combined) setInput(combined);
    };

    rec.onerror = () => {
      setListening(false);
      setLiveTranscript('');
    };

    rec.onend = () => {
      setListening(false);
      setLiveTranscript('');
      const spoken = finalSpoken.trim();
      if (spoken) {
        sendMessageText(spoken, true);
      }
    };

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const sendMessageText = async (rawText: string, fromVoice = false) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    setError(null);
    setSystemNotice(null);
    setSending(true);
    setIsResponding(false);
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
        thinking: '',
        created_at: new Date().toISOString(),
      },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let resolvedConvId = activeConvId;

      await streamPrimeChat({
        message: trimmed,
        conversation_id: activeConvId ?? undefined,
        mode,
        channel: 'general',
        model_tier: tier,
        voice_mode: fromVoice,
        signal: controller.signal,
        onMeta: (meta) => {
          resolvedConvId = meta.conversation_id;
          if (!activeConvId && meta.conversation_id) {
            onActiveConvChange(meta.conversation_id);
          }

          if (meta.mode && meta.mode !== mode) {
            onModeChange(meta.mode);
          }

          const friendly = formatModelName(meta.model_used);
          setActiveEngineName(friendly);
          onActiveModelChange(tier === 'auto' ? `Auto · ${friendly}` : friendly);

          if (meta.failover_used) {
            setSystemNotice(
              `Primary model unresponsive — seamlessly failed over to ${friendly}.`
            );
          } else if (meta.mode_changed && meta.mode) {
            setSystemNotice(
              `Switched to ${MODE_LABELS[meta.mode]} mode (${friendly}).`
            );
          }

          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? {
                    ...m,
                    conversation_id: meta.conversation_id,
                    model_used: meta.model_used,
                    provider: meta.provider,
                    mode_used: meta.mode ?? mode,
                    model_changed: meta.model_changed,
                    failover_used: meta.failover_used,
                    failover_reason: meta.failover_reason,
                  }
                : m
            )
          );
        },
        onThinking: (thoughtChunk) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? { ...m, thinking: (m.thinking ?? '') + thoughtChunk }
                : m
            )
          );
        },
        onDelta: (chunk) => {
          setIsResponding(true);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId ? { ...m, content: m.content + chunk } : m
            )
          );
        },
        onDone: (done) => {
          if (done.mode && done.mode !== mode) {
            onModeChange(done.mode);
          }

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
        onActiveConvChange(resolvedConvId);
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId));
        setError(err instanceof Error ? err.message : 'Unable to reach Prime.');
      }
    } finally {
      abortRef.current = null;
      setSending(false);
      setIsResponding(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessageText(input, false);
  };

  const currentTierLabel =
    MODEL_OPTIONS.find((opt) => opt.id === tier)?.label ?? 'Auto';

  return (
    <div className="h-full flex flex-col">
      {/* Clean Full-Height Conversation Canvas */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 pt-2 pb-6">
        <div className="mx-auto max-w-2xl h-full flex flex-col">
          {/* Dynamic Mode Switch / Failover Toast */}
          <AnimatePresence>
            {systemNotice && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="mb-3 flex items-center gap-2 rounded-xl border border-amber-200/80 bg-amber-50/85 backdrop-blur-md px-3 py-1.5 text-[11px] font-medium text-amber-900"
              >
                <FaTriangleExclamation className="h-3 w-3 shrink-0 text-amber-500" />
                <span>{systemNotice}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {msgsLoading ? (
            <div className="space-y-3 py-4">
              <div className="max-w-xs ml-auto rounded-2xl bg-[#1e64c8]/10 px-3.5 py-2.5">
                <TextSkeleton width="w-40" />
              </div>
              <div className="flex items-start gap-2.5">
                <PrimeAvatar state="thinking" size="sm" showStatusPill={false} />
                <div className="max-w-sm rounded-2xl bg-white/80 border border-[#1e64c8]/10 px-3.5 py-2.5">
                  <TextSkeleton width="w-52" />
                </div>
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-3 py-8">
              <PrimeAvatar
                state={avatarState}
                size="lg"
                activeEngine={tier === 'auto' ? `Auto · ${activeEngineName}` : currentTierLabel}
                modeLabel={MODE_LABELS[mode]}
              />

              <h1 className="mt-4 text-sm sm:text-base font-semibold tracking-tight text-[#0c2754]">
                {listening
                  ? 'Listening to you...'
                  : sending
                  ? 'Thinking...'
                  : 'Fexzy Prime is online'}
              </h1>

              {liveTranscript ? (
                <p className="mt-1.5 max-w-md text-xs font-medium text-[#1e64c8]">
                  “{liveTranscript}”
                </p>
              ) : (
                <p className="mt-1.5 max-w-sm text-xs text-neutral-500 leading-relaxed">
                  Speak or type naturally. Tell Prime to switch to{' '}
                  <span className="font-medium text-[#0c2754]">Study</span>,{' '}
                  <span className="font-medium text-[#0c2754]">Building</span>,{' '}
                  <span className="font-medium text-[#0c2754]">Marketing</span>, or{' '}
                  <span className="font-medium text-[#0c2754]">Brainstorm</span>—or just ask.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4 pb-2">
              {messages.map((msg, idx) => {
                const isLatestAssistant =
                  msg.role === 'assistant' && idx === messages.length - 1;

                const bubbleAvatarState: AvatarState = isLatestAssistant
                  ? listening
                    ? 'listening'
                    : isResponding && sending
                    ? 'speaking'
                    : sending
                    ? 'thinking'
                    : 'idle'
                  : 'idle';

                if (msg.role === 'user') {
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className="flex justify-end"
                    >
                      <div className="max-w-[82%] sm:max-w-[76%] rounded-2xl rounded-br-md bg-gradient-to-br from-[#1e64c8] to-[#0c2754] px-3.5 py-2.5 text-xs leading-relaxed text-white shadow-sm whitespace-pre-wrap">
                        {msg.content}
                      </div>
                    </motion.div>
                  );
                }

                const showThought = Boolean(expandedThinking[msg.id]);

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22 }}
                    className="flex items-start gap-2.5"
                  >
                    <div className="shrink-0 mt-0.5">
                      <PrimeAvatar
                        state={bubbleAvatarState}
                        size="sm"
                        showStatusPill={false}
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      {msg.thinking && (
                        <div className="rounded-xl border border-[#1e64c8]/15 bg-white/75 backdrop-blur-md overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedThinking((p) => ({
                                ...p,
                                [msg.id]: !p[msg.id],
                              }))
                            }
                            className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-medium text-[#1e64c8] hover:bg-sky-50/70 transition-colors"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <FaLightbulb className="h-3 w-3" />
                              <span>
                                {isLatestAssistant && !msg.content && sending
                                  ? 'Thinking deeply...'
                                  : 'View reasoning'}
                              </span>
                            </span>
                            <FaChevronDown
                              className={`h-2.5 w-2.5 transition-transform ${
                                showThought ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {showThought && (
                            <div className="border-t border-[#1e64c8]/10 px-3 py-2 text-[11px] leading-relaxed text-[#0c2754]/75 whitespace-pre-wrap bg-sky-50/40">
                              {msg.thinking}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="rounded-2xl rounded-tl-md bg-white/85 backdrop-blur-xl border border-[#1e64c8]/15 px-3.5 py-2.5 text-xs leading-relaxed text-[#0c2754] shadow-xs whitespace-pre-wrap">
                        {msg.content ? (
                          msg.content
                        ) : (
                          <div className="flex items-center gap-2 py-0.5 text-[11px] font-medium text-[#1e64c8]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#1e64c8] animate-pulse" />
                            <span>
                              {msg.thinking ? 'Synthesizing answer...' : 'Thinking...'}
                            </span>
                          </div>
                        )}

                        {msg.model_used && (
                          <div className="mt-2 pt-1.5 border-t border-[#1e64c8]/10 flex flex-wrap items-center gap-2 text-[10px] text-[#0c2754]/60">
                            <span className="inline-flex items-center gap-1 font-semibold text-[#1e64c8]">
                              <FaMicrochip className="h-2.5 w-2.5" />
                              {formatModelName(msg.model_used)}
                            </span>
                            {msg.mode_used && (
                              <span className="rounded bg-sky-50 px-1.5 py-0.5 font-medium text-[#0c2754]/75">
                                {MODE_LABELS[msg.mode_used]}
                              </span>
                            )}
                            {msg.failover_used && (
                              <span className="rounded bg-amber-50 px-1.5 py-0.5 font-medium text-amber-800">
                                Failover
                              </span>
                            )}
                            {typeof msg.cost_usd === 'number' && msg.cost_usd > 0 && (
                              <span>· ${msg.cost_usd.toFixed(4)}</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="mx-auto w-full max-w-2xl px-4 sm:px-6 mb-2">
          <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200/70 px-3 py-2 text-[11px] text-red-700">
            <FaCircleExclamation className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Minimal Bottom Dock: ONLY Mic + Input + Model (Auto Default) + Send */}
      <div className="shrink-0 px-4 sm:px-6 pb-4 pt-1">
        <form
          onSubmit={handleFormSubmit}
          className="mx-auto max-w-2xl flex items-center gap-1.5 rounded-2xl border border-[#1e64c8]/20 bg-white/90 backdrop-blur-xl p-1.5 shadow-[0_8px_28px_rgba(12,39,84,0.08)]"
        >
          <button
            type="button"
            onClick={toggleMic}
            title={listening ? 'Stop listening' : 'Speak to Fexzy Prime'}
            className={`h-8 w-8 shrink-0 rounded-xl flex items-center justify-center transition-all ${
              listening
                ? 'bg-sky-500 text-white shadow-sm animate-pulse'
                : 'bg-sky-50 text-[#1e64c8] hover:bg-sky-100'
            }`}
          >
            {listening ? (
              <FaMicrophoneSlash className="h-3.5 w-3.5" />
            ) : (
              <FaMicrophone className="h-3.5 w-3.5" />
            )}
          </button>

          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessageText(input, false);
              }
            }}
            placeholder={
              listening
                ? 'Listening...'
                : 'Ask Prime anything or tell it to switch mode...'
            }
            className="min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-xs text-[#0c2754] placeholder:text-neutral-400 focus:outline-none max-h-24"
          />

          <div className="relative" ref={modelMenuRef}>
            <button
              type="button"
              onClick={() => setModelMenuOpen((v) => !v)}
              className="h-8 inline-flex items-center gap-1.5 rounded-xl border border-[#1e64c8]/15 bg-sky-50/75 px-2.5 text-[11px] font-medium text-[#0c2754] hover:bg-sky-100/70 transition-colors"
            >
              <FaBolt className="h-2.5 w-2.5 text-[#1e64c8]" />
              <span className="max-w-[82px] truncate sm:max-w-[125px]">
                {currentTierLabel}
              </span>
              <FaChevronDown className="h-2.5 w-2.5 text-[#0c2754]/50" />
            </button>

            <AnimatePresence>
              {modelMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 bottom-10 z-40 w-64 rounded-2xl border border-[#1e64c8]/15 bg-white/95 backdrop-blur-2xl p-1.5 shadow-xl"
                >
                  {MODEL_OPTIONS.map((opt) => {
                    const selected = opt.id === tier;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setTier(opt.id);
                          onActiveModelChange(opt.label);
                          setModelMenuOpen(false);
                        }}
                        className={`w-full flex items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors ${
                          selected
                            ? 'bg-[#0c2754] text-white'
                            : 'hover:bg-sky-50 text-[#0c2754]'
                        }`}
                      >
                        <div>
                          <div className="text-[11.5px] font-semibold">{opt.label}</div>
                          <div
                            className={`text-[10px] ${
                              selected ? 'text-sky-200' : 'text-neutral-500'
                            }`}
                          >
                            {opt.desc}
                          </div>
                        </div>
                        {selected && <FaCheck className="h-3 w-3 mt-0.5 shrink-0" />}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {sending ? (
            <button
              type="button"
              onClick={stopGeneration}
              title="Stop response"
              className="h-8 w-8 shrink-0 rounded-xl bg-red-600 text-white flex items-center justify-center hover:bg-red-700 transition-colors"
            >
              <FaStop className="h-3 w-3" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              title="Send"
              className="h-8 w-8 shrink-0 rounded-xl bg-gradient-to-br from-[#1e64c8] to-[#0c2754] text-white flex items-center justify-center hover:opacity-95 disabled:opacity-35 transition-all shadow-sm"
            >
              <FaPaperPlane className="h-3 w-3" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}