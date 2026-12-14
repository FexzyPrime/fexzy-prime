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
    bloom1: string;
    bloom2: string;
    horizon: string;
    conic: string;
    surge: string;
  }
> = {
  aurora: {
    bgDark: '#03060f',
    bgLight: '#f3f7ff',
    bloom1: 'rgba(37, 99, 235, 0.28)',
    bloom2: 'rgba(124, 58, 237, 0.24)',
    horizon: 'rgba(56, 189, 248, 0.42)',
    conic: '#38bdf8, #6366f1, #22d3ee, #a855f7, #38bdf8',
    surge: 'rgba(56, 189, 248, 0.55)',
  },
  violet: {
    bgDark: '#060411',
    bgLight: '#f7f4ff',
    bloom1: 'rgba(147, 51, 234, 0.28)',
    bloom2: 'rgba(219, 39, 119, 0.24)',
    horizon: 'rgba(192, 132, 252, 0.42)',
    conic: '#c084fc, #f472b6, #818cf8, #38bdf8, #c084fc',
    surge: 'rgba(192, 132, 252, 0.55)',
  },
  emerald: {
    bgDark: '#020b09',
    bgLight: '#f1fcf8',
    bloom1: 'rgba(16, 185, 129, 0.26)',
    bloom2: 'rgba(6, 182, 212, 0.24)',
    horizon: 'rgba(52, 211, 153, 0.40)',
    conic: '#34d399, #22d3ee, #10b981, #38bdf8, #34d399',
    surge: 'rgba(52, 211, 153, 0.52)',
  },
  crimson: {
    bgDark: '#0d0307',
    bgLight: '#fff4f6',
    bloom1: 'rgba(225, 29, 72, 0.26)',
    bloom2: 'rgba(234, 88, 12, 0.22)',
    horizon: 'rgba(251, 113, 133, 0.40)',
    conic: '#fb7185, #fb923c, #c084fc, #f43f5e, #fb7185',
    surge: 'rgba(251, 113, 133, 0.52)',
  },
  solar: {
    bgDark: '#0c0702',
    bgLight: '#fffaf0',
    bloom1: 'rgba(217, 119, 6, 0.26)',
    bloom2: 'rgba(234, 88, 12, 0.22)',
    horizon: 'rgba(251, 191, 36, 0.38)',
    conic: '#fbbf24, #fb923c, #f43f5e, #38bdf8, #fbbf24',
    surge: 'rgba(251, 191, 36, 0.50)',
  },
};

export function NeonStageBackground({ theme, accent, state, pulseKey }: Props) {
  const p = PALETTES[accent] || PALETTES.aurora;
  const isDark = theme === 'dark';
  const isActive = state !== 'idle';

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none transition-colors duration-500"
      style={{ backgroundColor: isDark ? p.bgDark : p.bgLight }}
    >
      {/* Subtle Top-Left Ambient Radial Bloom */}
      <div
        className="absolute -top-[22%] -left-[15%] h-[65vmax] w-[65vmax] rounded-full"
        style={{
          background: `radial-gradient(circle, ${p.bloom1} 0%, transparent 65%)`,
          opacity: isDark ? (isActive ? 0.95 : 0.62) : isActive ? 0.5 : 0.3,
          animation: `prime-nebula-1 ${isActive ? '5.5s' : '12s'} ease-in-out infinite`,
          willChange: 'transform',
        }}
      />

      {/* Subtle Bottom-Right Counter Radial Bloom */}
      <div
        className="absolute -bottom-[24%] -right-[15%] h-[68vmax] w-[68vmax] rounded-full"
        style={{
          background: `radial-gradient(circle, ${p.bloom2} 0%, transparent 65%)`,
          opacity: isDark ? (isActive ? 0.95 : 0.58) : isActive ? 0.48 : 0.28,
          animation: `prime-nebula-2 ${isActive ? '6.5s' : '14s'} ease-in-out infinite`,
          willChange: 'transform',
        }}
      />

      {/* Gemini-Style Bottom Edge Horizon Light */}
      <div
        className="absolute inset-x-[-10%] -bottom-10 h-44"
        style={{
          background: `radial-gradient(ellipse 65% 85% at 50% 100%, ${p.horizon} 0%, ${p.bloom2} 42%, transparent 76%)`,
          opacity: isActive ? 1 : isDark ? 0.52 : 0.28,
          animation: `prime-horizon-wave ${isActive ? '2.4s' : '5.5s'} ease-in-out infinite`,
          willChange: 'transform, opacity',
        }}
      />

      {/* Gemini Mobile Animated Neon Perimeter Edge Beam */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          padding: isActive ? '2.5px' : '1.5px',
          opacity: isActive ? 0.95 : isDark ? 0.45 : 0.3,
          background: `conic-gradient(from var(--prime-angle), ${p.conic})`,
          animation: `prime-spin-angle ${isActive ? '2.4s' : '7.5s'} linear infinite`,
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />

      {/* Soft Inward Edge Luminescence */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: isActive ? 0.85 : isDark ? 0.35 : 0.18,
          boxShadow: `inset 0 0 38px 1px ${p.bloom1}, inset 0 -24px 48px 2px ${p.bloom2}`,
        }}
      />

      {/* One-Shot Neon Edge Surge on Message Send */}
      {pulseKey > 0 && (
        <div
          key={pulseKey}
          className="absolute inset-0"
          style={{
            boxShadow: `inset 0 0 60px 6px ${p.surge}`,
            animation: 'prime-edge-surge 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards',
            willChange: 'transform, opacity',
          }}
        />
      )}
    </div>
  );
}