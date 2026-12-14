import { useId } from 'react';
import type { AvatarState, NeonAccent } from '../types/prime';

interface Props {
  theme: 'dark' | 'light';
  accent: NeonAccent;
  state: AvatarState;
  pulseKey: number;
}

const PALETTES: Record<
  NeonAccent,
  {
    bgDark: string;
    bgLight: string;
    corner: string;
    arcCore: string;
    arcHot: string;
    arcSoft: string;
  }
> = {
  aurora: {
    bgDark: '#01030a',
    bgLight: '#f4f7fc',
    corner: 'rgba(13, 47, 130, 0.42)',
    arcCore: '#2563eb',
    arcHot: '#93c5fd',
    arcSoft: 'rgba(37, 99, 235, 0.16)',
  },
  violet: {
    bgDark: '#04020b',
    bgLight: '#f6f4fc',
    corner: 'rgba(88, 28, 135, 0.38)',
    arcCore: '#8b5cf6',
    arcHot: '#ddd6fe',
    arcSoft: 'rgba(139, 92, 246, 0.16)',
  },
  emerald: {
    bgDark: '#010807',
    bgLight: '#f2fbf8',
    corner: 'rgba(6, 95, 70, 0.36)',
    arcCore: '#10b981',
    arcHot: '#a7f3d0',
    arcSoft: 'rgba(16, 185, 129, 0.16)',
  },
  crimson: {
    bgDark: '#080204',
    bgLight: '#fcf4f6',
    corner: 'rgba(136, 19, 55, 0.36)',
    arcCore: '#f43f5e',
    arcHot: '#fecdd3',
    arcSoft: 'rgba(244, 63, 94, 0.16)',
  },
  solar: {
    bgDark: '#070401',
    bgLight: '#fcf9f2',
    corner: 'rgba(146, 64, 14, 0.36)',
    arcCore: '#f59e0b',
    arcHot: '#fde68a',
    arcSoft: 'rgba(245, 158, 11, 0.16)',
  },
};

export function NeonStageBackground({ theme, accent, state, pulseKey }: Props) {
  const uid = useId().replace(/:/g, '');
  const p = PALETTES[accent] || PALETTES.aurora;
  const isDark = theme === 'dark';
  const isActive = state !== 'idle';

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none transition-colors duration-500"
      style={{ backgroundColor: isDark ? p.bgDark : p.bgLight }}
    >
      {/* Calm Lower-Right Sapphire Depth */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 88% 88%, ${p.corner} 0%, transparent 62%)`,
          opacity: isDark ? (isActive ? 0.95 : 0.68) : 0.35,
          animation: `prime-sapphire-breathe ${isActive ? '6s' : '14s'} ease-in-out infinite`,
          willChange: 'transform, opacity',
        }}
      />

      {/* Single Minimal Sweeping Curve */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={`${uid}-soft`} x1="20%" y1="82%" x2="100%" y2="34%">
            <stop offset="0%" stopColor={p.arcCore} stopOpacity="0" />
            <stop offset="50%" stopColor={p.arcCore} stopOpacity="0.14" />
            <stop offset="85%" stopColor={p.arcHot} stopOpacity="0.22" />
            <stop offset="100%" stopColor={p.arcCore} stopOpacity="0" />
          </linearGradient>

          <linearGradient id={`${uid}-line`} x1="18%" y1="82%" x2="100%" y2="34%">
            <stop offset="0%" stopColor={p.arcCore} stopOpacity="0" />
            <stop offset="38%" stopColor={p.arcCore} stopOpacity="0.35" />
            <stop offset="76%" stopColor={p.arcHot} stopOpacity={isActive ? '0.85' : '0.58'} />
            <stop offset="100%" stopColor={p.arcCore} stopOpacity="0" />
          </linearGradient>

          <linearGradient id={`${uid}-shimmer`} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.arcCore} stopOpacity="0" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity={isActive ? '0.8' : '0.45'} />
            <stop offset="100%" stopColor={p.arcHot} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Subtle Atmospheric Ribbon */}
        <path
          d="M 240 800 Q 940 760 1465 345"
          fill="none"
          stroke={`url(#${uid}-soft)`}
          strokeWidth="18"
          strokeLinecap="round"
        />

        {/* Thin Crisp Energy Line */}
        <path
          d="M 240 800 Q 940 760 1465 345"
          fill="none"
          stroke={`url(#${uid}-line)`}
          strokeWidth={isActive ? '1.6' : '1.15'}
          strokeLinecap="round"
        />

        {/* Smooth Traveling Light Shimmer */}
        <path
          d="M 240 800 Q 940 760 1465 345"
          fill="none"
          stroke={`url(#${uid}-shimmer)`}
          strokeWidth={isActive ? '2.2' : '1.4'}
          strokeLinecap="round"
          strokeDasharray="180 1020"
          style={{
            animation: `prime-arc-pulse ${isActive ? '2.8s' : '8s'} linear infinite`,
            willChange: 'stroke-dashoffset',
          }}
        />
      </svg>

      {/* Subtle Message-Send Pulse */}
      {pulseKey > 0 && (
        <div
          key={pulseKey}
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 86% 82%, ${p.arcSoft} 0%, transparent 58%)`,
            animation: 'prime-send-wave 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards',
            willChange: 'transform, opacity',
          }}
        />
      )}
    </div>
  );
}