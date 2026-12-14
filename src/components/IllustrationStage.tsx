import React from 'react';
import { motion } from 'framer-motion';
import { FaXmark, FaWandMagicSparkles } from 'react-icons/fa6';
import type { PrimeIllustration } from '../types/prime';

interface Props {
  illustration: PrimeIllustration;
  darkSurface: boolean;
  constraintsRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
}

function sanitizeSvg(rawSvg: string): string {
  return rawSvg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

export function IllustrationStage({
  illustration,
  darkSurface,
  constraintsRef,
  onClose,
}: Props) {
  const safeSvg = sanitizeSvg(illustration.svg);

  return (
    <motion.div
      drag
      dragConstraints={constraintsRef}
      dragMomentum={false}
      initial={{ opacity: 0, scale: 0.92, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, y: 16 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className={`w-full max-w-lg rounded-2xl border backdrop-blur-2xl overflow-hidden shadow-2xl cursor-grab active:cursor-grabbing ${
        darkSurface
          ? 'border-sky-400/25 bg-slate-950/80 text-white'
          : 'border-[#1e64c8]/20 bg-white/90 text-[#0c2754]'
      }`}
    >
      <div
        className={`flex items-center justify-between px-3.5 py-2 border-b ${
          darkSurface ? 'border-white/10' : 'border-[#1e64c8]/10'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <FaWandMagicSparkles className="h-3 w-3 text-cyan-400 shrink-0" />
          <span className="text-xs font-semibold truncate">{illustration.title}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={`h-6 w-6 rounded-lg flex items-center justify-center transition-colors ${
            darkSurface ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
          }`}
        >
          <FaXmark className="h-3 w-3" />
        </button>
      </div>

      <div
        className="p-3 [&_svg]:w-full [&_svg]:h-auto [&_svg]:max-h-[260px]"
        dangerouslySetInnerHTML={{ __html: safeSvg }}
      />

      {illustration.caption && (
        <div
          className={`px-3.5 py-2 text-[11px] border-t ${
            darkSurface
              ? 'border-white/10 text-sky-200/80 bg-white/[0.02]'
              : 'border-[#1e64c8]/10 text-[#0c2754]/75 bg-sky-50/40'
          }`}
        >
          {illustration.caption}
        </div>
      )}
    </motion.div>
  );
}