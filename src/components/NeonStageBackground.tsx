import { motion } from 'framer-motion';
import type { AvatarState, NeonAccent } from '../types/prime';

interface Props {
  theme: 'dark' | 'light';
  accent: NeonAccent;
  state: AvatarState;
  pulseKey: number;
}

const PALETTES: Record<
  NeonAccent,
  { primary: string; secondary: string; tertiary: string; edge: string }
> = {
  aurora: {
    primary: 'rgba(56, 189, 248, 0.55)',
    secondary: 'rgba(99, 102, 241, 0.50)',
    tertiary: 'rgba(34, 211, 238, 0.42)',
    edge: 'from-cyan-400 via-blue-500 to-indigo-500',
  },
  violet: {
    primary: 'rgba(168, 85, 247, 0.55)',
    secondary: 'rgba(236, 72, 153, 0.45)',
    tertiary: 'rgba(59, 130, 246, 0.42)',
    edge: 'from-fuchsia-500 via-purple-500 to-sky-400',
  },
  emerald: {
    primary: 'rgba(16, 185, 129, 0.52)',
    secondary: 'rgba(6, 182, 212, 0.48)',
    tertiary: 'rgba(52, 211, 153, 0.38)',
    edge: 'from-emerald-400 via-teal-400 to-cyan-400',
  },
  crimson: {
    primary: 'rgba(244, 63, 94, 0.52)',
    secondary: 'rgba(249, 115, 22, 0.45)',
    tertiary: 'rgba(168, 85, 247, 0.38)',
    edge: 'from-rose-500 via-pink-500 to-orange-400',
  },
  solar: {
    primary: 'rgba(245, 158, 11, 0.50)',
    secondary: 'rgba(234, 88, 12, 0.44)',
    tertiary: 'rgba(56, 189, 248, 0.36)',
    edge: 'from-amber-400 via-orange-500 to-rose-400',
  },
};

export function NeonStageBackground({ theme, accent, state, pulseKey }: Props) {
  const colors = PALETTES[accent] || PALETTES.aurora;
  const isDark = theme === 'dark';
  const isActive = state !== 'idle';

  return (
    <div
      className={`fixed inset-0 -z-10 overflow-hidden transition-colors duration-700 ${
        isDark ? 'bg-[#040711]' : 'bg-[#f4f8ff]'
      }`}
    >
      {/* Subtle Neural Grid */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          opacity: isDark ? 0.08 : 0.05,
          backgroundImage:
            'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
          backgroundSize: '30px 30px',
          color: isDark ? '#93c5fd' : '#1e3a8a',
        }}
      />

      {/* Primary Breathing Neon Nebula (Top-Left to Center) */}
      <motion.div
        className="absolute -top-28 -left-24 h-[460px] w-[460px] rounded-full blur-[110px] pointer-events-none"
        style={{ background: colors.primary }}
        animate={{
          x: isActive ? [0, 70, -25, 0] : [0, 35, -15, 0],
          y: isActive ? [0, 50, 15, 0] : [0, 22, 0],
          scale: isActive ? [1, 1.24, 0.96, 1] : [1, 1.08, 1],
          opacity: isDark
            ? isActive
              ? [0.45, 0.72, 0.5]
              : [0.24, 0.38, 0.24]
            : isActive
            ? [0.26, 0.42, 0.26]
            : [0.16, 0.24, 0.16],
        }}
        transition={{
          duration: isActive ? 4.2 : 9,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Secondary Counter-Orb (Bottom-Right) */}
      <motion.div
        className="absolute -bottom-32 -right-24 h-[500px] w-[500px] rounded-full blur-[120px] pointer-events-none"
        style={{ background: colors.secondary }}
        animate={{
          x: isActive ? [0, -80, 20, 0] : [0, -35, 10, 0],
          y: isActive ? [0, -60, 10, 0] : [0, -25, 0],
          scale: isActive ? [1.05, 1.28, 0.98, 1.05] : [1, 1.1, 1],
          opacity: isDark
            ? isActive
              ? [0.4, 0.68, 0.45]
              : [0.22, 0.34, 0.22]
            : isActive
            ? [0.24, 0.38, 0.24]
            : [0.14, 0.22, 0.14],
        }}
        transition={{
          duration: isActive ? 5 : 11,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Bottom Gemini-Style Neon Horizon Wave (flares on listen / think / respond) */}
      <motion.div
        className={`absolute inset-x-0 -bottom-24 h-56 bg-gradient-to-r ${colors.edge} blur-[72px] pointer-events-none`}
        animate={{
          opacity: isActive
            ? isDark
              ? [0.42, 0.82, 0.48]
              : [0.28, 0.52, 0.3]
            : isDark
            ? [0.14, 0.26, 0.14]
            : [0.1, 0.18, 0.1],
          scaleX: isActive ? [0.92, 1.12, 0.96] : [0.95, 1.04, 0.95],
        }}
        transition={{
          duration: isActive ? 2.2 : 6,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Gemini Mobile Message-Send Edge Surge (fires on every sent message) */}
      {pulseKey > 0 && (
        <motion.div
          key={pulseKey}
          initial={{ opacity: 0.95, scale: 0.985 }}
          animate={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 65px 8px ${colors.primary}, inset 0 -40px 90px 10px ${colors.secondary}`,
          }}
        />
      )}

      {/* Subtle Active Neon Frame Border */}
      <motion.div
        className="absolute inset-0 pointer-events-none"
        animate={{
          opacity: isActive ? [0.45, 0.9, 0.45] : 0.12,
        }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          boxShadow: `inset 0 0 28px 2px ${colors.tertiary}`,
        }}
      />
    </div>
  );
}