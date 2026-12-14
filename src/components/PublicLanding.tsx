import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FaArrowRight, FaCircleExclamation, FaLock, FaXmark } from 'react-icons/fa6';
import { supabase } from '../lib/supabase';
import { NeonStageBackground } from './NeonStageBackground';
import { PrimeAvatar } from './PrimeAvatar';

export function PublicLanding() {
  const [vaultOpen, setVaultOpen] = useState(() =>
    typeof window !== 'undefined' && window.location.search.includes('vault=1')
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [pulseKey, setPulseKey] = useState(1);

  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setVaultOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleAvatarTap = () => {
    setPulseKey((k) => k + 1);
    tapCountRef.current += 1;
    if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      setVaultOpen(true);
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 650);
  };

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

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center px-6 text-center overflow-hidden">
      <NeonStageBackground theme="dark" accent="aurora" state="idle" pulseKey={pulseKey} />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center"
      >
        <PrimeAvatar
          state="idle"
          size="stage"
          darkSurface
          showStatusPill={false}
          onTap={handleAvatarTap}
        />

        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.45 }}
          className="mt-8 text-2xl sm:text-3xl font-semibold tracking-tight text-white"
        >
          Hey, I'm{' '}
          <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-indigo-400 bg-clip-text text-transparent">
            Fexzy Prime
          </span>
          .
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.28, duration: 0.45 }}
          className="mt-2 text-xs sm:text-sm font-medium text-sky-100/70 tracking-wide"
        >
          The prime version of Fexzy.
        </motion.p>
      </motion.div>

      {/* Private Vault Modal (hidden from normal visitors; opens on triple-tap or Ctrl+Shift+L) */}
      <AnimatePresence>
        {vaultOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setVaultOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md px-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-3xl border border-sky-400/25 bg-slate-950/90 p-6 text-left shadow-2xl backdrop-blur-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 text-white">
                  <FaLock className="h-3.5 w-3.5 text-cyan-400" />
                  <span className="text-xs font-semibold">Owner Vault</span>
                </div>
                <button
                  type="button"
                  onClick={() => setVaultOpen(false)}
                  className="h-7 w-7 rounded-lg text-slate-400 hover:bg-white/10 flex items-center justify-center"
                >
                  <FaXmark className="h-3.5 w-3.5" />
                </button>
              </div>

              <form onSubmit={handleSignIn} className="space-y-3">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
                />

                {authError && (
                  <div className="flex items-start gap-1.5 rounded-xl bg-rose-500/15 border border-rose-400/30 px-2.5 py-2 text-[11px] text-rose-200">
                    <FaCircleExclamation className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 via-sky-500 to-indigo-500 px-3 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 transition-all shadow-lg"
                >
                  <span>{signingIn ? 'Waking Machine...' : 'Enter Fexzy Prime'}</span>
                  <FaArrowRight className="h-3 w-3" />
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}