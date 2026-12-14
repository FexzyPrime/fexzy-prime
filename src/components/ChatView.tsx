import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FaMicrophone,
  FaMicrophoneSlash,
  FaKeyboard,
  FaPaperPlane,
  FaStop,
  FaBolt,
  FaChevronDown,
  FaCheck,
  FaLightbulb,
  FaMicrochip,
  FaTriangleExclamation,
  FaCircleExclamation,
  FaXmark,
  FaCommentDots,
} from 'react-icons/fa6';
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
  const [liveTranscript, setLiveTranscript] = useState('');

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const modelMenuRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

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
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [textBarOpen]);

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
            setSystemNotice(`Primary model unresponsive — failed over to ${friendly}.`);
          } else if (meta.mode_changed && meta.mode) {
            setSystemNotice(`Switched to ${MODE_LABELS[meta.mode]} mode (${friendly}).`);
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

  return (
    <div className="relative h-full w-full flex flex-col items-center overflow-hidden px-4">
      {/* LIVE CHARACTER STAGE (Always Alive & Centerpiece) */}
      <div
        className={`flex flex-col items-center justify-center transition-all duration-500 ${
          messages.length > 0 && showTranscript ? 'pt-1 pb-2' : 'flex-1 pb-24'
        }`}
      >
        <PrimeAvatar
          state={avatarState}
          size={messages.length > 0 && showTranscript ? 'lg' : 'stage'}
          darkSurface={isDark}
          activeEngine={tier === 'auto' ? `Auto · ${activeEngineName}` : currentTierLabel}
          modeLabel={MODE_LABELS[mode]}
        />

        {liveTranscript && (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={`mt-2.5 max-w-md text-center text-xs font-medium px-3 py-1 rounded-full backdrop-blur-md ${
              isDark ? 'bg-white/10 text-cyan-200' : 'bg-white/80 text-[#1e64c8]'
            }`}
          >
            “{liveTranscript}”
          </motion.p>
        )}
      </div>

      {/* LIVE ILLUSTRATION BOARD (Floating & Draggable when Prime draws) */}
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
                ? 'border-amber-400/30 bg-amber-500/15 text-amber-200'
                : 'border-amber-300 bg-amber-50/90 text-amber-900'
            }`}
          >
            <FaTriangleExclamation className="h-3 w-3 shrink-0" />
            <span>{systemNotice}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Translucent Conversation Stream (only when messages exist & visible) */}
      {showTranscript && (msgsLoading || messages.length > 0) && (
        <div
          ref={scrollRef}
          className="w-full max-w-2xl flex-1 min-h-0 overflow-y-auto pb-28 space-y-3 px-1"
        >
          {msgsLoading ? (
            <div className="space-y-3 py-4">
              <div className="max-w-xs ml-auto rounded-2xl bg-sky-500/15 px-3.5 py-2.5">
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
                      className={`max-w-[82%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap shadow-md ${
                        isDark
                          ? 'bg-gradient-to-br from-cyan-500/85 to-indigo-600/90 text-white border border-cyan-300/25'
                          : 'bg-gradient-to-br from-[#1e64c8] to-[#0c2754] text-white'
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
                          ? 'border-indigo-400/25 bg-slate-950/65'
                          : 'border-[#1e64c8]/15 bg-white/80'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedThinking((p) => ({ ...p, [msg.id]: !p[msg.id] }))
                        }
                        className={`w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-medium ${
                          isDark ? 'text-indigo-300' : 'text-[#1e64c8]'
                        }`}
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
                        <div
                          className={`border-t px-3 py-2 text-[11px] leading-relaxed whitespace-pre-wrap ${
                            isDark
                              ? 'border-white/10 text-slate-300'
                              : 'border-[#1e64c8]/10 text-[#0c2754]/75'
                          }`}
                        >
                          {msg.thinking}
                        </div>
                      )}
                    </div>
                  )}

                  <div
                    className={`rounded-2xl rounded-tl-md border px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap backdrop-blur-2xl shadow-md ${
                      isDark
                        ? 'border-white/10 bg-slate-950/65 text-slate-100'
                        : 'border-[#1e64c8]/15 bg-white/85 text-[#0c2754]'
                    }`}
                  >
                    {msg.content ? (
                      msg.content
                    ) : (
                      <span className="inline-flex items-center gap-2 text-[11px] font-medium text-cyan-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                        <span>{msg.thinking ? 'Synthesizing...' : 'Thinking...'}</span>
                      </span>
                    )}

                    {msg.model_used && (
                      <div
                        className={`mt-2 pt-1.5 border-t flex flex-wrap items-center gap-2 text-[10px] ${
                          isDark
                            ? 'border-white/10 text-slate-400'
                            : 'border-[#1e64c8]/10 text-[#0c2754]/60'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1 font-semibold text-cyan-400">
                          <FaMicrochip className="h-2.5 w-2.5" />
                          {formatModelName(msg.model_used)}
                        </span>
                        {msg.mode_used && (
                          <span
                            className={`rounded px-1.5 py-0.5 font-medium ${
                              isDark ? 'bg-white/10 text-sky-200' : 'bg-sky-50 text-[#0c2754]'
                            }`}
                          >
                            {MODE_LABELS[msg.mode_used]}
                          </span>
                        )}
                        {msg.failover_used && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-medium text-amber-300">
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
          <div className="flex items-start gap-2 rounded-xl bg-rose-950/90 border border-rose-500/40 px-3 py-2 text-[11px] text-rose-100 backdrop-blur-xl">
            <FaCircleExclamation className="h-3.5 w-3.5 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* EXPANDABLE NEON TEXT COMMAND BAR (Only opens when Text button is tapped) */}
      <AnimatePresence>
        {textBarOpen && (
          <motion.form
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onSubmit={(e) => {
              e.preventDefault();
              sendMessageText(input, false);
            }}
            className={`fixed bottom-20 z-40 w-[calc(100%-2rem)] max-w-xl flex items-center gap-2 rounded-2xl border p-2 backdrop-blur-2xl shadow-2xl ${
              isDark
                ? 'border-cyan-400/40 bg-slate-950/88 shadow-[0_0_35px_rgba(56,189,248,0.22)]'
                : 'border-[#1e64c8]/30 bg-white/95 shadow-[0_12px_36px_rgba(12,39,84,0.16)]'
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
              placeholder="Command Fexzy Prime (e.g. 'change background to emerald', 'illustrate a funnel')..."
              className={`min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-xs focus:outline-none max-h-28 ${
                isDark ? 'text-white placeholder:text-slate-400' : 'text-[#0c2754] placeholder:text-slate-400'
              }`}
            />

            <button
              type="button"
              onClick={() => setTextBarOpen(false)}
              className={`h-8 w-8 shrink-0 rounded-xl flex items-center justify-center ${
                isDark ? 'text-slate-400 hover:bg-white/10' : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              <FaXmark className="h-3.5 w-3.5" />
            </button>

            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="h-8 w-8 shrink-0 rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-600 text-white flex items-center justify-center hover:opacity-95 disabled:opacity-35 shadow-md"
            >
              <FaPaperPlane className="h-3 w-3" />
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      {/* DRAGGABLE FLOATING HUD CONTROLS (Mic, Text Trigger, Model Auto, Transcript Toggle) */}
      <div className="fixed bottom-5 inset-x-0 z-30 flex items-center justify-center gap-3 pointer-events-none px-4">
        {/* Draggable Text Button */}
        <DraggableOrb storageKey="text_btn" constraintsRef={stageRef} className="pointer-events-auto">
          <button
            type="button"
            onClick={() => setTextBarOpen((v) => !v)}
            title="Open text command bar"
            className={`h-11 w-11 rounded-full border flex items-center justify-center backdrop-blur-2xl transition-all shadow-lg ${
              textBarOpen
                ? 'border-cyan-400 bg-cyan-500 text-white shadow-[0_0_24px_rgba(34,211,238,0.5)]'
                : isDark
                ? 'border-white/15 bg-slate-950/75 text-sky-200 hover:border-cyan-400/50'
                : 'border-[#1e64c8]/20 bg-white/85 text-[#0c2754] hover:bg-white'
            }`}
          >
            <FaKeyboard className="h-4 w-4" />
          </button>
        </DraggableOrb>

        {/* Draggable Center Mic / Stop Orb */}
        <DraggableOrb storageKey="mic_orb" constraintsRef={stageRef} className="pointer-events-auto">
          {sending ? (
            <button
              type="button"
              onClick={stopGeneration}
              title="Stop Prime"
              className="h-14 w-14 rounded-full bg-gradient-to-br from-rose-500 to-red-600 text-white flex items-center justify-center shadow-[0_0_32px_rgba(244,63,94,0.55)] ring-2 ring-rose-300/40"
            >
              <FaStop className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleMic}
              title={listening ? 'Stop listening' : 'Speak to Prime'}
              className={`h-14 w-14 rounded-full flex items-center justify-center transition-all ring-2 ${
                listening
                  ? 'bg-gradient-to-br from-cyan-400 to-sky-500 text-white ring-cyan-200/70 shadow-[0_0_38px_rgba(34,211,238,0.75)] animate-pulse'
                  : 'bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-600 text-white ring-sky-300/40 shadow-[0_0_30px_rgba(56,189,248,0.45)] hover:scale-105'
              }`}
            >
              {listening ? (
                <FaMicrophoneSlash className="h-5 w-5" />
              ) : (
                <FaMicrophone className="h-5 w-5" />
              )}
            </button>
          )}
        </DraggableOrb>

        {/* Draggable Model Selector Pill (Auto Default) */}
        <DraggableOrb storageKey="model_pill" constraintsRef={stageRef} className="pointer-events-auto">
          <div className="relative" ref={modelMenuRef}>
            <button
              type="button"
              onClick={() => setModelMenuOpen((v) => !v)}
              className={`h-11 inline-flex items-center gap-1.5 rounded-full border px-3.5 text-[11.5px] font-semibold backdrop-blur-2xl shadow-lg transition-all ${
                isDark
                  ? 'border-white/15 bg-slate-950/75 text-sky-100 hover:border-cyan-400/50'
                  : 'border-[#1e64c8]/20 bg-white/85 text-[#0c2754] hover:bg-white'
              }`}
            >
              <FaBolt className="h-3 w-3 text-cyan-400" />
              <span className="max-w-[90px] truncate">{currentTierLabel}</span>
              <FaChevronDown className="h-2.5 w-2.5 opacity-60" />
            </button>

            <AnimatePresence>
              {modelMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  className={`absolute right-0 bottom-13 z-50 w-64 rounded-2xl border p-1.5 shadow-2xl backdrop-blur-2xl ${
                    isDark
                      ? 'border-white/15 bg-slate-950/95 text-white'
                      : 'border-[#1e64c8]/20 bg-white/95 text-[#0c2754]'
                  }`}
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
                            ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-white'
                            : isDark
                            ? 'hover:bg-white/10 text-slate-100'
                            : 'hover:bg-sky-50 text-[#0c2754]'
                        }`}
                      >
                        <div>
                          <div className="text-[11.5px] font-semibold">{opt.label}</div>
                          <div
                            className={`text-[10px] ${
                              selected
                                ? 'text-sky-100'
                                : isDark
                                ? 'text-slate-400'
                                : 'text-neutral-500'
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
        </DraggableOrb>

        {/* Draggable Transcript Visibility Toggle (when messages exist) */}
        {messages.length > 0 && (
          <DraggableOrb storageKey="chat_toggle" constraintsRef={stageRef} className="pointer-events-auto">
            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              title={showTranscript ? 'Focus on Prime character' : 'Show messages'}
              className={`h-11 w-11 rounded-full border flex items-center justify-center backdrop-blur-2xl shadow-lg transition-all ${
                showTranscript
                  ? isDark
                    ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-300'
                    : 'border-[#1e64c8]/40 bg-sky-100 text-[#1e64c8]'
                  : isDark
                  ? 'border-white/15 bg-slate-950/75 text-slate-300'
                  : 'border-[#1e64c8]/20 bg-white/85 text-[#0c2754]'
              }`}
            >
              <FaCommentDots className="h-4 w-4" />
            </button>
          </DraggableOrb>
        )}
      </div>
    </div>
  );
}