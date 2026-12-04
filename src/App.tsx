import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Laptop,
  ShieldCheck,
  Database,
  LogOut,
  Lock,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';

interface SystemSnapshot {
  deviceName: string;
  isOnline: boolean;
  remoteMode: string;
  factsCount: number;
  pendingApprovals: number;
  dbReady: boolean;
  dbError: string | null;
}

function TextSkeleton({ width = 'w-20' }: { width?: string }) {
  return (
    <span
      className={`inline-block h-3.5 ${width} rounded-md bg-black/10 animate-pulse align-middle`}
    />
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [dataLoading, setDataLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<SystemSnapshot | null>(null);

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

  useEffect(() => {
    if (!session) return;

    const loadLiveStatus = async () => {
      setDataLoading(true);
      try {
        const [deviceRes, factsRes, approvalsRes] = await Promise.all([
          supabase
            .from('device_status')
            .select('device_name, is_online, remote_mode')
            .eq('device_id', 'fexzy-elitebook')
            .maybeSingle(),
          supabase.from('core_facts').select('id', { count: 'exact', head: true }),
          supabase
            .from('approval_queue')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'pending'),
        ]);

        const firstError = deviceRes.error || factsRes.error || approvalsRes.error;

        if (firstError) {
          setSnapshot({
            deviceName: 'Not configured',
            isOnline: false,
            remoteMode: 'queue_only',
            factsCount: 0,
            pendingApprovals: 0,
            dbReady: false,
            dbError: firstError.message,
          });
        } else {
          setSnapshot({
            deviceName: deviceRes.data?.device_name ?? 'HP EliteBook x360',
            isOnline: Boolean(deviceRes.data?.is_online),
            remoteMode: deviceRes.data?.remote_mode ?? 'queue_only',
            factsCount: factsRes.count ?? 0,
            pendingApprovals: approvalsRes.count ?? 0,
            dbReady: true,
            dbError: null,
          });
        }
      } catch (err) {
        setSnapshot({
          deviceName: 'Unavailable',
          isOnline: false,
          remoteMode: 'queue_only',
          factsCount: 0,
          pendingApprovals: 0,
          dbReady: false,
          dbError: err instanceof Error ? err.message : 'Connection error',
        });
      } finally {
        setDataLoading(false);
      }
    };

    loadLiveStatus();
  }, [session]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSigningIn(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setAuthError(error.message);
    }
    setSigningIn(false);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSnapshot(null);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-xs rounded-2xl bg-white/75 backdrop-blur-xl border border-black/5 p-5 shadow-sm">
          <p className="text-xs font-medium text-neutral-500">Fexzy Prime</p>
          <div className="mt-2">
            <TextSkeleton width="w-36" />
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-xs rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
        >
          <div className="flex items-center gap-2 mb-5">
            <div className="h-7 w-7 rounded-lg bg-[#1d1d1f] text-white flex items-center justify-center">
              <Lock className="h-3.5 w-3.5" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-[#1d1d1f]">
                Fexzy Prime
              </h1>
              <p className="text-[11px] font-medium text-neutral-500">
                Private Vault Access
              </p>
            </div>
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
                placeholder="you@fexzy.me"
                className="w-full rounded-lg border border-black/10 bg-white/90 px-3 py-2 text-xs text-[#1d1d1f] placeholder:text-neutral-400 focus:border-[#1d1d1f] focus:outline-none transition-colors"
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
                className="w-full rounded-lg border border-black/10 bg-white/90 px-3 py-2 text-xs text-[#1d1d1f] placeholder:text-neutral-400 focus:border-[#1d1d1f] focus:outline-none transition-colors"
              />
            </div>

            {authError && (
              <div className="flex items-start gap-1.5 rounded-lg bg-red-50 border border-red-200/70 px-2.5 py-2 text-[11px] text-red-700">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="w-full mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1d1d1f] px-3 py-2 text-xs font-medium text-white hover:bg-black/85 disabled:opacity-50 transition-all"
            >
              <span>{signingIn ? 'Verifying...' : 'Unlock Prime'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-5 sm:py-8">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-2xl space-y-4"
      >
        <header className="flex items-center justify-between rounded-2xl bg-white/75 backdrop-blur-xl border border-black/[0.06] px-4 py-3 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-[#1d1d1f] text-white flex items-center justify-center text-xs font-semibold">
              FP
            </div>
            <div>
              <h1 className="text-xs font-semibold tracking-tight text-[#1d1d1f]">
                Fexzy Prime
              </h1>
              <p className="text-[11px] text-neutral-500">{session.user.email}</p>
            </div>
          </div>

          <button
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-[11px] font-medium text-neutral-700 hover:bg-neutral-50 transition-colors"
          >
            <LogOut className="h-3 w-3" />
            <span>Lock</span>
          </button>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-medium text-neutral-500">Supabase Vault</span>
              <Database className="h-3.5 w-3.5 text-neutral-400" />
            </div>
            <p className="text-sm font-semibold text-[#1d1d1f]">
              {dataLoading ? (
                <TextSkeleton width="w-24" />
              ) : snapshot?.dbReady ? (
                'Connected'
              ) : (
                'Schema Needed'
              )}
            </p>
            <p className="mt-1 text-[11px] text-neutral-500">
              {dataLoading ? (
                <TextSkeleton width="w-28" />
              ) : snapshot?.dbReady ? (
                'Single-user RLS active'
              ) : (
                'Run SQL setup in Supabase'
              )}
            </p>
          </div>

          <div className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-medium text-neutral-500">Laptop Node</span>
              <Laptop className="h-3.5 w-3.5 text-neutral-400" />
            </div>
            <p className="text-sm font-semibold text-[#1d1d1f] flex items-center gap-1.5">
              {dataLoading ? (
                <TextSkeleton width="w-20" />
              ) : (
                <>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      snapshot?.isOnline ? 'bg-emerald-500' : 'bg-neutral-300'
                    }`}
                  />
                  {snapshot?.isOnline ? 'Online' : 'Offline'}
                </>
              )}
            </p>
            <p className="mt-1 text-[11px] text-neutral-500 truncate">
              {dataLoading ? <TextSkeleton width="w-32" /> : snapshot?.deviceName}
            </p>
          </div>

          <div className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-medium text-neutral-500">Memory & Queue</span>
              <ShieldCheck className="h-3.5 w-3.5 text-neutral-400" />
            </div>
            <p className="text-sm font-semibold text-[#1d1d1f]">
              {dataLoading ? (
                <TextSkeleton width="w-16" />
              ) : (
                `${snapshot?.factsCount ?? 0} Facts`
              )}
            </p>
            <p className="mt-1 text-[11px] text-neutral-500">
              {dataLoading ? (
                <TextSkeleton width="w-24" />
              ) : (
                `${snapshot?.pendingApprovals ?? 0} pending approvals`
              )}
            </p>
          </div>
        </div>

        {snapshot?.dbError && (
          <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3.5 py-2.5 text-xs text-amber-900">
            <p className="font-semibold">Database message:</p>
            <p className="mt-0.5 text-[11px] opacity-90">{snapshot.dbError}</p>
          </div>
        )}
      </motion.div>
    </div>
  );
}