import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  MessageSquare,
  Brain,
  ShieldCheck,
  Sliders,
  LogOut,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { TextSkeleton } from './components/ui/Skeleton';
import { PrimeAvatar } from './components/PrimeAvatar';
import { ChatView } from './components/ChatView';
import { MemoryView } from './components/MemoryView';
import { ApprovalsView } from './components/ApprovalsView';
import { ControlView } from './components/ControlView';
import type { DeviceStatus } from './types/prime';

type NavTab = 'chat' | 'memory' | 'approvals' | 'control';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('chat');
  const [device, setDevice] = useState<DeviceStatus | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<number>(0);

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

  useEffect(() => {
    if (!session) return;
    refreshSystemStatus();

    const channel = supabase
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
      supabase.removeChannel(channel);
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
    await supabase.auth.signOut();
    setDevice(null);
  };

  const handleQueueLaptopTask = async (instruction: string) => {
    await supabase.from('task_queue').insert({
      device_id: 'fexzy-elitebook',
      task_type: 'custom',
      instruction,
      status: 'queued',
    });
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#e6f3ff] via-[#f4f9ff] to-[#dceeff] flex items-center justify-center px-4">
        <div className="w-full max-w-xs rounded-2xl bg-white/80 backdrop-blur-xl border border-[#1e64c8]/15 p-5 shadow-sm flex items-center gap-3">
          <PrimeAvatar state="thinking" size="sm" />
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
            <PrimeAvatar state="idle" size="md" />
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
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="w-full mt-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1e64c8] to-[#0c2754] px-3 py-2 text-xs font-medium text-white hover:opacity-95 disabled:opacity-50 transition-all shadow-sm"
            >
              <span>{signingIn ? 'Authenticating...' : 'Wake Fexzy Prime'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'chat', label: 'Prime', icon: <MessageSquare className="h-3.5 w-3.5" /> },
    { id: 'memory', label: 'Memory', icon: <Brain className="h-3.5 w-3.5" /> },
    {
      id: 'approvals',
      label: 'Approvals',
      icon: <ShieldCheck className="h-3.5 w-3.5" />,
      badge: pendingApprovals > 0 ? pendingApprovals : undefined,
    },
    { id: 'control', label: 'Control', icon: <Sliders className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#eaf4ff] via-[#f6faff] to-[#dfeeff] pb-16 md:pb-6">
      {/* Top Frosted Glass Bar */}
      <header className="sticky top-0 z-30 border-b border-[#1e64c8]/15 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto max-w-6xl px-4 h-12 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <PrimeAvatar state="idle" size="sm" />
            <span className="text-xs font-semibold tracking-tight text-[#0c2754]">
              Fexzy Prime
            </span>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                device?.is_online
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                  : 'bg-sky-50 text-[#0c2754]/70 border border-[#1e64c8]/15'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  device?.is_online ? 'bg-emerald-500' : 'bg-neutral-400'
                }`}
              />
              {device?.is_online ? 'Laptop Online' : 'Laptop Offline'}
            </span>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                  activeTab === item.id
                    ? 'bg-[#0c2754] text-white shadow-sm'
                    : 'text-[#0c2754]/75 hover:bg-[#1e64c8]/[0.08] hover:text-[#0c2754]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge && (
                  <span className="rounded-full bg-amber-400 text-[#0c2754] px-1.5 text-[10px] font-semibold">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <button
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1e64c8]/20 bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#0c2754] hover:bg-sky-50 transition-colors"
          >
            <LogOut className="h-3 w-3" />
            <span>Lock</span>
          </button>
        </div>
      </header>

      {/* Main Content with Smooth Page Landing Animations */}
      <main className="mx-auto max-w-6xl px-4 pt-3.5">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeTab === 'chat' && (
              <ChatView device={device} onQueueLaptopTask={handleQueueLaptopTask} />
            )}
            {activeTab === 'memory' && <MemoryView />}
            {activeTab === 'approvals' && (
              <ApprovalsView onApprovalResolved={refreshSystemStatus} />
            )}
            {activeTab === 'control' && (
              <ControlView device={device} onDeviceUpdated={refreshSystemStatus} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#1e64c8]/15 bg-white/85 backdrop-blur-xl px-2 py-1.5">
        <div className="grid grid-cols-4 gap-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition-colors ${
                activeTab === item.id ? 'bg-[#0c2754] text-white' : 'text-[#0c2754]/70'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge && (
                <span className="absolute top-1 right-4 h-4 min-w-[16px] rounded-full bg-amber-400 text-[#0c2754] px-1 text-[9px] font-bold flex items-center justify-center">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
} 