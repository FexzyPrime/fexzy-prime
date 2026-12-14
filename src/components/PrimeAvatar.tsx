import { useId } from 'react';
import type { AvatarState } from '../types/prime';

export type { AvatarState };

interface PrimeAvatarProps {
  state?: AvatarState;
  size?: 'sm' | 'md' | 'lg' | 'stage';
  activeEngine?: string;
  modeLabel?: string;
  showStatusPill?: boolean;
  darkSurface?: boolean;
  onTap?: () => void;
}

export function PrimeAvatar({
  state = 'idle',
  size = 'stage',
  activeEngine,
  modeLabel,
  showStatusPill = true,
  darkSurface = true,
  onTap,
}: PrimeAvatarProps) {
  const uid = useId().replace(/:/g, '');

  const dimensions =
    size === 'sm'
      ? 'h-9 w-9'
      : size === 'md'
      ? 'h-20 w-20'
      : size === 'lg'
      ? 'h-32 w-32 sm:h-36 sm:w-36'
      : 'h-48 w-48 sm:h-56 sm:w-56';

  const isListening = state === 'listening';
  const isThinking = state === 'thinking';
  const isSpeaking = state === 'speaking';
  const isActive = isListening || isThinking || isSpeaking;

  const headAnim = isSpeaking
    ? 'prime-head-talk 0.95s ease-in-out infinite'
    : isThinking
    ? 'prime-head-think 2.3s ease-in-out infinite'
    : isListening
    ? 'prime-head-listen 1.6s ease-in-out infinite'
    : 'prime-head-idle 4.6s ease-in-out infinite';

  const chestAnim = isSpeaking
    ? 'prime-chest-talk 1.05s ease-in-out infinite'
    : 'prime-chest-idle 3.8s ease-in-out infinite';

  const leftArmAnim = isSpeaking
    ? 'prime-arm-talk-left 0.95s ease-in-out infinite'
    : 'prime-arm-left 3.8s ease-in-out infinite';

  const rightArmAnim = isSpeaking
    ? 'prime-arm-talk-right 0.95s ease-in-out infinite'
    : 'prime-arm-right 3.8s ease-in-out infinite';

  return (
    <div
      onClick={onTap}
      className={`relative inline-flex flex-col items-center select-none ${
        onTap ? 'cursor-pointer' : ''
      }`}
    >
      <div
        className="relative flex items-center justify-center"
        style={{
          animation: size === 'sm' ? undefined : 'prime-float 4.4s ease-in-out infinite',
          willChange: 'transform',
        }}
      >
        {/* Soft Royal-Sapphire Presence Halo */}
        {size !== 'sm' && (
          <div
            className="absolute -inset-8 rounded-full pointer-events-none transition-opacity duration-500"
            style={{
              background: isThinking
                ? 'radial-gradient(circle, rgba(99,102,241,0.34) 0%, transparent 66%)'
                : isActive
                ? 'radial-gradient(circle, rgba(37,99,235,0.42) 0%, transparent 66%)'
                : 'radial-gradient(circle, rgba(29,78,216,0.26) 0%, transparent 66%)',
              opacity: isActive ? 1 : 0.78,
            }}
          />
        )}

        {/* Outer Voice Sonar Ripples (Listening / Responding) */}
        {size !== 'sm' && (isListening || isSpeaking) && (
          <>
            <span
              className="absolute inset-0 rounded-full border border-blue-400/55 pointer-events-none"
              style={{
                animation: 'prime-sonar-ring 1.5s cubic-bezier(0.22, 1, 0.36, 1) infinite',
                willChange: 'transform, opacity',
              }}
            />
            <span
              className="absolute inset-0 rounded-full border border-sky-400/35 pointer-events-none"
              style={{
                animation: 'prime-sonar-ring 1.5s cubic-bezier(0.22, 1, 0.36, 1) 0.55s infinite',
                willChange: 'transform, opacity',
              }}
            />
          </>
        )}

        {/* Clean Precision Border Ring */}
        <div
          className={`relative ${dimensions} rounded-full overflow-hidden transition-all duration-300 ${
            isActive
              ? 'ring-2 ring-blue-400/80 shadow-[0_0_36px_rgba(37,99,235,0.45)] scale-[1.02]'
              : darkSurface
              ? 'ring-1 ring-blue-400/30 shadow-[0_0_28px_rgba(29,78,216,0.28)]'
              : 'ring-1 ring-blue-600/25 shadow-[0_10px_30px_rgba(10,43,122,0.18)]'
          } ${darkSurface ? 'bg-[#03091c]' : 'bg-[#dbeafe]'}`}
        >
          <svg
            viewBox="0 0 200 200"
            className="h-full w-full block"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              {/* Abyssal-to-Royal-Sapphire Portal Backdrop */}
              <radialGradient id={`${uid}-portal`} cx="62%" cy="68%" r="68%">
                <stop offset="0%" stopColor={darkSurface ? '#0c2a73' : '#e2eeff'} />
                <stop offset="55%" stopColor={darkSurface ? '#051236' : '#c3dcff'} />
                <stop offset="100%" stopColor={darkSurface ? '#020614' : '#a8ccff'} />
              </radialGradient>

              {/* Sculptural Royal-Cobalt Skin Shading */}
              <linearGradient id={`${uid}-skin`} x1="20%" y1="0%" x2="85%" y2="100%">
                <stop offset="0%" stopColor="#3b82f6" />
                <stop offset="55%" stopColor="#2563eb" />
                <stop offset="100%" stopColor="#163c8a" />
              </linearGradient>

              {/* Subtle Rim Light */}
              <linearGradient id={`${uid}-rim`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.42" />
                <stop offset="45%" stopColor="#3b82f6" stopOpacity="0" />
              </linearGradient>

              {/* Midnight-Navy Hoodie */}
              <linearGradient id={`${uid}-hoodie`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#0f2963" />
                <stop offset="60%" stopColor="#091a42" />
                <stop offset="100%" stopColor="#040d24" />
              </linearGradient>
            </defs>

            {/* Backdrop + Subtle Sweeping Arc Echo Inside Portal */}
            <circle cx="100" cy="100" r="100" fill={`url(#${uid}-portal)`} />
            <path
              d="M 18 168 Q 115 162 195 82"
              fill="none"
              stroke="#3b82f6"
              strokeOpacity={darkSurface ? '0.32' : '0.25'}
              strokeWidth="1.5"
            />

            {/* === LAYER 1: ARTICULATED TORSO & BREATHING CHEST === */}
            <g
              style={{
                transformOrigin: '100px 190px',
                animation: chestAnim,
                willChange: 'transform',
              }}
            >
              <path
                d="M 30 196 C 34 153, 55 137, 82 134 L 118 134 C 145 137, 166 153, 170 196 Z"
                fill={`url(#${uid}-hoodie)`}
              />

              <path
                d="M 34 185 C 38 153, 57 139, 82 136 L 118 136 C 143 139, 162 153, 166 185"
                fill="none"
                stroke="#60a5fa"
                strokeOpacity="0.22"
                strokeWidth="1.4"
              />

              {/* Articulated Left Shoulder */}
              <g
                style={{
                  transformOrigin: '54px 150px',
                  animation: leftArmAnim,
                  willChange: 'transform',
                }}
              >
                <path
                  d="M 42 150 C 31 163, 27 179, 29 198 L 55 198 C 54 181, 57 166, 64 153 Z"
                  fill="#08173b"
                />
              </g>

              {/* Articulated Right Shoulder */}
              <g
                style={{
                  transformOrigin: '146px 150px',
                  animation: rightArmAnim,
                  willChange: 'transform',
                }}
              >
                <path
                  d="M 158 150 C 169 163, 173 179, 171 198 L 145 198 C 146 181, 143 166, 136 153 Z"
                  fill="#08173b"
                />
              </g>

              {/* Hoodie Collar */}
              <path
                d="M 64 134 C 66 121, 82 118, 100 118 C 118 118, 134 121, 136 134 C 128 149, 114 156, 100 156 C 86 156, 72 149, 64 134 Z"
                fill="#071333"
              />
              <path
                d="M 72 135 C 81 147, 90 152, 100 152 C 110 152, 119 147, 128 135"
                fill="none"
                stroke="#3b82f6"
                strokeOpacity="0.55"
                strokeWidth="2.2"
                strokeLinecap="round"
              />

              {/* Independent Swaying White Drawstrings */}
              <g
                style={{
                  transformOrigin: '87.5px 148px',
                  animation: isSpeaking
                    ? 'prime-string-sway 0.95s ease-in-out infinite'
                    : 'prime-string-sway 3.8s ease-in-out infinite',
                }}
              >
                <rect x="85.5" y="148" width="3.8" height="36" rx="1.9" fill="#f8fafc" />
                <rect x="85.3" y="180" width="4.2" height="5" rx="1.5" fill="#cbd5e1" />
              </g>
              <g
                style={{
                  transformOrigin: '112.5px 148px',
                  animation: isSpeaking
                    ? 'prime-string-sway 0.95s ease-in-out 0.15s infinite'
                    : 'prime-string-sway 3.8s ease-in-out 0.2s infinite',
                }}
              >
                <rect x="110.5" y="148" width="3.8" height="36" rx="1.9" fill="#f8fafc" />
                <rect x="110.3" y="180" width="4.2" height="5" rx="1.5" fill="#cbd5e1" />
              </g>
            </g>

            {/* === LAYER 2: ARTICULATED HEAD & HAIR === */}
            <g
              style={{
                transformOrigin: '100px 125px',
                animation: headAnim,
                willChange: 'transform',
              }}
            >
              <path
                d="M 87 109 L 113 109 L 115 140 C 108 148, 92 148, 85 140 Z"
                fill="#173d8c"
              />
              <ellipse cx="100" cy="118" rx="14.5" ry="6.5" fill="#0d2661" opacity="0.6" />

              <ellipse cx="69.5" cy="92" rx="6" ry="10" fill="#1d4ed8" />
              <ellipse cx="130.5" cy="92" rx="6" ry="10" fill="#1b46bf" />

              <path
                d="M 72 74 C 72 56, 128 56, 128 74 L 126 98 C 124 113, 111 122, 100 122 C 89 122, 76 113, 74 98 Z"
                fill={`url(#${uid}-skin)`}
              />
              <path
                d="M 72 74 C 72 56, 128 56, 128 74 L 126 98 C 124 113, 111 122, 100 122 C 89 122, 76 113, 74 98 Z"
                fill={`url(#${uid}-rim)`}
              />

              <g fill="#040b1f">
                <circle cx="100" cy="44" r="13.5" />
                <circle cx="84.5" cy="47.5" r="12.5" />
                <circle cx="115.5" cy="47.5" r="12.5" />
                <circle cx="72.5" cy="57" r="11.5" />
                <circle cx="127.5" cy="57" r="11.5" />
                <circle cx="68" cy="70" r="10.5" />
                <circle cx="132" cy="70" r="10.5" />
                <circle cx="71" cy="81" r="7.5" />
                <circle cx="129" cy="81" r="7.5" />
              </g>

              <g fill="#09173b">
                <circle cx="92" cy="53" r="11" />
                <circle cx="108" cy="53" r="11" />
                <circle cx="80" cy="60" r="10" />
                <circle cx="120" cy="60" r="10" />
                <path d="M 70 76 L 75 74 L 74 87 L 70 84 Z" />
                <path d="M 130 76 L 125 74 L 126 87 L 130 84 Z" />
              </g>
            </g>
          </svg>
        </div>
      </div>

      {showStatusPill && size !== 'sm' && (activeEngine || modeLabel) && (
        <div
          className={`mt-3.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 backdrop-blur-md shadow-sm ${
            darkSurface
              ? 'border-blue-400/20 bg-[#040a1d]/80 text-slate-100'
              : 'border-blue-600/15 bg-white/85 text-slate-900'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isSpeaking
                ? 'bg-blue-400 animate-pulse'
                : isListening
                ? 'bg-sky-400 animate-pulse'
                : isThinking
                ? 'bg-indigo-400 animate-pulse'
                : 'bg-emerald-400'
            }`}
          />
          <span className="text-[11px] font-semibold">
            {isListening
              ? 'Listening...'
              : isThinking
              ? 'Thinking...'
              : isSpeaking
              ? 'Responding'
              : modeLabel ?? 'Online'}
          </span>
          {activeEngine && (
            <span
              className={`font-mono-tech text-[10px] ${
                darkSurface ? 'text-blue-300' : 'text-blue-600'
              }`}
            >
              · {activeEngine}
            </span>
          )}
        </div>
      )}
    </div>
  );
}