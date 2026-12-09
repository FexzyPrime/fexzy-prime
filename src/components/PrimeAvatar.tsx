import { useId } from 'react';
import { motion } from 'framer-motion';
import type { AvatarState } from '../types/prime';

export type { AvatarState };

interface PrimeAvatarProps {
  state?: AvatarState;
  size?: 'sm' | 'md' | 'lg';
  activeEngine?: string;
  modeLabel?: string;
  showStatusPill?: boolean;
}

export function PrimeAvatar({
  state = 'idle',
  size = 'md',
  activeEngine,
  modeLabel,
  showStatusPill = true,
}: PrimeAvatarProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');

  const dimensions =
    size === 'sm'
      ? 'h-9 w-9'
      : size === 'lg'
      ? 'h-28 w-28 sm:h-32 sm:w-32'
      : 'h-16 w-16';

  const isListening = state === 'listening';
  const isThinking = state === 'thinking';
  const isSpeaking = state === 'speaking';

  return (
    <div className="relative inline-flex flex-col items-center select-none">
      <div className="relative flex items-center justify-center">
        {/* Ambient State-Reactive Glow (No Spinning Loader Circle) */}
        <motion.div
          animate={{
            scale: isSpeaking
              ? [1, 1.2, 1.06, 1.24, 1]
              : isListening
              ? [1, 1.18, 1.04, 1.16, 1]
              : isThinking
              ? [0.96, 1.14, 0.96]
              : [1, 1.05, 1],
            opacity: isSpeaking
              ? [0.45, 0.8, 0.5]
              : isListening
              ? [0.45, 0.78, 0.45]
              : isThinking
              ? [0.38, 0.72, 0.38]
              : [0.22, 0.34, 0.22],
          }}
          transition={{
            duration: isSpeaking ? 0.85 : isListening ? 1.25 : isThinking ? 1.9 : 3.6,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className={`absolute inset-0 rounded-full blur-xl pointer-events-none ${
            isListening
              ? 'bg-sky-400'
              : isThinking
              ? 'bg-indigo-500'
              : isSpeaking
              ? 'bg-[#1e64c8]'
              : 'bg-[#5aa9f8]'
          }`}
        />

        {/* Voice Sonar Waves when Listening or Speaking */}
        {(isListening || isSpeaking) && (
          <>
            <motion.span
              initial={{ scale: 0.95, opacity: 0.7 }}
              animate={{ scale: isSpeaking ? 1.5 : 1.42, opacity: 0 }}
              transition={{
                duration: isSpeaking ? 1.2 : 1.45,
                repeat: Infinity,
                ease: 'easeOut',
              }}
              className={`absolute inset-0 rounded-full border-2 pointer-events-none ${
                isListening ? 'border-sky-400/75' : 'border-[#1e64c8]/70'
              }`}
            />
            <motion.span
              initial={{ scale: 0.95, opacity: 0.5 }}
              animate={{ scale: isSpeaking ? 1.72 : 1.62, opacity: 0 }}
              transition={{
                duration: isSpeaking ? 1.2 : 1.45,
                delay: 0.4,
                repeat: Infinity,
                ease: 'easeOut',
              }}
              className="absolute inset-0 rounded-full border border-sky-400/45 pointer-events-none"
            />
          </>
        )}

        {/* Breathing Neural Halo when Thinking (Replaces Spinning Circle) */}
        {isThinking && (
          <motion.span
            animate={{
              scale: [1, 1.22, 1],
              opacity: [0.55, 0.15, 0.55],
            }}
            transition={{
              duration: 1.8,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute -inset-1 rounded-full border border-indigo-400/60 bg-indigo-400/10 pointer-events-none"
          />
        )}

        {/* Main Circular Portrait Frame */}
        <motion.div
          animate={{
            y: isSpeaking
              ? [0, -2.5, 0, -1.8, 0]
              : isThinking
              ? [0, -3, 0]
              : isListening
              ? [0, -1.5, 0]
              : [0, -1.5, 0],
            scale: isSpeaking
              ? [1, 1.035, 0.995, 1.03, 1]
              : isListening
              ? [1, 1.03, 1]
              : isThinking
              ? [1, 1.02, 1]
              : 1,
          }}
          transition={{
            duration: isSpeaking ? 0.62 : isThinking ? 1.9 : isListening ? 1.2 : 3.4,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className={`relative ${dimensions} rounded-full overflow-hidden shadow-[0_8px_28px_rgba(12,39,84,0.22)] ring-2 ${
            isListening
              ? 'ring-sky-400'
              : isThinking
              ? 'ring-indigo-400/90'
              : isSpeaking
              ? 'ring-[#1e64c8]'
              : 'ring-white/80'
          } bg-[#b8defd]`}
        >
          {/* Custom Animated Vector Portrait matching Fexzy Prime's Blue Hoodie Avatar */}
          <svg
            viewBox="0 0 200 200"
            className="h-full w-full"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <radialGradient id={`${uid}-aura`} cx="50%" cy="42%" r="58%">
                <stop offset="0%" stopColor={isThinking ? '#e0e7ff' : '#d6ecff'} />
                <stop offset="68%" stopColor={isThinking ? '#bdd3fc' : '#b5dbfc'} />
                <stop offset="100%" stopColor={isThinking ? '#9cb9f8' : '#9ecdf9'} />
              </radialGradient>
              <linearGradient id={`${uid}-face`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#2774dc" />
                <stop offset="100%" stopColor="#1b5cb8" />
              </linearGradient>
              <linearGradient id={`${uid}-hoodie`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#113670" />
                <stop offset="100%" stopColor="#0a224a" />
              </linearGradient>
            </defs>

            {/* Sky-Blue Circle Backdrop */}
            <circle cx="100" cy="100" r="100" fill={`url(#${uid}-aura)`} />
            <motion.circle
              cx="100"
              cy="100"
              r="84"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.5"
              animate={{
                strokeOpacity: isThinking
                  ? [0.2, 0.65, 0.2]
                  : isListening || isSpeaking
                  ? [0.25, 0.55, 0.25]
                  : 0.28,
              }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            />

            {/* Subtle Thinking Neural Shimmer Wave Behind Silhouette */}
            {isThinking && (
              <motion.circle
                cx="100"
                cy="86"
                r="56"
                fill="#818cf8"
                animate={{
                  r: [42, 66, 42],
                  opacity: [0.1, 0.28, 0.1],
                }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}

            {/* Breathing Upper Body & Dark Navy Hoodie */}
            <motion.g
              animate={{
                y: isSpeaking ? [0, -2, 0] : isListening ? [0, -1.6, 0] : [0, -1.2, 0],
              }}
              transition={{
                duration: isSpeaking ? 0.55 : isListening ? 1.2 : 3.2,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            >
              {/* Shoulders & Torso */}
              <path
                d="M 34 186 C 36 152, 56 138, 82 135 L 118 135 C 144 138, 164 152, 166 186 Z"
                fill={`url(#${uid}-hoodie)`}
              />

              {/* Hoodie Collar Fold */}
              <path
                d="M 65 134 C 66 122, 82 119, 100 119 C 118 119, 134 122, 135 134 C 127 148, 113 154, 100 154 C 87 154, 73 148, 65 134 Z"
                fill="#0d2b5b"
              />
              <path
                d="M 73 135 C 82 146, 91 151, 100 151 C 109 151, 118 146, 127 135"
                fill="none"
                stroke="#194a94"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {/* Crisp White Hoodie Drawstrings */}
              <motion.rect
                x="85.5"
                y="148"
                width="4"
                height="36"
                rx="2"
                fill="#f8fbff"
                animate={{
                  rotate: isSpeaking ? [-1.8, 1.8, -1.8] : [-0.6, 0.6, -0.6],
                }}
                transition={{ duration: isSpeaking ? 1.1 : 2.4, repeat: Infinity, ease: 'easeInOut' }}
              />
              <motion.rect
                x="110.5"
                y="148"
                width="4"
                height="36"
                rx="2"
                fill="#f8fbff"
                animate={{
                  rotate: isSpeaking ? [1.8, -1.8, 1.8] : [0.6, -0.6, 0.6],
                }}
                transition={{ duration: isSpeaking ? 1.1 : 2.4, repeat: Infinity, ease: 'easeInOut' }}
              />
            </motion.g>

            {/* Animated Head, Curly Hair & Royal Blue Face Silhouette */}
            <motion.g
              animate={{
                rotate: isThinking
                  ? [-3.5, 2.5, -3.5]
                  : isListening
                  ? [0, 2.2, 0, -1.2, 0]
                  : isSpeaking
                  ? [-1.6, 1.6, -1.0, 0.8, 0]
                  : [0, 0.8, 0, -0.8, 0],
                y: isSpeaking ? [0, -2.5, 0] : isThinking ? [0, -1.8, 0] : [0, -1, 0],
              }}
              style={{ originX: '100px', originY: '115px' }}
              transition={{
                duration: isSpeaking ? 0.5 : isThinking ? 1.85 : isListening ? 1.6 : 4.2,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            >
              {/* Neck */}
              <path
                d="M 87 110 L 113 110 L 115 139 C 108 147, 92 147, 85 139 Z"
                fill="#1956ad"
              />
              {/* Chin Shadow */}
              <ellipse cx="100" cy="117" rx="14" ry="6" fill="#13458f" opacity="0.55" />

              {/* Ears */}
              <ellipse cx="69" cy="92" rx="6.5" ry="10.5" fill="#1b5cb8" />
              <ellipse cx="131" cy="92" rx="6.5" ry="10.5" fill="#1b5cb8" />

              {/* Face Silhouette */}
              <path
                d="M 72 74 C 72 56, 128 56, 128 74 L 126 98 C 124 113, 111 122, 100 122 C 89 122, 76 113, 74 98 Z"
                fill={`url(#${uid}-face)`}
              />

              {/* Dark Navy Curly Afro Hair */}
              <g fill="#0c2856">
                <circle cx="100" cy="45" r="13" />
                <circle cx="85" cy="48" r="12" />
                <circle cx="115" cy="48" r="12" />
                <circle cx="73" cy="57" r="11" />
                <circle cx="127" cy="57" r="11" />
                <circle cx="68" cy="70" r="10" />
                <circle cx="132" cy="70" r="10" />
                <circle cx="71" cy="81" r="7.5" />
                <circle cx="129" cy="81" r="7.5" />
                {/* Inner Curl Crown */}
                <circle cx="92" cy="54" r="11" />
                <circle cx="108" cy="54" r="11" />
                <circle cx="80" cy="61" r="10" />
                <circle cx="120" cy="61" r="10" />
                {/* Clean Fade Taper */}
                <path d="M 70 76 L 75 74 L 74 87 L 70 84 Z" />
                <path d="M 130 76 L 125 74 L 126 87 L 130 84 Z" />
              </g>

              {/* Listening Acoustic Pulse Bars on Face */}
              {isListening && (
                <g transform="translate(88, 99)">
                  {[0, 1, 2, 3].map((bar) => (
                    <motion.rect
                      key={bar}
                      x={bar * 7}
                      y={0}
                      width="3.2"
                      rx="1.6"
                      fill="#e0f2fe"
                      animate={{
                        height: [3, 9, 4, 11, 3],
                        y: [4, 1, 3.5, 0, 4],
                        opacity: [0.65, 1, 0.75, 1, 0.65],
                      }}
                      transition={{
                        duration: 0.7,
                        delay: bar * 0.11,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                    />
                  ))}
                </g>
              )}

              {/* Thinking Thought-Wave Dots on Face */}
              {isThinking && (
                <g transform="translate(87, 102)">
                  {[0, 1, 2].map((dot) => (
                    <motion.circle
                      key={dot}
                      cx={dot * 13}
                      cy={0}
                      r="2.6"
                      fill="#e0e7ff"
                      animate={{
                        cy: [0, -4, 0],
                        opacity: [0.45, 1, 0.45],
                      }}
                      transition={{
                        duration: 0.9,
                        delay: dot * 0.18,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                    />
                  ))}
                </g>
              )}

              {/* Voice-Reactive Equalizer Bars on Face when Responding/Speaking */}
              {isSpeaking && (
                <g transform="translate(86, 97)">
                  {[0, 1, 2, 3, 4].map((bar) => (
                    <motion.rect
                      key={bar}
                      x={bar * 6}
                      y={0}
                      width="3.2"
                      rx="1.6"
                      fill="#d6ecff"
                      animate={{
                        height: [3, 11 + (bar % 2) * 4, 4, 13, 3],
                        y: [4.5, 0, 3.5, -1, 4.5],
                      }}
                      transition={{
                        duration: 0.46,
                        delay: bar * 0.08,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                    />
                  ))}
                </g>
              )}
            </motion.g>
          </svg>
        </motion.div>
      </div>

      {/* Live Status & Active Model Pill (shown on md/lg sizes when enabled) */}
      {showStatusPill && size !== 'sm' && (activeEngine || modeLabel) && (
        <div className="mt-2.5 flex items-center gap-1.5 rounded-full bg-white/85 backdrop-blur-md border border-[#1e64c8]/15 px-2.5 py-0.5 shadow-sm">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isSpeaking
                ? 'bg-[#1e64c8] animate-ping'
                : isListening
                ? 'bg-sky-500 animate-pulse'
                : isThinking
                ? 'bg-indigo-500 animate-pulse'
                : 'bg-emerald-500'
            }`}
          />
          <span className="text-[10px] font-semibold text-[#0c2754]">
            {isListening
              ? 'Listening...'
              : isThinking
              ? 'Thinking...'
              : isSpeaking
              ? 'Speaking'
              : modeLabel ?? 'Ready'}
          </span>
          {activeEngine && (
            <span className="text-[10px] font-medium text-[#1e64c8]">
              · {activeEngine}
            </span>
          )}
        </div>
      )}
    </div>
  );
}