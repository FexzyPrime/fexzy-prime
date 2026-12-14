import { useId } from 'react';
import { motion } from 'framer-motion';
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

  return (
    <div
      onClick={onTap}
      className={`relative inline-flex flex-col items-center select-none ${
        onTap ? 'cursor-pointer' : ''
      }`}
    >
      <div className="relative flex items-center justify-center">
        {/* Neon Living Presence Aura */}
        <motion.div
          animate={{
            scale: isSpeaking
              ? [1, 1.24, 1.08, 1.28, 1]
              : isListening
              ? [1, 1.2, 1.06, 1.18, 1]
              : isThinking
              ? [0.96, 1.16, 0.96]
              : [1, 1.08, 1],
            opacity: isSpeaking
              ? [0.55, 0.9, 0.6]
              : isListening
              ? [0.5, 0.85, 0.5]
              : isThinking
              ? [0.45, 0.8, 0.45]
              : [0.3, 0.48, 0.3],
          }}
          transition={{
            duration: isSpeaking ? 0.85 : isListening ? 1.2 : isThinking ? 1.8 : 3.8,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className={`absolute -inset-4 rounded-full blur-2xl pointer-events-none ${
            isListening
              ? 'bg-cyan-400'
              : isThinking
              ? 'bg-indigo-500'
              : isSpeaking
              ? 'bg-sky-500'
              : 'bg-blue-500/80'
          }`}
        />

        {/* Sonar Voice Ripples when Listening or Responding */}
        {(isListening || isSpeaking) && (
          <>
            <motion.span
              initial={{ scale: 0.96, opacity: 0.75 }}
              animate={{ scale: isSpeaking ? 1.48 : 1.4, opacity: 0 }}
              transition={{ duration: 1.35, repeat: Infinity, ease: 'easeOut' }}
              className={`absolute inset-0 rounded-full border-2 pointer-events-none ${
                isListening ? 'border-cyan-400/80' : 'border-sky-400/75'
              }`}
            />
            <motion.span
              initial={{ scale: 0.96, opacity: 0.5 }}
              animate={{ scale: isSpeaking ? 1.72 : 1.62, opacity: 0 }}
              transition={{ duration: 1.35, delay: 0.42, repeat: Infinity, ease: 'easeOut' }}
              className="absolute inset-0 rounded-full border border-indigo-400/50 pointer-events-none"
            />
          </>
        )}

        {/* Thinking Breathing Pulse Ring (NO spinning circle) */}
        {isThinking && (
          <motion.span
            animate={{ scale: [1, 1.18, 1], opacity: [0.65, 0.15, 0.65] }}
            transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -inset-2 rounded-full border border-indigo-400/70 bg-indigo-500/10 pointer-events-none"
          />
        )}

        {/* Living Portrait Container */}
        <motion.div
          animate={{
            y: isSpeaking
              ? [0, -4, 0, -2.5, 0]
              : isThinking
              ? [0, -5, 0]
              : [0, -3, 0],
            scale: isSpeaking ? [1, 1.03, 0.99, 1.025, 1] : isListening ? [1, 1.025, 1] : 1,
          }}
          transition={{
            duration: isSpeaking ? 0.7 : isThinking ? 2.1 : 3.6,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className={`relative ${dimensions} rounded-full overflow-hidden ring-2 transition-shadow ${
            isListening
              ? 'ring-cyan-400 shadow-[0_0_45px_rgba(34,211,238,0.45)]'
              : isThinking
              ? 'ring-indigo-400 shadow-[0_0_45px_rgba(129,140,248,0.45)]'
              : isSpeaking
              ? 'ring-sky-400 shadow-[0_0_50px_rgba(56,189,248,0.5)]'
              : darkSurface
              ? 'ring-sky-400/40 shadow-[0_0_38px_rgba(56,189,248,0.28)]'
              : 'ring-white shadow-[0_12px_36px_rgba(12,39,84,0.22)]'
          }`}
        >
          <svg viewBox="0 0 200 200" className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id={`${uid}-aura`} cx="50%" cy="40%" r="60%">
                <stop offset="0%" stopColor={darkSurface ? '#133163' : '#d6ecff'} />
                <stop offset="65%" stopColor={darkSurface ? '#0a1c3f' : '#b5dbfc'} />
                <stop offset="100%" stopColor={darkSurface ? '#061126' : '#9ecdf9'} />
              </radialGradient>
              <linearGradient id={`${uid}-face`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="55%" stopColor="#2563eb" />
                <stop offset="100%" stopColor="#1d4ed8" />
              </linearGradient>
              <linearGradient id={`${uid}-hoodie`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#123a7a" />
                <stop offset="100%" stopColor="#081a3d" />
              </linearGradient>
            </defs>

            {/* Backdrop */}
            <circle cx="100" cy="100" r="100" fill={`url(#${uid}-aura)`} />
            <motion.circle
              cx="100"
              cy="100"
              r="86"
              fill="none"
              stroke={darkSurface ? '#38bdf8' : '#ffffff'}
              strokeWidth="1.5"
              animate={{
                strokeOpacity: isSpeaking || isListening ? [0.22, 0.7, 0.22] : [0.16, 0.34, 0.16],
              }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            />

            {/* LIVE BREATHING UPPER BODY, SHOULDERS & ARMS */}
            <motion.g
              style={{ originX: '100px', originY: '185px' }}
              animate={{
                scaleY: isSpeaking ? [1, 1.045, 0.99, 1.035, 1] : [1, 1.032, 1],
                scaleX: isSpeaking ? [1, 1.025, 1] : [1, 1.018, 1],
                rotate: isSpeaking
                  ? [-2.2, 2.4, -1.6, 1.2, 0]
                  : isListening
                  ? [0, 1.6, 0]
                  : [-0.8, 0.8, -0.8],
              }}
              transition={{
                duration: isSpeaking ? 1.15 : isListening ? 1.8 : 3.4,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            >
              {/* Torso & Shoulders */}
              <path
                d="M 28 192 C 32 152, 54 137, 82 134 L 118 134 C 146 137, 168 152, 172 192 Z"
                fill={`url(#${uid}-hoodie)`}
              />

              {/* Expressive Left & Right Shoulder/Arm Motion */}
              <motion.path
                d="M 38 155 C 32 168, 30 180, 32 195 L 54 195 C 53 180, 56 167, 62 156 Z"
                fill="#0d2b5b"
                animate={{
                  rotate: isSpeaking ? [-3.5, 4, -2, 0] : [-0.8, 1.2, -0.8],
                  y: isSpeaking ? [0, -3, 0] : [0, -1, 0],
                }}
                style={{ originX: '52px', originY: '154px' }}
                transition={{ duration: isSpeaking ? 0.9 : 3.4, repeat: Infinity, ease: 'easeInOut' }}
              />
              <motion.path
                d="M 162 155 C 168 168, 170 180, 168 195 L 146 195 C 147 180, 144 167, 138 156 Z"
                fill="#0d2b5b"
                animate={{
                  rotate: isSpeaking ? [4, -3.5, 2.5, 0] : [0.8, -1.2, 0.8],
                  y: isSpeaking ? [0, -3.5, 0] : [0, -1, 0],
                }}
                style={{ originX: '148px', originY: '154px' }}
                transition={{ duration: isSpeaking ? 0.95 : 3.4, repeat: Infinity, ease: 'easeInOut' }}
              />

              {/* Hoodie Collar */}
              <path
                d="M 65 134 C 66 122, 82 119, 100 119 C 118 119, 134 122, 135 134 C 127 148, 113 154, 100 154 C 87 154, 73 148, 65 134 Z"
                fill="#0b244e"
              />
              <path
                d="M 73 135 C 82 146, 91 151, 100 151 C 109 151, 118 146, 127 135"
                fill="none"
                stroke="#38bdf8"
                strokeOpacity="0.45"
                strokeWidth="2.2"
                strokeLinecap="round"
              />

              {/* Drawstrings */}
              <motion.rect
                x="85.5"
                y="148"
                width="4"
                height="36"
                rx="2"
                fill="#f8fbff"
                style={{ originX: '87.5px', originY: '148px' }}
                animate={{ rotate: isSpeaking ? [-3, 3.5, -2.5] : [-1, 1, -1] }}
                transition={{ duration: isSpeaking ? 0.9 : 2.8, repeat: Infinity, ease: 'easeInOut' }}
              />
              <motion.rect
                x="110.5"
                y="148"
                width="4"
                height="36"
                rx="2"
                fill="#f8fbff"
                style={{ originX: '112.5px', originY: '148px' }}
                animate={{ rotate: isSpeaking ? [3, -3.5, 2.5] : [1, -1, 1] }}
                transition={{ duration: isSpeaking ? 0.9 : 2.8, repeat: Infinity, ease: 'easeInOut' }}
              />
            </motion.g>

            {/* LIVE ANIMATED HEAD & FACE */}
            <motion.g
              style={{ originX: '100px', originY: '122px' }}
              animate={{
                rotate: isThinking
                  ? [-5, 3.5, -4]
                  : isListening
                  ? [0, 3.8, 1.5, -2, 0]
                  : isSpeaking
                  ? [-2.8, 2.6, -1.8, 1.4, 0]
                  : [-1.4, 1.4, -1.4],
                y: isSpeaking ? [0, -3.5, 0, -2, 0] : isThinking ? [0, -2.5, 0] : [0, -1.8, 0],
              }}
              transition={{
                duration: isSpeaking ? 0.65 : isThinking ? 2.1 : isListening ? 1.8 : 4.2,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            >
              {/* Neck */}
              <path d="M 87 110 L 113 110 L 115 139 C 108 147, 92 147, 85 139 Z" fill="#1d4ed8" />
              <ellipse cx="100" cy="117" rx="14" ry="6" fill="#133a8a" opacity="0.55" />

              {/* Ears */}
              <ellipse cx="69" cy="92" rx="6.5" ry="10.5" fill="#2563eb" />
              <ellipse cx="131" cy="92" rx="6.5" ry="10.5" fill="#2563eb" />

              {/* Face Silhouette */}
              <path
                d="M 72 74 C 72 56, 128 56, 128 74 L 126 98 C 124 113, 111 122, 100 122 C 89 122, 76 113, 74 98 Z"
                fill={`url(#${uid}-face)`}
              />

              {/* Curly Afro Hair */}
              <g fill="#081a3d">
                <circle cx="100" cy="45" r="13" />
                <circle cx="85" cy="48" r="12" />
                <circle cx="115" cy="48" r="12" />
                <circle cx="73" cy="57" r="11" />
                <circle cx="127" cy="57" r="11" />
                <circle cx="68" cy="70" r="10" />
                <circle cx="132" cy="70" r="10" />
                <circle cx="71" cy="81" r="7.5" />
                <circle cx="129" cy="81" r="7.5" />
                <circle cx="92" cy="54" r="11" />
                <circle cx="108" cy="54" r="11" />
                <circle cx="80" cy="61" r="10" />
                <circle cx="120" cy="61" r="10" />
                <path d="M 70 76 L 75 74 L 74 87 L 70 84 Z" />
                <path d="M 130 76 L 125 74 L 126 87 L 130 84 Z" />
              </g>

              {/* Listening Acoustic Bars */}
              {isListening && (
                <g transform="translate(88, 99)">
                  {[0, 1, 2, 3].map((bar) => (
                    <motion.rect
                      key={bar}
                      x={bar * 7}
                      y={0}
                      width="3.4"
                      rx="1.7"
                      fill="#e0f2fe"
                      animate={{
                        height: [3, 11, 4, 13, 3],
                        y: [4, 0, 3.5, -1, 4],
                      }}
                      transition={{ duration: 0.65, delay: bar * 0.1, repeat: Infinity }}
                    />
                  ))}
                </g>
              )}

              {/* Thinking Pulse Dots */}
              {isThinking && (
                <g transform="translate(87, 102)">
                  {[0, 1, 2].map((dot) => (
                    <motion.circle
                      key={dot}
                      cx={dot * 13}
                      cy={0}
                      r="2.8"
                      fill="#e0e7ff"
                      animate={{ cy: [0, -4.5, 0], opacity: [0.45, 1, 0.45] }}
                      transition={{ duration: 0.85, delay: dot * 0.16, repeat: Infinity }}
                    />
                  ))}
                </g>
              )}

              {/* Speaking Vocal Equalizer */}
              {isSpeaking && (
                <g transform="translate(85, 97)">
                  {[0, 1, 2, 3, 4].map((bar) => (
                    <motion.rect
                      key={bar}
                      x={bar * 6.5}
                      y={0}
                      width="3.4"
                      rx="1.7"
                      fill="#e0f2fe"
                      animate={{
                        height: [3, 12 + (bar % 2) * 5, 4, 14, 3],
                        y: [5, 0, 4, -1.5, 5],
                      }}
                      transition={{ duration: 0.44, delay: bar * 0.08, repeat: Infinity }}
                    />
                  ))}
                </g>
              )}
            </motion.g>
          </svg>
        </motion.div>
      </div>

      {showStatusPill && size !== 'sm' && (activeEngine || modeLabel) && (
        <div
          className={`mt-3.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 backdrop-blur-xl shadow-sm ${
            darkSurface
              ? 'border-sky-400/25 bg-slate-950/70 text-sky-100'
              : 'border-[#1e64c8]/20 bg-white/85 text-[#0c2754]'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isSpeaking
                ? 'bg-sky-400 animate-ping'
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
              ? 'Speaking'
              : modeLabel ?? 'Online'}
          </span>
          {activeEngine && (
            <span className={darkSurface ? 'text-[10.5px] text-sky-300' : 'text-[10.5px] text-[#1e64c8]'}>
              · {activeEngine}
            </span>
          )}
        </div>
      )}
    </div>
  );
}