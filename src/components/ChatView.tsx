import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { streamPrimeChat } from '../lib/primeApi';
import { TextSkeleton } from './ui/Skeleton';
import { PrimeAvatar, type AvatarState } from './PrimeAvatar';
import { DraggableOrb } from './DraggableOrb';
import { IllustrationStage } from './IllustrationStage';
import type {
  ChatMessage,
  ChatMode,
  ModelTier,
  PrimeIllustration,
  PrimeThemeConfig,
} from '../types/prime';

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
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', desc: 'Fast everyday conversation' },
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

function matchWakePhrase(raw: string): { matched: boolean; command: string } {
  const patterns = [
    /\b(?:hey|yo|hi|okay|ok)[,.\s]+prime\b[:,.\s]*/i,
    /\b(?:fexzy|fexi|fexy|pexzy)[,.\s]+prime\b[:,.\s]*/i,
    /\bfexzy\b[:,.\s]*/i,
  ];
  for (const pat of patterns) {
    const m = raw.match(pat);
    if (m && typeof m.index === 'number') {
      const remainder = raw.slice(m.index + m[0].length).trim();
      return { matched: true, command: remainder };
    }
  }
  return { matched: false, command: '' };
}

interface Props {
  activeConvId: string | null;
  mode: ChatMode;
  themeConfig: PrimeThemeConfig;
  stageRef: React.RefObject<HTMLDivElement | null>;
  onActiveConvChange: (id: string) => void;
  onModeChange: (mode: ChatMode) => void;
  onActiveModelChange: (label: string) => void;
  onAvatarStateChange: (state: AvatarState) => void;
  onPulseTrigger: () => void;
  onThemeCommand: (cmd: Partial<PrimeThemeConfig>) => void;
}

