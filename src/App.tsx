import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FaBars,
  FaXmark,
  FaCommentDots,
  FaDatabase,
  FaShieldHalved,
  FaSliders,
  FaRightFromBracket,
  FaArrowRight,
  FaCircleExclamation,
  FaPlus,
  FaTrash,
} from 'react-icons/fa6';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { TextSkeleton } from './components/ui/Skeleton';
import { PrimeAvatar } from './components/PrimeAvatar';
import { ChatView } from './components/ChatView';
import { MemoryView } from './components/MemoryView';
import { ApprovalsView } from './components/ApprovalsView';
import { ControlView } from './components/ControlView';
import type { ChatMode, Conversation, DeviceStatus } from './types/prime';

type NavTab = 'chat' | 'memory' | 'approvals' | 'control';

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

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('chat');
  const [device, setDevice] = useState<DeviceStatus | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<number>(0);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [convsLoading, setConvsLoading] = useState(false);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [activeMode, setActiveMode] = useState<ChatMode>('general');
  const [activeModelLabel, setActiveModelLabel] = useState<string>('Auto');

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
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'device_status' },
        () => refreshSystemStatus()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'approval_queue' },
        () => refreshSystemStatus()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channelSub);
    };
  }, [session]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSigningIn(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) setAuthError(error.message);
    setSigningIn(false);
  };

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
      <div className="min-h-screen bg-gradient-to-br from-[#e6f3ff] via-[#f4f9ff] to-[#dceeff] flex items-center justify-center px-4">
        <div className="w-full max-w-xs rounded-2xl bg-white/80 backdrop-blur-xl border border-[#1e64c8]/15 p-5 shadow-sm flex items-center gap-3">
          <PrimeAvatar state="thinking" size="sm" showStatusPill={false} />
          <div>
            <p className="text-xs font-semibold text-[#0c2754]">Fexzy Prime</p>
            <div className="mt-1">
              <TextSkeleton width="w-28" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#e4f2ff] via-[#f5faff] to-[#d6ebff] flex items-center justify-center px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-xs rounded-3xl bg-white/85 backdrop-blur-xl border border-[#1e64c8]/15 p-6 shadow-[0_12px_40px_rgba(12,39,84,0.08)]"
        >
          <div className="flex flex-col items-center text-center mb-5">
            <PrimeAvatar state="idle" size="md" showStatusPill={false} />
            <h1 className="mt-3 text-sm font-semibold tracking-tight text-[#0c2754]">
              Fexzy Prime
            </h1>
            <p className="text-[11px] font-medium text-[#1e64c8]">
              Private Neural Vault
            </p>
          </div>

          <form onSubmit={handleSignIn} className="space-y-3">
            <div>
              <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="yo@fexzy.me"
                className="w-full rounded-xl border border-[#1e64c8]/20 bg-white px-3 py-2 text-xs text-[#0c2754] placeholder:text-neutral-400 focus:border-[#1e64c8] focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#1e64c8]/20 bg-white px-3 py-2 text-xs text-[#0c2754] placeholder:text-neutral-400 focus:border-[#1e64c8] focus:outline-none transition-colors"
              />
            </div>

            {authError && (
              <div className="flex items-start gap-1.5 rounded-xl bg-red-50 border border-red-200/70 px-2.5 py-2 text-[11px] text-red-700">
                <FaCircleExclamation className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="w-full mt-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1e64c8] to-[#0c2754] px-3 py-2 text-xs font-medium text-white hover:opacity-95 disabled:opacity-50 transition-all shadow-sm"
            >
              <span>{signingIn ? 'Authenticating...' : 'Wake Fexzy Prime'}</span>
              <FaArrowRight className="h-3 w-3" />
            </button>
          </form>
        </motion.div>
      </div>
    );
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
    <div className="h-dvh flex flex-col bg-gradient-to-br from-[#eaf4ff] via-[#f7fbff] to-[#dfeeff] overflow-hidden">
      {/* Minimal Floating Header */}
      <header className="shrink-0 z-20 px-4 h-12 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu"
          className="relative h-8 w-8 rounded-xl border border-[#1e64c8]/15 bg-white/80 backdrop-blur-xl text-[#0c2754] flex items-center justify-center shadow-xs hover:bg-white transition-colors"
        >
          <FaBars className="h-3.5 w-3.5" />
          {pendingApprovals > 0 && (
            <span className="absolute -top-1 -right-1 h-4 min-w-[16px] rounded-full bg-amber-400 text-[#0c2754] px-1 text-[9px] font-bold flex items-center justify-center shadow-xs">
              {pendingApprovals}
            </span>
          )}
        </button>

        <div className="inline-flex items-center gap-2 rounded-full border border-[#1e64c8]/15 bg-white/75 backdrop-blur-xl px-3 py-1 shadow-xs">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              device?.is_online ? 'bg-emerald-500' : 'bg-sky-400'
            }`}
          />
          <span className="text-[11px] font-semibold text-[#0c2754]">
            {activeTab === 'chat'
              ? MODE_LABELS[activeMode]
              : navItems.find((n) => n.id === activeTab)?.label}
          </span>
          <span className="text-[10px] text-[#1e64c8] font-medium">
            · {activeTab === 'chat' ? activeModelLabel : device?.is_online ? 'Online' : 'Cloud'}
          </span>
        </div>

        <div className="w-8" />
      </header>

      {/* Main Content */}
      <main className="min-h-0 flex-1 overflow-hidden">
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
                onActiveConvChange={(id) => {
                  setActiveConvId(id);
                  loadConversations();
                }}
                onModeChange={setActiveMode}
                onActiveModelChange={setActiveModelLabel}
              />
            )}

            {activeTab === 'memory' && (
              <div className="h-full overflow-y-auto mx-auto max-w-5xl px-4 pb-8 pt-1">
                <MemoryView />
              </div>
            )}

            {activeTab === 'approvals' && (
              <div className="h-full overflow-y-auto mx-auto max-w-5xl px-4 pb-8 pt-1">
                <ApprovalsView onApprovalResolved={refreshSystemStatus} />
              </div>
            )}

            {activeTab === 'control' && (
              <div className="h-full overflow-y-auto mx-auto max-w-5xl px-4 pb-8 pt-1">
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
              className="fixed inset-0 z-40 bg-[#0c2754]/20 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] flex flex-col border-r border-[#1e64c8]/15 bg-white/90 backdrop-blur-2xl p-4 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3.5 border-b border-[#1e64c8]/10">
                <div className="flex items-center gap-2.5">
                  <PrimeAvatar state="idle" size="sm" showStatusPill={false} />
                  <div>
                    <p className="text-xs font-semibold text-[#0c2754]">Fexzy Prime</p>
                    <p className="text-[10px] font-medium text-[#1e64c8] flex items-center gap-1">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          device?.is_online ? 'bg-emerald-500' : 'bg-neutral-400'
                        }`}
                      />
                      {device?.is_online ? 'HP EliteBook Online' : 'Cloud Brain Active'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="h-7 w-7 rounded-lg text-[#0c2754]/70 hover:bg-[#1e64c8]/10 flex items-center justify-center transition-colors"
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
                        ? 'bg-[#0c2754] text-white shadow-sm'
                        : 'text-[#0c2754]/80 hover:bg-[#1e64c8]/[0.08]'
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
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-400">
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
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0c2754] px-2 py-1 text-[10.5px] font-medium text-white hover:bg-[#163f82] transition-colors"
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
                  <p className="text-[11px] text-neutral-400 px-2 py-2">
                    No threads yet.
                  </p>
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
                          ? 'bg-[#0c2754] text-white'
                          : 'hover:bg-[#1e64c8]/[0.07] text-[#0c2754]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FaCommentDots className="h-3 w-3 shrink-0 opacity-60" />
                        <span className="text-xs font-medium truncate">
                          {conv.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteConversation(conv.id, e)}
                        title="Delete thread"
                        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-white/20 transition-opacity"
                      >
                        <FaTrash className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-3 pt-3 border-t border-[#1e64c8]/10">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-200/70 bg-red-50/70 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100/70 transition-colors"
                >
                  <FaRightFromBracket className="h-3 w-3" />
                  <span>Lock Vault</span>
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}