import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FaBars,
  FaXmark,
  FaCommentDots,
  FaDatabase,
  FaShieldHalved,
  FaSliders,
  FaRightFromBracket,
  FaPlus,
  FaTrash,
} from 'react-icons/fa6';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { TextSkeleton } from './components/ui/Skeleton';
import { NeonStageBackground } from './components/NeonStageBackground';
import { PublicLanding } from './components/PublicLanding';
import { PrimeAvatar, type AvatarState } from './components/PrimeAvatar';
import { DraggableOrb } from './components/DraggableOrb';
import { ChatView } from './components/ChatView';
import { MemoryView } from './components/MemoryView';
import { ApprovalsView } from './components/ApprovalsView';
import { ControlView } from './components/ControlView';
import type {
  ChatMode,
  Conversation,
  DeviceStatus,
  PrimeThemeConfig,
} from './types/prime';

type NavTab = 'chat' | 'memory' | 'approvals' | 'control';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('chat');
  const [device, setDevice] = useState<DeviceStatus | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<number>(0);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [convsLoading, setConvsLoading] = useState(false);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [activeMode, setActiveMode] = useState<ChatMode>('general');
  const [activeModelLabel, setActiveModelLabel] = useState<string>('Auto');

  // Global Visual State (Voice/Command Controlled by Prime)
  const [themeConfig, setThemeConfig] = useState<PrimeThemeConfig>(() => {
    try {
      const saved = localStorage.getItem('prime_theme_config');
      if (saved) return JSON.parse(saved) as PrimeThemeConfig;
    } catch {
      // ignore
    }
    return { theme: 'dark', accent: 'aurora' };
  });
  const [avatarState, setAvatarState] = useState<AvatarState>('idle');
  const [pulseKey, setPulseKey] = useState(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const isDark = themeConfig.theme === 'dark';

  const applyThemeCommand = (cmd: Partial<PrimeThemeConfig>) => {
    setThemeConfig((prev) => {
      const next: PrimeThemeConfig = {
        theme: cmd.theme === 'light' || cmd.theme === 'dark' ? cmd.theme : prev.theme,
        accent: cmd.accent || prev.accent,
      };
      try {
        localStorage.setItem('prime_theme_config', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const refreshSystemStatus = async () => {
    const [devRes, appRes] = await Promise.all([
      supabase
        .from('device_status')
        .select('*')
        .eq('device_id', 'fexzy-elitebook')
        .maybeSingle(),
      supabase
        .from('approval_queue')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending'),
    ]);

    if (devRes.data) setDevice(devRes.data as DeviceStatus);
    setPendingApprovals(appRes.count ?? 0);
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
    if (!session) return;
    refreshSystemStatus();
    loadConversations();

    const channelSub = supabase
      .channel('prime-realtime-state')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'device_status' }, () =>
        refreshSystemStatus()
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'approval_queue' }, () =>
        refreshSystemStatus()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channelSub);
    };
  }, [session]);

  const handleSignOut = async () => {
    setDrawerOpen(false);
    await supabase.auth.signOut();
    setDevice(null);
  };

  const handleDeleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await supabase.from('conversations').delete().eq('id', id);
    if (activeConvId === id) {
      setActiveConvId(null);
      setActiveMode('general');
    }
    setConversations((prev) => prev.filter((c) => c.id !== id));
  };

  if (authLoading) {
    return (
      <div className="min-h-dvh w-full bg-[#01030a] flex items-center justify-center">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-blue-400/20 bg-blue-950/30 px-4 py-1.5">
          <span className="h-2 w-2 rounded-full bg-blue-400 animate-pulse" />
          <span className="font-display text-xs font-medium tracking-wide text-blue-100">
            Fexzy Prime
          </span>
        </div>
      </div>
    );
  }

  // Public visitors see only the clean animated landing page
  if (!session) {
    return <PublicLanding />;
  }

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'chat', label: 'Prime', icon: <FaCommentDots className="h-3.5 w-3.5" /> },
    { id: 'memory', label: 'Memory', icon: <FaDatabase className="h-3.5 w-3.5" /> },
    {
      id: 'approvals',
      label: 'Approvals',
      icon: <FaShieldHalved className="h-3.5 w-3.5" />,
      badge: pendingApprovals > 0 ? pendingApprovals : undefined,
    },
    { id: 'control', label: 'Control', icon: <FaSliders className="h-3.5 w-3.5" /> },
  ];

  return (
    <div
      ref={stageRef}
      className={`relative h-dvh w-screen flex flex-col overflow-hidden transition-colors duration-500 ${
        isDark ? 'bg-[#01030a]' : 'bg-[#f3f7ff]'
      }`}
    >
      {/* Abyssal Midnight-Navy & Sweeping Cobalt Light Arc (z-0) */}
      <NeonStageBackground
        theme={themeConfig.theme}
        accent={themeConfig.accent}
        state={avatarState}
        pulseKey={pulseKey}
      />

      {/* Draggable Floating Drawer Trigger (z-30) */}
      <div className="fixed top-4 left-4 z-30">
        <DraggableOrb storageKey="drawer_btn" constraintsRef={stageRef}>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className={`relative h-10 w-10 rounded-full border backdrop-blur-xl flex items-center justify-center shadow-lg transition-all ${
              isDark
                ? 'border-blue-400/20 bg-[#040a1d]/80 text-blue-100 hover:border-blue-400/50'
                : 'border-blue-600/20 bg-white/85 text-[#0c2754] hover:bg-white'
            }`}
          >
            <FaBars className="h-3.5 w-3.5" />
            {pendingApprovals > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-[16px] rounded-full bg-amber-400 text-[#0c2754] px-1 text-[9px] font-bold flex items-center justify-center">
                {pendingApprovals}
              </span>
            )}
          </button>
        </DraggableOrb>
      </div>

      {/* Main Spatial Workspace (z-10 above NeonStageBackground) */}
      <main className="relative z-10 min-h-0 flex-1 overflow-hidden pt-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="h-full"
          >
            {activeTab === 'chat' && (
              <ChatView
                activeConvId={activeConvId}
                mode={activeMode}
                themeConfig={themeConfig}
                stageRef={stageRef}
                onActiveConvChange={(id) => {
                  setActiveConvId(id);
                  loadConversations();
                }}
                onModeChange={setActiveMode}
                onActiveModelChange={setActiveModelLabel}
                onAvatarStateChange={setAvatarState}
                onPulseTrigger={() => setPulseKey((k) => k + 1)}
                onThemeCommand={applyThemeCommand}
              />
            )}

            {activeTab === 'memory' && (
              <div className="h-full overflow-y-auto mx-auto max-w-5xl px-4 pb-8 pt-12">
                <MemoryView />
              </div>
            )}

            {activeTab === 'approvals' && (
              <div className="h-full overflow-y-auto mx-auto max-w-5xl px-4 pb-8 pt-12">
                <ApprovalsView onApprovalResolved={refreshSystemStatus} />
              </div>
            )}

            {activeTab === 'control' && (
              <div className="h-full overflow-y-auto mx-auto max-w-5xl px-4 pb-8 pt-12">
                <ControlView device={device} onDeviceUpdated={refreshSystemStatus} />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Slide-Over Frosted Glass Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 z-40 bg-black/55 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] flex flex-col border-r p-4 shadow-2xl backdrop-blur-2xl ${
                isDark
                  ? 'border-blue-400/15 bg-[#030818]/94 text-white'
                  : 'border-blue-600/15 bg-white/94 text-[#0c2754]'
              }`}
            >
              <div
                className={`flex items-center justify-between pb-3.5 border-b ${
                  isDark ? 'border-blue-400/15' : 'border-blue-600/10'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <PrimeAvatar state="idle" size="sm" darkSurface={isDark} showStatusPill={false} />
                  <div>
                    <p className="font-display text-xs font-semibold tracking-tight">
                      Fexzy Prime
                    </p>
                    <p className="font-mono-tech text-[10px] font-medium text-blue-400">
                      {device?.is_online ? 'HP EliteBook Online' : activeModelLabel}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close drawer"
                  className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors ${
                    isDark ? 'text-slate-400 hover:bg-white/10' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <FaXmark className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3 space-y-1">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setDrawerOpen(false);
                    }}
                    className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-all ${
                      activeTab === item.id
                        ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-md'
                        : isDark
                        ? 'text-slate-300 hover:bg-white/[0.06]'
                        : 'text-[#0c2754]/80 hover:bg-blue-600/[0.08]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {item.badge && (
                      <span className="rounded-full bg-amber-400 text-[#0c2754] px-1.5 py-0.5 text-[10px] font-bold">
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div className="mt-5 flex items-center justify-between px-1">
                <span className="font-mono-tech text-[10px] font-medium uppercase tracking-wider opacity-50">
                  Threads
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('chat');
                    setActiveConvId(null);
                    setActiveMode('general');
                    setDrawerOpen(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-500/20 border border-blue-400/30 px-2 py-1 text-[10.5px] font-medium text-blue-300 hover:bg-blue-500/30 transition-colors"
                >
                  <FaPlus className="h-2.5 w-2.5" />
                  <span>New</span>
                </button>
              </div>

              <div className="mt-2 flex-1 overflow-y-auto space-y-1 pr-0.5">
                {convsLoading ? (
                  <div className="space-y-2 py-1 px-1">
                    <TextSkeleton width="w-36" />
                    <TextSkeleton width="w-28" />
                  </div>
                ) : conversations.length === 0 ? (
                  <p className="text-[11px] opacity-50 px-2 py-2">No threads yet.</p>
                ) : (
                  conversations.map((conv) => (
                    <div
                      key={conv.id}
                      onClick={() => {
                        setActiveTab('chat');
                        setActiveConvId(conv.id);
                        setActiveMode(conv.mode);
                        setDrawerOpen(false);
                      }}
                      className={`group flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 cursor-pointer transition-colors ${
                        activeConvId === conv.id && activeTab === 'chat'
                          ? 'bg-blue-500/20 border border-blue-400/25 font-semibold'
                          : isDark
                          ? 'hover:bg-white/[0.05] text-slate-300'
                          : 'hover:bg-blue-50 text-[#0c2754]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FaCommentDots className="h-3 w-3 shrink-0 opacity-55" />
                        <span className="text-xs truncate">{conv.title}</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteConversation(conv.id, e)}
                        title="Delete thread"
                        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-white/15 transition-opacity"
                      >
                        <FaTrash className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div
                className={`mt-3 pt-3 border-t ${
                  isDark ? 'border-blue-400/15' : 'border-blue-600/10'
                }`}
              >
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/20 transition-colors"
                >
                  <FaRightFromBracket className="h-3 w-3" />
                  <span>Lock Machine</span>
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}