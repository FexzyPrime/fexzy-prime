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
    deepCorner: string;
    midCorner: string;
    arcCore: string;
    arcHot: string;
    arcAura: string;
  }
> = {
  aurora: {
    bgDark: '#01030a',
    bgLight: '#f3f7ff',
    deepCorner: '#0a2b7a',
    midCorner: '#041238',
    arcCore: '#2563eb',
    arcHot: '#93c5fd',
    arcAura: 'rgba(37, 99, 235, 0.36)',
  },
  violet: {
    bgDark: '#04020c',
    bgLight: '#f6f3ff',
    deepCorner: '#4c1d95',
    midCorner: '#1e0b42',
    arcCore: '#8b5cf6',
    arcHot: '#ddd6fe',
    arcAura: 'rgba(139, 92, 246, 0.34)',
  },
  emerald: {
    bgDark: '#010807',
    bgLight: '#f1fcf8',
    deepCorner: '#065f46',
    midCorner: '#022c22',
    arcCore: '#10b981',
    arcHot: '#a7f3d0',
    arcAura: 'rgba(16, 185, 129, 0.32)',
  },
  crimson: {
    bgDark: '#090205',
    bgLight: '#fff3f5',
    deepCorner: '#881337',
    midCorner: '#3b0718',
    arcCore: '#f43f5e',
    arcHot: '#fecdd3',
    arcAura: 'rgba(244, 63, 94, 0.32)',
  },
  solar: {
    bgDark: '#080501',
    bgLight: '#fffaf0',
    deepCorner: '#92400e',
    midCorner: '#3d1a04',
    arcCore: '#f59e0b',
    arcHot: '#fde68a',
    arcAura: 'rgba(245, 158, 11, 0.32)',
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
      {/* Lower-Right Royal Sapphire Atmospheric Depth (matches reference image) */}
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? `radial-gradient(circle at 86% 84%, ${p.deepCorner} 0%, ${p.midCorner} 36%, transparent 72%)`
            : `radial-gradient(circle at 86% 84%, ${p.arcAura} 0%, transparent 65%)`,
          animation: `prime-sapphire-breathe ${isActive ? '4.5s' : '10s'} ease-in-out infinite`,
          willChange: 'transform, opacity',
        }}
      />

      {/* Precision Sweeping Neon Energy Arc */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Soft wide glow gradient along the sweeping curve */}
          <linearGradient id={`${uid}-aura`} x1="12%" y1="78%" x2="100%" y2="30%">
            <stop offset="0%" stopColor={p.arcCore} stopOpacity="0" />
            <stop offset="35%" stopColor={p.arcCore} stopOpacity="0.22" />
            <stop offset="72%" stopColor={p.arcCore} stopOpacity="0.55" />
            <stop offset="100%" stopColor={p.arcHot} stopOpacity="0.18" />
          </linearGradient>

          {/* Razor-sharp luminous core beam gradient */}
          <linearGradient id={`${uid}-beam`} x1="10%" y1="80%" x2="100%" y2="28%">
            <stop offset="0%" stopColor={p.arcCore} stopOpacity="0" />
            <stop offset="28%" stopColor={p.arcCore} stopOpacity="0.45" />
            <stop offset="68%" stopColor={p.arcHot} stopOpacity={isActive ? '1' : '0.88'} />
            <stop offset="92%" stopColor={p.arcCore} stopOpacity="0.65" />
            <stop offset="100%" stopColor={p.arcCore} stopOpacity="0" />
          </linearGradient>

          {/* Traveling photon pulse gradient */}
          <linearGradient id={`${uid}-pulse`} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.arcCore} stopOpacity="0" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity={isActive ? '0.95' : '0.65'} />
            <stop offset="100%" stopColor={p.arcHot} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Wide Soft Sapphire Underglow Band */}
        <path
          d="M 140 765 Q 890 735 1470 295"
          fill="none"
          stroke={`url(#${uid}-aura)`}
          strokeWidth={isActive ? '44' : '32'}
          strokeLinecap="round"
        />

        {/* Secondary Mid-Glow Halo */}
        <path
          d="M 160 760 Q 890 730 1465 290"
          fill="none"
          stroke={`url(#${uid}-aura)`}
          strokeWidth={isActive ? '14' : '10'}
          strokeLinecap="round"
        />

        {/* Razor-Sharp Luminous Cobalt Arc */}
        <path
          d="M 180 756 Q 890 726 1460 286"
          fill="none"
          stroke={`url(#${uid}-beam)`}
          strokeWidth={isActive ? '2.8' : '2'}
          strokeLinecap="round"
        />

        {/* Continuous Traveling Energy Wave Along the Arc */}
        <path
          d="M 180 756 Q 890 726 1460 286"
          fill="none"
          stroke={`url(#${uid}-pulse)`}
          strokeWidth={isActive ? '3.4' : '2.2'}
          strokeLinecap="round"
          strokeDasharray="240 960"
          style={{
            animation: `prime-arc-pulse ${isActive ? '2.2s' : '6.5s'} linear infinite`,
            willChange: 'stroke-dashoffset',
          }}
        />
      </svg>

      {/* One-Shot Wave Flash on Message Send */}
      {pulseKey > 0 && (
        <div
          key={pulseKey}
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 82% 76%, ${p.arcAura} 0%, transparent 62%)`,
            animation: 'prime-send-wave 0.9s cubic-bezier(0.22, 1, 0.36, 1) forwards',
            willChange: 'transform, opacity',
          }}
        />
      )}
    </div>
  );
}