export function ChatView({
  activeConvId,
  mode,
  themeConfig,
  stageRef,
  onActiveConvChange,
  onModeChange,
  onActiveModelChange,
  onAvatarStateChange,
  onPulseTrigger,
  onThemeCommand,
}: Props) {
  const isDark = themeConfig.theme === 'dark';

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [msgsLoading, setMsgsLoading] = useState(false);

  const [tier, setTier] = useState<ModelTier>('auto');
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [activeEngineName, setActiveEngineName] = useState<string>('Auto');

  const [textBarOpen, setTextBarOpen] = useState(false);
  const [showTranscript, setShowTranscript] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [isResponding, setIsResponding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [systemNotice, setSystemNotice] = useState<string | null>(null);
  const [expandedThinking, setExpandedThinking] = useState<Record<string, boolean>>({});
  const [activeIllustration, setActiveIllustration] = useState<PrimeIllustration | null>(null);

  const [listening, setListening] = useState(false);
  const [wakeStandby, setWakeStandby] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const wakeRecRef = useRef<any>(null);
  const wakeStandbyRef = useRef(false);

  useEffect(() => {
    wakeStandbyRef.current = wakeStandby;
  }, [wakeStandby]);

  const avatarState: AvatarState = listening
    ? 'listening'
    : isResponding
    ? 'speaking'
    : sending
    ? 'thinking'
    : 'idle';

  useEffect(() => {
    onAvatarStateChange(avatarState);
  }, [avatarState, onAvatarStateChange]);

  useEffect(() => {
    if (textBarOpen) {
      setTimeout(() => inputRef.current?.focus(), 70);
    }
  }, [textBarOpen]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      try {
        wakeRecRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  // Passive "Hey Prime" wake-word listener when wakeStandby is enabled
  useEffect(() => {
    if (!wakeStandby || listening || sending) {
      try {
        wakeRecRef.current?.stop();
      } catch {
        // ignore
      }
      return;
    }

    const SpeechRec =
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;

    let stopped = false;
    const rec = new SpeechRec();
    rec.lang = 'en-NG';
    rec.continuous = true;
    rec.interimResults = true;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = (event.results[i][0]?.transcript || '').trim();
        if (!transcript) continue;
        const { matched, command } = matchWakePhrase(transcript);
        if (matched) {
          stopped = true;
          try {
            rec.stop();
          } catch {
            // ignore
          }
          onPulseTrigger();
          if (command && event.results[i].isFinal) {
            sendMessageText(command, true);
          } else {
            startDirectListening();
          }
          break;
        }
      }
    };

    rec.onend = () => {
      if (!stopped && wakeStandbyRef.current && !listening && !sending) {
        setTimeout(() => {
          if (wakeStandbyRef.current) {
            try {
              rec.start();
            } catch {
              // ignore
            }
          }
        }, 300);
      }
    };

    wakeRecRef.current = rec;
    try {
      rec.start();
    } catch {
      // ignore
    }

    return () => {
      stopped = true;
      try {
        rec.stop();
      } catch {
        // ignore
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wakeStandby, listening, sending]);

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

  const stopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setSending(false);
    setIsResponding(false);
  };

  const startDirectListening = () => {
    const SpeechRec =
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError('Voice capture is unavailable in this browser. Try Chrome or Edge.');
      return;
    }

    try {
      wakeRecRef.current?.stop();
    } catch {
      // ignore
    }

    onPulseTrigger();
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
        if (event.results[i].isFinal) finalSpoken += piece;
        else interim += piece;
      }
      setLiveTranscript((finalSpoken + ' ' + interim).trim());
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
        const cleaned = matchWakePhrase(spoken);
        sendMessageText(cleaned.matched && cleaned.command ? cleaned.command : spoken, true);
      }
    };

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    startDirectListening();
  };

  const sendMessageText = async (rawText: string, fromVoice = false) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    onPulseTrigger();
    setError(null);
    setSystemNotice(null);
    setSending(true);
    setIsResponding(false);
    setShowTranscript(true);
    setInput('');
    if (!fromVoice) setTextBarOpen(false);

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
        onUiCommand: (cmd) => {
          onThemeCommand(cmd);
          onPulseTrigger();
        },
        onIllustration: (ill) => {
          setActiveIllustration({
            id: `ill-${Date.now()}`,
            title: ill.title,
            caption: ill.caption,
            svg: ill.svg,
          });
          onPulseTrigger();
        },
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
            setSystemNotice(`Switched to ${friendly} automatically.`);
          } else if (meta.mode_changed && meta.mode) {
            setSystemNotice(`Switched to ${MODE_LABELS[meta.mode]} mode.`);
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
          if (done.mode && done.mode !== mode) onModeChange(done.mode);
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

      if (resolvedConvId) onActiveConvChange(resolvedConvId);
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

  const currentTierLabel = MODEL_OPTIONS.find((opt) => opt.id === tier)?.label ?? 'Auto';
  const statusEngineLabel =
    tier === 'auto'
      ? activeEngineName && activeEngineName !== 'Auto'
        ? `Auto (${activeEngineName})`
        : 'Auto'
      : currentTierLabel;

  return (
    <div className="relative h-full w-full flex flex-col items-center overflow-hidden px-4">
      {/* LIVE CHARACTER STAGE */}
      <div
        className={`flex flex-col items-center justify-center transition-all duration-500 ${
          messages.length > 0 && showTranscript ? 'pt-1 pb-2' : 'flex-1 pb-24'
        }`}
      >
        <PrimeAvatar
          state={avatarState}
          size={messages.length > 0 && showTranscript ? 'lg' : 'stage'}
          darkSurface={isDark}
          activeEngine={statusEngineLabel}
          modeLabel={MODE_LABELS[mode]}
        />

        {liveTranscript && (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={`mt-2.5 max-w-md text-center text-xs font-medium px-3.5 py-1 rounded-full backdrop-blur-md ${
              isDark ? 'bg-white/10 text-blue-200' : 'bg-white/80 text-blue-700'
            }`}
          >
            “{liveTranscript}”
          </motion.p>
        )}
      </div>

      {/* LIVE ILLUSTRATION BOARD */}
      <AnimatePresence>
        {activeIllustration && (
          <div className="z-30 w-full flex justify-center mb-2">
            <IllustrationStage
              illustration={activeIllustration}
              darkSurface={isDark}
              constraintsRef={stageRef}
              onClose={() => setActiveIllustration(null)}
            />
          </div>
        )}
      </AnimatePresence>

      {/* Subtle System Notice */}
      <AnimatePresence>
        {systemNotice && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={`mb-2 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium backdrop-blur-xl ${
              isDark
                ? 'border-blue-400/25 bg-blue-950/50 text-blue-200'
                : 'border-blue-300 bg-blue-50/90 text-blue-900'
            }`}
          >
            <span>{systemNotice}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Conversation Stream */}
      {showTranscript && (msgsLoading || messages.length > 0) && (
        <div
          ref={scrollRef}
          className="w-full max-w-2xl flex-1 min-h-0 overflow-y-auto pb-28 space-y-3 px-1"
        >
          {msgsLoading ? (
            <div className="space-y-3 py-4">
              <div className="max-w-xs ml-auto rounded-2xl bg-blue-500/15 px-3.5 py-2.5">
                <TextSkeleton width="w-40" />
              </div>
              <div className="max-w-sm rounded-2xl bg-white/10 px-3.5 py-2.5">
                <TextSkeleton width="w-52" />
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isLatestAssistant =
                msg.role === 'assistant' && idx === messages.length - 1;

              if (msg.role === 'user') {
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex justify-end"
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                        isDark
                          ? 'bg-blue-600 text-white'
                          : 'bg-[#0c2754] text-white'
                      }`}
                    >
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
                  className="space-y-1.5 max-w-[92%]"
                >
                  {msg.thinking && (
                    <div
                      className={`rounded-xl border backdrop-blur-xl overflow-hidden ${
                        isDark
                          ? 'border-blue-400/20 bg-[#050c20]/75'
                          : 'border-blue-600/15 bg-white/80'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedThinking((p) => ({ ...p, [msg.id]: !p[msg.id] }))
                        }
                        className={`w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-medium ${
                          isDark ? 'text-blue-300' : 'text-blue-700'
                        }`}
                      >
                        <span>
                          {isLatestAssistant && !msg.content && sending
                            ? 'Thinking...'
                            : 'Reasoning'}
                        </span>
                        <span className="text-[10px] opacity-70">
                          {showThought ? 'Hide' : 'Show'}
                        </span>
                      </button>
                      {showThought && (
                        <div
                          className={`border-t px-3 py-2 text-[11px] leading-relaxed whitespace-pre-wrap ${
                            isDark
                              ? 'border-white/10 text-slate-300'
                              : 'border-blue-600/10 text-slate-700'
                          }`}
                        >
                          {msg.thinking}
                        </div>
                      )}
                    </div>
                  )}

                  <div
                    className={`rounded-2xl rounded-tl-md border px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap backdrop-blur-xl ${
                      isDark
                        ? 'border-white/10 bg-[#050c20]/75 text-slate-100'
                        : 'border-blue-600/15 bg-white/85 text-slate-900'
                    }`}
                  >
                    {msg.content ? (
                      msg.content
                    ) : (
                      <span className="inline-flex items-center gap-2 text-[11px] font-medium text-blue-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-400 animate-pulse" />
                        <span>{msg.thinking ? 'Responding...' : 'Thinking...'}</span>
                      </span>
                    )}

                    {msg.model_used && (
                      <div
                        className={`mt-2 pt-1.5 border-t flex flex-wrap items-center gap-2 font-mono-tech text-[10px] ${
                          isDark
                            ? 'border-white/10 text-slate-400'
                            : 'border-blue-600/10 text-slate-500'
                        }`}
                      >
                        <span className="font-medium text-blue-400">
                          {formatModelName(msg.model_used)}
                        </span>
                        {msg.mode_used && (
                          <span
                            className={`rounded px-1.5 py-0.5 ${
                              isDark ? 'bg-white/10 text-blue-200' : 'bg-blue-50 text-blue-900'
                            }`}
                          >
                            {MODE_LABELS[msg.mode_used]}
                          </span>
                        )}
                        {msg.failover_used && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300">
                            Failover
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      )}

      {/* Error Toast */}
      {error && (
        <div className="fixed bottom-24 z-40 px-4 w-full max-w-md">
          <div className="rounded-xl bg-rose-950/90 border border-rose-500/35 px-3.5 py-2 text-[11px] text-rose-100 backdrop-blur-xl">
            {error}
          </div>
        </div>
      )}

      {/* RESPONSIVE MODEL PICKER SHEET (Works cleanly on every mobile & desktop screen) */}
      <AnimatePresence>
        {modelMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModelMenuOpen(false)}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className={`fixed inset-x-4 bottom-24 z-50 mx-auto w-auto max-w-sm rounded-2xl border p-2 shadow-2xl backdrop-blur-2xl max-h-[62dvh] overflow-y-auto ${
                isDark
                  ? 'border-blue-400/20 bg-[#050b1f]/95 text-white'
                  : 'border-blue-600/15 bg-white/95 text-slate-900'
              }`}
            >
              <div className="px-2.5 py-1.5 flex items-center justify-between">
                <span className="font-mono-tech text-[10px] uppercase tracking-wider opacity-55">
                  Select Intelligence
                </span>
                <button
                  type="button"
                  onClick={() => setModelMenuOpen(false)}
                  className="text-xs opacity-60 hover:opacity-100 px-1.5"
                >
                  ×
                </button>
              </div>
              <div className="space-y-1">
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
                      className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                        selected
                          ? 'bg-blue-600 text-white'
                          : isDark
                          ? 'hover:bg-white/[0.06] text-slate-100'
                          : 'hover:bg-blue-50 text-slate-900'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div
                          className={`text-[10.5px] truncate ${
                            selected
                              ? 'text-blue-100'
                              : isDark
                              ? 'text-slate-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {opt.desc}
                        </div>
                      </div>
                      {selected && (
                        <span className="h-1.5 w-1.5 rounded-full bg-white shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* EXPANDABLE TEXT COMMAND BAR */}
      <AnimatePresence>
        {textBarOpen && (
          <motion.form
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onSubmit={(e) => {
              e.preventDefault();
              sendMessageText(input, false);
            }}
            className={`fixed bottom-20 z-40 w-[calc(100%-2rem)] max-w-xl flex items-center gap-2 rounded-2xl border px-3 py-2 backdrop-blur-2xl shadow-xl ${
              isDark
                ? 'border-blue-400/25 bg-[#050b1f]/92'
                : 'border-blue-600/20 bg-white/95'
            }`}
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessageText(input, false);
                }
                if (e.key === 'Escape') setTextBarOpen(false);
              }}
              placeholder="Message Fexzy Prime..."
              className={`min-w-0 flex-1 resize-none bg-transparent py-1 text-xs focus:outline-none max-h-28 ${
                isDark
                  ? 'text-white placeholder:text-slate-400'
                  : 'text-slate-900 placeholder:text-slate-400'
              }`}
            />

            <button
              type="button"
              onClick={() => setTextBarOpen(false)}
              className={`h-7 w-7 shrink-0 rounded-lg flex items-center justify-center text-sm ${
                isDark ? 'text-slate-400 hover:bg-white/10' : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              ×
            </button>

            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="h-7 px-3 shrink-0 rounded-lg bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-500 disabled:opacity-35 transition-colors"
            >
              Send
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      {/* MINIMAL DRAGGABLE FLOATING CONTROLS (Clean, Modern, Zero Glows, Zero Zap Icon) */}
      <div className="fixed bottom-5 inset-x-0 z-30 flex items-center justify-center gap-2.5 pointer-events-none px-4">
        {/* Draggable Type Button */}
        <DraggableOrb storageKey="text_btn" constraintsRef={stageRef} className="pointer-events-auto">
          <button
            type="button"
            onClick={() => setTextBarOpen((v) => !v)}
            className={`h-10 px-3.5 rounded-full border text-xs font-medium backdrop-blur-xl transition-colors ${
              textBarOpen
                ? 'border-blue-500 bg-blue-600 text-white'
                : isDark
                ? 'border-white/15 bg-[#050b1f]/80 text-slate-200 hover:border-blue-400/40'
                : 'border-slate-900/15 bg-white/85 text-slate-800 hover:bg-white'
            }`}
          >
            Type
          </button>
        </DraggableOrb>

        {/* Simple Minimal Mic Circle (No Glows) */}
        <DraggableOrb storageKey="mic_orb" constraintsRef={stageRef} className="pointer-events-auto">
          {sending ? (
            <button
              type="button"
              onClick={stopGeneration}
              aria-label="Stop"
              className="h-12 w-12 rounded-full bg-rose-600 text-white flex items-center justify-center transition-colors hover:bg-rose-500"
            >
              <span className="h-3.5 w-3.5 rounded-xs bg-white block" />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleMic}
              aria-label={listening ? 'Stop listening' : 'Speak'}
              className={`h-12 w-12 rounded-full border flex items-center justify-center transition-colors ${
                listening
                  ? 'border-rose-500 bg-rose-600 text-white'
                  : isDark
                  ? 'border-white/15 bg-white text-[#01030a] hover:bg-slate-200'
                  : 'border-slate-900/15 bg-[#01030a] text-white hover:bg-slate-800'
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0" />
                <line x1="12" y1="18" x2="12" y2="21" />
              </svg>
            </button>
          )}
        </DraggableOrb>

        {/* Draggable Model Selector Pill (No Zap Icon) */}
        <DraggableOrb storageKey="model_pill" constraintsRef={stageRef} className="pointer-events-auto">
          <button
            type="button"
            onClick={() => setModelMenuOpen((v) => !v)}
            className={`h-10 inline-flex items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium backdrop-blur-xl transition-colors ${
              isDark
                ? 'border-white/15 bg-[#050b1f]/80 text-slate-200 hover:border-blue-400/40'
                : 'border-slate-900/15 bg-white/85 text-slate-800 hover:bg-white'
            }`}
          >
            <span className="max-w-[110px] truncate">{currentTierLabel}</span>
            <span className="text-[10px] opacity-60">▾</span>
          </button>
        </DraggableOrb>

        {/* Draggable "Hey Prime" Hands-Free Wake Pill */}
        <DraggableOrb storageKey="wake_pill" constraintsRef={stageRef} className="pointer-events-auto">
          <button
            type="button"
            onClick={() => setWakeStandby((v) => !v)}
            title="Toggle hands-free 'Hey Prime' wake listener"
            className={`h-10 inline-flex items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium backdrop-blur-xl transition-colors ${
              wakeStandby
                ? 'border-blue-400/50 bg-blue-600/25 text-blue-200'
                : isDark
                ? 'border-white/15 bg-[#050b1f]/80 text-slate-400 hover:text-slate-200'
                : 'border-slate-900/15 bg-white/85 text-slate-600 hover:text-slate-900'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                wakeStandby ? 'bg-blue-400 animate-pulse' : 'bg-slate-500'
              }`}
            />
            <span>{wakeStandby ? 'Hey Prime ON' : 'Wake'}</span>
          </button>
        </DraggableOrb>

        {/* Draggable Messages Toggle (when messages exist) */}
        {messages.length > 0 && (
          <DraggableOrb storageKey="chat_toggle" constraintsRef={stageRef} className="pointer-events-auto">
            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              className={`h-10 px-3 rounded-full border text-[11px] font-medium backdrop-blur-xl transition-colors ${
                showTranscript
                  ? isDark
                    ? 'border-blue-400/40 bg-blue-600/20 text-blue-200'
                    : 'border-blue-600/30 bg-blue-50 text-blue-800'
                  : isDark
                  ? 'border-white/15 bg-[#050b1f]/80 text-slate-300'
                  : 'border-slate-900/15 bg-white/85 text-slate-700'
              }`}
            >
              {showTranscript ? 'Hide' : 'Chat'}
            </button>
          </DraggableOrb>
        )}
      </div>
    </div>
  );
}