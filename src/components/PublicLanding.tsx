import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { NeonStageBackground } from './NeonStageBackground';

export function PublicLanding() {
  const [vaultOpen, setVaultOpen] = useState(
    () => typeof window !== 'undefined' && window.location.search.includes('vault=1')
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
      if (e.key === 'Escape') {
        setVaultOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleHeadlineTap = () => {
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
    <div className="relative min-h-dvh w-full bg-[#01030a] flex flex-col items-center justify-center px-6 text-center overflow-hidden select-none">
      <NeonStageBackground theme="dark" accent="aurora" state="idle" pulseKey={pulseKey} />

      <div
        onClick={handleHeadlineTap}
        className="relative z-10 max-w-3xl flex flex-col items-center cursor-default"
      >
        {/* Minimal Pulse Pill */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-950/30 px-3.5 py-1 backdrop-blur-md"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-blue-400 animate-pulse" />
          <span className="font-mono-tech text-[10.5px] font-medium tracking-[0.22em] uppercase text-blue-200/80">
            FEXZY PRIME
          </span>
        </motion.div>

        {/* Kinetic Unbounded Display Headline */}
        <h1 className="font-display text-2xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-white leading-[1.2] flex flex-wrap items-center justify-center gap-x-3.5 gap-y-2">
          <motion.span
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="inline-block"
          >
            Hey,
          </motion.span>

          <motion.span
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="inline-block"
          >
            I'm
          </motion.span>

          <motion.span
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="inline-block bg-gradient-to-r from-white via-blue-200 to-blue-400 bg-clip-text text-transparent"
          >
            Fexzy Prime.
          </motion.span>

          <motion.span
            initial={{ opacity: 0, scale: 0.4, rotate: -18 }}
            animate={{
              opacity: 1,
              scale: 1,
              rotate: [0, 16, -8, 12, 0],
            }}
            transition={{
              opacity: { duration: 0.35, delay: 0.48 },
              scale: { duration: 0.45, delay: 0.48 },
              rotate: { duration: 1.15, delay: 0.62, ease: 'easeInOut' },
            }}
            className="inline-block origin-bottom-right"
            aria-hidden="true"
          >
            👋
          </motion.span>
        </h1>

        {/* Sweeping Cobalt Light Rule */}
        <motion.div
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mt-7 h-[1.5px] w-32 bg-gradient-to-r from-transparent via-blue-400/80 to-transparent"
        />

        {/* Animated Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: [0, 0.92, 0.68, 0.92], y: 0 }}
          transition={{
            y: { duration: 0.65, delay: 0.56, ease: [0.22, 1, 0.36, 1] },
            opacity: { duration: 4.5, delay: 0.56, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="mt-5 text-sm sm:text-base font-medium tracking-wide text-blue-100/75"
        >
          The prime version of Fexzy.
        </motion.p>
      </div>

      {/* Hidden Owner Vault Modal (triple-tap headline or Ctrl+Shift+L) */}
      <AnimatePresence>
        {vaultOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setVaultOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md px-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-3xl border border-blue-400/25 bg-[#040a1d]/95 p-6 text-left shadow-2xl backdrop-blur-xl"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="font-display text-xs font-semibold tracking-tight text-white">
                  Fexzy Prime
                </span>
                <button
                  type="button"
                  onClick={() => setVaultOpen(false)}
                  aria-label="Close"
                  className="h-7 w-7 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white flex items-center justify-center text-sm font-medium transition-colors"
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleSignIn} className="space-y-3">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className="w-full rounded-xl border border-blue-400/20 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-xl border border-blue-400/20 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
                />

                {authError && (
                  <p className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-2.5 py-2 text-[11px] font-medium text-rose-200">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 px-3 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 transition-opacity shadow-lg"
                >
                  {signingIn ? 'Waking Machine...' : 'Enter Machine'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}