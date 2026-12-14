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
        {/* Smooth Radial Presence Aura (Zero Blur Lag) */}
        {size !== 'sm' && (
          <div
            className="absolute -inset-9 rounded-full pointer-events-none transition-opacity duration-500"
            style={{
              background: isThinking
                ? 'radial-gradient(circle, rgba(129,140,248,0.38) 0%, transparent 66%)'
                : isListening
                ? 'radial-gradient(circle, rgba(34,211,238,0.42) 0%, transparent 66%)'
                : isSpeaking
                ? 'radial-gradient(circle, rgba(56,189,248,0.46) 0%, transparent 66%)'
                : 'radial-gradient(circle, rgba(37,99,235,0.28) 0%, transparent 66%)',
              opacity: isActive ? 1 : 0.75,
            }}
          />
        )}

        {/* Outer Voice Sonar Ripples (Listening / Responding only) */}
        {size !== 'sm' && (isListening || isSpeaking) && (
          <>
            <span
              className="absolute inset-0 rounded-full border border-sky-400/60 pointer-events-none"
              style={{
                animation: 'prime-sonar-ring 1.5s cubic-bezier(0.22, 1, 0.36, 1) infinite',
                willChange: 'transform, opacity',
              }}
            />
            <span
              className="absolute inset-0 rounded-full border border-indigo-400/45 pointer-events-none"
              style={{
                animation: 'prime-sonar-ring 1.5s cubic-bezier(0.22, 1, 0.36, 1) 0.55s infinite',
                willChange: 'transform, opacity',
              }}
            />
          </>
        )}

        {/* Gemini-Style Rotating Neon Rim */}
        <div
          className={`relative ${dimensions} rounded-full p-[2.5px] transition-transform duration-300 ${
            isActive ? 'prime-avatar-rim-active scale-[1.03]' : 'prime-avatar-rim'
          }`}
        >
          <div
            className={`h-full w-full rounded-full overflow-hidden ${
              darkSurface ? 'bg-[#081226]' : 'bg-[#cfe7ff]'
            }`}
          >
            <svg
              viewBox="0 0 200 200"
              className="h-full w-full block"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                {/* Spatial Portal Backdrop */}
                <radialGradient id={`${uid}-portal`} cx="50%" cy="38%" r="62%">
                  <stop offset="0%" stopColor={darkSurface ? '#162d59' : '#e1f0ff'} />
                  <stop offset="65%" stopColor={darkSurface ? '#0b1834' : '#bdddf9'} />
                  <stop offset="100%" stopColor={darkSurface ? '#060e20' : '#a3cef6'} />
                </radialGradient>

                {/* Sculptural Royal-Cobalt Skin Shading */}
                <linearGradient id={`${uid}-skin`} x1="20%" y1="0%" x2="85%" y2="100%">
                  <stop offset="0%" stopColor="#357ae8" />
                  <stop offset="55%" stopColor="#2259b8" />
                  <stop offset="100%" stopColor="#163c85" />
                </linearGradient>

                {/* Subtle Rim Highlight on Face */}
                <linearGradient id={`${uid}-rim`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.45" />
                  <stop offset="45%" stopColor="#38bdf8" stopOpacity="0" />
                </linearGradient>

                {/* Layered Navy Hoodie Shading */}
                <linearGradient id={`${uid}-hoodie`} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#133166" />
                  <stop offset="60%" stopColor="#0c2047" />
                  <stop offset="100%" stopColor="#07132c" />
                </linearGradient>
              </defs>

              {/* Portal Background */}
              <circle cx="100" cy="100" r="100" fill={`url(#${uid}-portal)`} />
              <circle
                cx="100"
                cy="100"
                r="86"
                fill="none"
                stroke={darkSurface ? '#38bdf8' : '#ffffff'}
                strokeOpacity={darkSurface ? '0.16' : '0.35'}
                strokeWidth="1.25"
              />

              {/* === LAYER 1: ARTICULATED TORSO & BREATHING CHEST === */}
              <g
                style={{
                  transformOrigin: '100px 190px',
                  animation: chestAnim,
                  willChange: 'transform',
                }}
              >
                {/* Main Hoodie Torso */}
                <path
                  d="M 30 196 C 34 153, 55 137, 82 134 L 118 134 C 145 137, 166 153, 170 196 Z"
                  fill={`url(#${uid}-hoodie)`}
                />

                {/* Subtle Chest Seam & Rim Light */}
                <path
                  d="M 34 185 C 38 153, 57 139, 82 136 L 118 136 C 143 139, 162 153, 166 185"
                  fill="none"
                  stroke="#38bdf8"
                  strokeOpacity="0.22"
                  strokeWidth="1.5"
                />

                {/* Articulated Left Shoulder / Upper Arm */}
                <g
                  style={{
                    transformOrigin: '54px 150px',
                    animation: leftArmAnim,
                    willChange: 'transform',
                  }}
                >
                  <path
                    d="M 42 150 C 31 163, 27 179, 29 198 L 55 198 C 54 181, 57 166, 64 153 Z"
                    fill="#0b1d40"
                  />
                  <path
                    d="M 42 151 C 32 163, 28 178, 30 196"
                    fill="none"
                    stroke="#38bdf8"
                    strokeOpacity="0.2"
                    strokeWidth="1.4"
                  />
                </g>

                {/* Articulated Right Shoulder / Upper Arm */}
                <g
                  style={{
                    transformOrigin: '146px 150px',
                    animation: rightArmAnim,
                    willChange: 'transform',
                  }}
                >
                  <path
                    d="M 158 150 C 169 163, 173 179, 171 198 L 145 198 C 146 181, 143 166, 136 153 Z"
                    fill="#0b1d40"
                  />
                  <path
                    d="M 158 151 C 168 163, 172 178, 170 196"
                    fill="none"
                    stroke="#38bdf8"
                    strokeOpacity="0.2"
                    strokeWidth="1.4"
                  />
                </g>

                {/* Sculpted Hoodie Collar Fold */}
                <path
                  d="M 64 134 C 66 121, 82 118, 100 118 C 118 118, 134 121, 136 134 C 128 149, 114 156, 100 156 C 86 156, 72 149, 64 134 Z"
                  fill="#091938"
                />
                <path
                  d="M 72 135 C 81 147, 90 152, 100 152 C 110 152, 119 147, 128 135"
                  fill="none"
                  stroke="#2b64bd"
                  strokeOpacity="0.6"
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
                  <rect x="85.5" y="148" width="3.8" height="36" rx="1.9" fill="#eef5ff" />
                  <rect x="85.3" y="180" width="4.2" height="5" rx="1.5" fill="#cbdcf7" />
                </g>
                <g
                  style={{
                    transformOrigin: '112.5px 148px',
                    animation: isSpeaking
                      ? 'prime-string-sway 0.95s ease-in-out 0.15s infinite'
                      : 'prime-string-sway 3.8s ease-in-out 0.2s infinite',
                  }}
                >
                  <rect x="110.5" y="148" width="3.8" height="36" rx="1.9" fill="#eef5ff" />
                  <rect x="110.3" y="180" width="4.2" height="5" rx="1.5" fill="#cbdcf7" />
                </g>
              </g>

              {/* === LAYER 2: ARTICULATED NECK, HEAD & SCULPTED HAIR === */}
              <g
                style={{
                  transformOrigin: '100px 125px',
                  animation: headAnim,
                  willChange: 'transform',
                }}
              >
                {/* Neck & Collar Shadow */}
                <path
                  d="M 87 109 L 113 109 L 115 140 C 108 148, 92 148, 85 140 Z"
                  fill="#173e87"
                />
                <ellipse cx="100" cy="118" rx="14.5" ry="6.5" fill="#0f2b61" opacity="0.6" />

                {/* Ears */}
                <ellipse cx="69.5" cy="92" rx="6" ry="10" fill="#1d4ea3" />
                <ellipse cx="130.5" cy="92" rx="6" ry="10" fill="#1b4899" />

                {/* Clean Sculpted Face Silhouette (Zero Face Clutter) */}
                <path
                  d="M 72 74 C 72 56, 128 56, 128 74 L 126 98 C 124 113, 111 122, 100 122 C 89 122, 76 113, 74 98 Z"
                  fill={`url(#${uid}-skin)`}
                />
                {/* Subtle Rim Highlight */}
                <path
                  d="M 72 74 C 72 56, 128 56, 128 74 L 126 98 C 124 113, 111 122, 100 122 C 89 122, 76 113, 74 98 Z"
                  fill={`url(#${uid}-rim)`}
                />

                {/* Outer Afro Curl Silhouette */}
                <g fill="#061229">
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

                {/* Inner Crown Depth & Tapered Fade */}
                <g fill="#0b1e42">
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
      </div>

      {/* Live Status Pill */}
      {showStatusPill && size !== 'sm' && (activeEngine || modeLabel) && (
        <div
          className={`mt-3.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 backdrop-blur-md shadow-sm ${
            darkSurface
              ? 'border-white/15 bg-slate-950/75 text-slate-100'
              : 'border-slate-900/10 bg-white/85 text-slate-900'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isSpeaking
                ? 'bg-sky-400 animate-pulse'
                : isListening
                ? 'bg-cyan-400 animate-pulse'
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
            <span className={darkSurface ? 'text-[10.5px] text-sky-300' : 'text-[10.5px] text-blue-600'}>
              · {activeEngine}
            </span>
          )}
        </div>
      )}
    </div>
  );
}