import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';

interface DraggableOrbProps {
  storageKey: string;
  constraintsRef: React.RefObject<HTMLElement | null>;
  className?: string;
  children: React.ReactNode;
}

export function DraggableOrb({
  storageKey,
  constraintsRef,
  className = '',
  children,
}: DraggableOrbProps) {
  const [savedPos] = useState<{ x: number; y: number }>(() => {
    try {
      const raw = localStorage.getItem(`prime_orb_${storageKey}`);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return { x: 0, y: 0 };
  });

  const draggingRef = useRef(false);

  return (
    <motion.div
      drag
      dragConstraints={constraintsRef}
      dragElastic={0.12}
      dragMomentum={false}
      initial={savedPos}
      onDragStart={() => {
        draggingRef.current = true;
      }}
      onDragEnd={(_e, info) => {
        const next = {
          x: savedPos.x + info.offset.x,
          y: savedPos.y + info.offset.y,
        };
        savedPos.x = next.x;
        savedPos.y = next.y;
        try {
          localStorage.setItem(`prime_orb_${storageKey}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        setTimeout(() => {
          draggingRef.current = false;
        }, 60);
      }}
      onClickCapture={(e) => {
        if (draggingRef.current) {
          e.stopPropagation();
          e.preventDefault();
        }
      }}
      whileDrag={{ scale: 1.07, cursor: 'grabbing' }}
      className={`touch-none cursor-grab active:cursor-grabbing ${className}`}
    >
      {children}
    </motion.div>
  );
}