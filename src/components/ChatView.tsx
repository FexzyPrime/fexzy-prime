import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Send,
  Plus,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Laptop,
  Trash2,
  AlertCircle,
  MessageSquare,
  SlidersHorizontal,
  Radio,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { streamPrimeChat } from '../lib/primeApi';
import { TextSkeleton } from './ui/Skeleton';
import { PrimeAvatar, type AvatarState } from './PrimeAvatar';
import type {
  ChatMessage,
  ChatMode,
  Conversation,
  DeviceStatus,
  ModelTier,
  WritingChannel,
} from '../types/prime';

const MODES: { id: ChatMode; label: string; engineHint: string }[] = [
  { id: 'general', label: 'General', engineHint: 'Claude' },
  { id: 'study', label: 'Study', engineHint: 'Gemini' },
  { id: 'coding', label: 'Building', engineHint: 'Claude Sonnet' },
  { id: 'marketing', label: 'Marketing', engineHint: 'Claude Sonnet' },
  { id: 'brainstorm', label: 'Brainstorm', engineHint: 'Claude Sonnet' },
  { id: 'video', label: 'Video / CapCut', engineHint: 'Claude' },
  { id: 'inbox', label: 'Inbox', engineHint: 'Claude' },
  { id: 'self_improve', label: 'Self-Improve', engineHint: 'Claude' },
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
  { id: 'gemini', label: 'Gemini' },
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

  // Voice & Living Avatar State
  const [listening, setListening] = useState(false);
  const [liveVoiceLoop, setLiveVoiceLoop] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [queuedNotice, setQueuedNotice] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const speechQueueRef = useRef<string[]>([]);
  const isSpeakingRef = useRef(false);
  const liveVoiceLoopRef = useRef(false);

  useEffect(() => {
    liveVoiceLoopRef.current = liveVoiceLoop;
  }, [liveVoiceLoop]);

  const avatarState: AvatarState = speaking
    ? 'speaking'
    : listening
    ? 'listening'
    : sending
    ? 'thinking'
    : 'idle';

  const activeModeObj = MODES.find((m) => m.id === mode) ?? MODES[0];
  const activeEngineLabel =
    tier !== 'auto'
      ? tier.charAt(0).toUpperCase() + tier.slice(1)
      : activeModeObj.engineHint;

  const stopAllSpeech = () => {
    speechQueueRef.current = [];
    isSpeakingRef.current = false;
    setSpeaking(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const pumpSpeechQueue = () => {
    if (isSpeakingRef.current || speechQueueRef.current.length === 0) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const nextSentence = speechQueueRef.current.shift();
    if (!nextSentence) return;

    isSpeakingRef.current = true;
    setSpeaking(true);

    const utterance = new SpeechSynthesisUtterance(nextSentence);
    utterance.rate = 1.04;
    utterance.pitch = 0.96;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => /natural|neural|google uk english male|daniel|guy|andrew/i.test(v.name)) ||
      voices.find((v) => v.lang.startsWith('en'));
    if (preferred) utterance.voice = preferred;

    utterance.onend = () => {
      isSpeakingRef.current = false;
      if (speechQueueRef.current.length > 0) {
        pumpSpeechQueue();
      } else {
        setSpeaking(false);
        if (liveVoiceLoopRef.current) {
          startListening(true);
        }
      }
    };

    utterance.onerror = () => {
      isSpeakingRef.current = false;
      setSpeaking(false);
    };

    window.speechSynthesis.speak(utterance);
  };

  const enqueueSpeech = (rawText: string) => {
    if (!autoSpeak) return;
    const cleaned = rawText
      .replace(/```[\s\S]*?```/g, ' Code block ready on screen. ')
      .replace(/[`*_#>]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return;
    speechQueueRef.current.push(cleaned);
    pumpSpeechQueue();
  };

  const loadConversations = async () => {
    setConvsLoading(true);
    const { data } = await supabase
      .from('conversations')
      .select('*')
      .eq('is_archived', false)
      .order('updated_at', { ascending: false })
      .limit(30);

    setConversations((data ?? []) as Conversation[]);
    setConvsLoading(false);
  };

  useEffect(() => {
    loadConversations();
    return () => {
      stopAllSpeech();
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
    stopAllSpeech();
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

  const startListening = (autoSendOnFinish = false) => {
    const SpeechRec =
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError('Voice recognition is not supported in this browser. Try Chrome or Edge.');
      setLiveVoiceLoop(false);
      return;
    }

    stopAllSpeech();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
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
      setLiveTranscript((finalSpoken + ' ' + interim).trim());
      if (finalSpoken.trim()) {
        setInput(finalSpoken.trim());
      }
    };

    rec.onerror = () => {
      setListening(false);
      setLiveTranscript('');
    };

    rec.onend = () => {
      setListening(false);
      setLiveTranscript('');
      const spoken = finalSpoken.trim();
      if (spoken && (autoSendOnFinish || liveVoiceLoopRef.current)) {
        sendMessageText(spoken);
      }
    };

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const toggleSingleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    } else {
      startListening(false);
    }
  };

  const toggleLiveVoiceMode = () => {
    if (liveVoiceLoop) {
      setLiveVoiceLoop(false);
      recognitionRef.current?.stop();
      setListening(false);
      stopAllSpeech();
    } else {
      setAutoSpeak(true);
      setLiveVoiceLoop(true);
      startListening(true);
    }
  };

  const sendMessageText = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    stopAllSpeech();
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

    let spokenBuffer = '';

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
          spokenBuffer += chunk;
          if (/[.!?]\s+$/.test(spokenBuffer) && spokenBuffer.length >= 28) {
            enqueueSpeech(spokenBuffer);
            spokenBuffer = '';
          }

          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId ? { ...m, content: m.content + chunk } : m
            )
          );
        },
        onDone: (done) => {
          if (spokenBuffer.trim()) {
            enqueueSpeech(spokenBuffer);
            spokenBuffer = '';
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
        await loadConversations();
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId));
      setError(err instanceof Error ? err.message : 'Unable to reach Prime.');
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessageText(input);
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 h-[calc(100vh-134px)] md:h-[calc(100vh-88px)]">
      {/* Left Rail: Living Prime Presence + Sessions */}
      <div className="lg:col-span-3 flex flex-col rounded-2xl bg-white/75 backdrop-blur-xl border border-[#1e64c8]/15 p-3.5 shadow-[0_8px_30px_rgba(12,39,84,0.05)] overflow-hidden">
        {/* Living Avatar Stage */}
        <div className="flex flex-col items-center text-center pb-3.5 border-b border-[#1e64c8]/10">
          <PrimeAvatar
            state={avatarState}
            size="lg"
            activeEngine={activeEngineLabel}
            modeLabel={activeModeObj.label}
          />

          {/* Live Voice & Speaker Controls */}
          <div className="mt-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleLiveVoiceMode}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-all shadow-sm ${
                liveVoiceLoop
                  ? 'bg-[#1e64c8] text-white ring-2 ring-sky-300'
                  : 'bg-[#0c2754] text-white hover:bg-[#163f82]'
              }`}
            >
              <Radio className={`h-3 w-3 ${liveVoiceLoop ? 'animate-pulse' : ''}`} />
              <span>{liveVoiceLoop ? 'Live Voice ON' : 'Talk to Prime'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (speaking) stopAllSpeech();
                setAutoSpeak((v) => !v);
              }}
              title={autoSpeak ? 'Mute Prime voice' : 'Unmute Prime voice'}
              className={`h-7 w-7 rounded-full border flex items-center justify-center transition-colors ${
                autoSpeak
                  ? 'border-[#1e64c8]/25 bg-sky-50 text-[#1e64c8]'
                  : 'border-black/10 bg-white text-neutral-400'
              }`}
            >
              {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
          </div>

          {liveTranscript && (
            <p className="mt-2 text-[11px] font-medium text-[#1e64c8] line-clamp-2 px-2">
              “{liveTranscript}”
            </p>
          )}
        </div>

        {/* Sessions Header */}
        <div className="flex items-center justify-between pt-3 mb-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Memory Threads
          </span>
          <button
            onClick={startNewChat}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0c2754] px-2 py-1 text-[11px] font-medium text-white hover:bg-[#163f82] transition-colors"
          >
            <Plus className="h-3 w-3" />
            <span>New</span>
          </button>
        </div>

        <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-y-auto pb-1 lg:pb-0">
          {convsLoading ? (
            <div className="space-y-2 py-1">
              <div className="px-2 py-1">
                <TextSkeleton width="w-32" />
              </div>
              <div className="px-2 py-1">
                <TextSkeleton width="w-24" />
              </div>
            </div>
          ) : conversations.length === 0 ? (
            <p className="text-[11px] text-neutral-400 px-1 py-2">
              No sessions yet. Speak or type to start.
            </p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => {
                  stopAllSpeech();
                  setActiveConvId(conv.id);
                  setMode(conv.mode);
                }}
                className={`group shrink-0 lg:shrink flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 cursor-pointer transition-colors ${
                  activeConvId === conv.id
                    ? 'bg-[#0c2754] text-white'
                    : 'hover:bg-[#1e64c8]/[0.07] text-[#0c2754]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MessageSquare className="h-3 w-3 shrink-0 opacity-65" />
                  <span className="text-xs font-medium truncate max-w-[140px] lg:max-w-none">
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

      {/* Main Neural Command Workspace */}
      <div className="lg:col-span-9 flex flex-col rounded-2xl bg-white/80 backdrop-blur-xl border border-[#1e64c8]/15 shadow-[0_8px_30px_rgba(12,39,84,0.05)] overflow-hidden">
        {/* Mode Switcher Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e64c8]/10 px-3.5 py-2.5 bg-gradient-to-r from-sky-50/60 via-white to-sky-50/40">
          <div className="flex items-center gap-1 overflow-x-auto">
            {MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all ${
                  mode === m.id
                    ? m.id === 'study'
                      ? 'bg-[#1e64c8] text-white shadow-sm'
                      : 'bg-[#0c2754] text-white shadow-sm'
                    : 'text-neutral-600 hover:bg-[#1e64c8]/[0.08]'
                }`}
              >
                <span>{m.label}</span>
                {m.id === 'study' && (
                  <span
                    className={`rounded px-1 text-[9px] font-semibold ${
                      mode === 'study'
                        ? 'bg-white/20 text-white'
                        : 'bg-sky-100 text-[#1e64c8]'
                    }`}
                  >
                    Gemini
                  </span>
                )}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowOptions((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
              showOptions
                ? 'border-[#0c2754] bg-[#0c2754] text-white'
                : 'border-[#1e64c8]/20 bg-white text-[#0c2754] hover:bg-sky-50'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>Engine & Tone</span>
          </button>
        </div>

        {/* Collapsible Tone / Model Override Bar */}
        {showOptions && (
          <div className="flex flex-wrap items-center gap-3 border-b border-[#1e64c8]/10 bg-sky-50/50 px-3.5 py-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-neutral-500">Tone:</span>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as WritingChannel)}
                className="rounded-md border border-[#1e64c8]/20 bg-white px-2 py-1 text-[11px] font-medium text-[#0c2754] focus:outline-none"
              >
                {CHANNELS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-medium text-neutral-500">Brain:</span>
              <div className="inline-flex rounded-md border border-[#1e64c8]/20 bg-white p-0.5">
                {TIERS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTier(t.id)}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      tier === t.id ? 'bg-[#0c2754] text-white' : 'text-neutral-600'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Laptop Offline Status Ribbon */}
        {device && !device.is_online && (
          <div className="flex items-center justify-between gap-2 bg-sky-50/80 border-b border-[#1e64c8]/10 px-3.5 py-1.5 text-[11px] text-[#0c2754]/80">
            <span className="flex items-center gap-1.5">
              <Laptop className="h-3 w-3 text-[#1e64c8]" />
              <span>
                HP EliteBook is <strong className="font-semibold">Offline</strong> — cloud intelligence & voice active; desktop tasks will queue.
              </span>
            </span>
          </div>
        )}

        {/* Messages Stream */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {msgsLoading ? (
            <div className="space-y-3">
              <div className="max-w-xs rounded-2xl bg-sky-50 px-3.5 py-2.5">
                <TextSkeleton width="w-40" />
              </div>
              <div className="max-w-sm rounded-2xl bg-sky-50 px-3.5 py-2.5">
                <TextSkeleton width="w-56" />
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <PrimeAvatar
                state={avatarState}
                size="md"
                activeEngine={activeEngineLabel}
                modeLabel={activeModeObj.label}
              />
              <h2 className="mt-3 text-sm font-semibold text-[#0c2754]">
                {mode === 'study'
                  ? 'Study Engine Ready (Google Gemini)'
                  : mode === 'coding'
                  ? 'Building Architecture Mode'
                  : mode === 'marketing'
                  ? 'Growth & Marketing War Room'
                  : mode === 'brainstorm'
                  ? 'Brainstorming Partner Online'
                  : 'Fexzy Prime Online'}
              </h2>
              <p className="mt-1 max-w-md text-xs text-neutral-500">
                {mode === 'study'
                  ? 'Drop any assignment, formula, or topic—Gemini breaks it down step-by-step while keeping Prime’s full context.'
                  : 'Tap "Talk to Prime" for live voice conversation, or type below to build, plan, draft, or brainstorm.'}
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className={`flex items-end gap-2 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="shrink-0 mb-1">
                    <PrimeAvatar
                      state={
                        msg.content === '' && sending
                          ? 'thinking'
                          : speaking && msg.id === messages[messages.length - 1]?.id
                          ? 'speaking'
                          : 'idle'
                      }
                      size="sm"
                    />
                  </div>
                )}

                <div
                  className={`max-w-[82%] sm:max-w-[76%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-br from-[#1e64c8] to-[#0c2754] text-white shadow-sm'
                      : 'bg-[#f2f7fd] text-[#0c2754] border border-[#1e64c8]/15'
                  }`}
                >
                  {msg.content ? (
                    msg.content
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[#1e64c8]">
                      <TextSkeleton width="w-24" />
                    </span>
                  )}

                  {msg.role === 'assistant' && msg.model_used && (
                    <div className="mt-2 pt-1.5 border-t border-[#1e64c8]/10 flex items-center gap-2 text-[10px] text-[#0c2754]/60">
                      <span className="font-semibold text-[#1e64c8]">
                        {msg.model_used.includes('gemini') ? 'Gemini' : 'Claude'} · {msg.model_used}
                      </span>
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

        {/* Error / Queue Feedback */}
        {error && (
          <div className="mx-3.5 mb-2 flex items-start gap-2 rounded-xl bg-red-50 border border-red-200/70 px-3 py-2 text-[11px] text-red-700">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {queuedNotice && (
          <div className="mx-3.5 mb-2 rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-[11px] font-medium text-[#0c2754]">
            {queuedNotice}
          </div>
        )}

        {/* Interactive Composer */}
        <form
          onSubmit={handleFormSubmit}
          className="border-t border-[#1e64c8]/10 bg-white/95 px-3 py-2.5 flex items-end gap-2"
        >
          <button
            type="button"
            onClick={toggleSingleMic}
            title="Dictate voice message"
            className={`h-8 w-8 shrink-0 rounded-xl flex items-center justify-center border transition-all ${
              listening
                ? 'bg-sky-500 border-sky-500 text-white animate-pulse'
                : 'border-[#1e64c8]/20 bg-sky-50/70 text-[#1e64c8] hover:bg-sky-100'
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
                sendMessageText(input);
              }
            }}
            placeholder={
              mode === 'study'
                ? 'Paste your assignment or question for Gemini...'
                : `Message Fexzy Prime (${activeModeObj.label})...`
            }
            className="flex-1 resize-none rounded-xl border border-[#1e64c8]/15 bg-[#f2f7fd]/70 px-3 py-2 text-xs text-[#0c2754] placeholder:text-neutral-400 focus:bg-white focus:border-[#1e64c8] focus:outline-none max-h-28"
          />

          {device && !device.is_online && input.trim().length > 0 && (
            <button
              type="button"
              onClick={handleQuickQueue}
              title="Queue for HP EliteBook"
              className="h-8 shrink-0 rounded-xl border border-[#1e64c8]/20 bg-white px-2.5 text-[11px] font-medium text-[#0c2754] hover:bg-sky-50 transition-colors"
            >
              Queue
            </button>
          )}

          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="h-8 w-8 shrink-0 rounded-xl bg-gradient-to-br from-[#1e64c8] to-[#0c2754] text-white flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition-all shadow-sm"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}