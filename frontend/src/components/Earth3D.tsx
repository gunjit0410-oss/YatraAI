import React from 'react';
import { motion } from 'framer-motion';
import { Compass, Plane, MapPin } from 'lucide-react';

interface Earth3DProps {
  compact?: boolean;
}

/**
 * Lightweight GPU-accelerated 3D isometric globe with orbiting flight ring,
 * compass rose, and India coordinate highlights for immersive Hero & Planner depth.
 */
export const Earth3D: React.FC<Earth3DProps> = ({ compact = false }) => {
  const sizeClass = compact ? 'w-32 h-32' : 'w-44 h-44 sm:w-52 sm:h-52';

  return (
    <div
      className={`relative flex items-center justify-center ${sizeClass} select-none pointer-events-none`}
      style={{ perspective: '900px' }}
    >
      <div className="absolute inset-2 rounded-full bg-gradient-to-tr from-[#047857]/35 via-[#10B981]/20 to-[#D4B779]/15 blur-xl" />

      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-0 rounded-full border border-dashed border-[#D4B779]/45"
        style={{ transform: 'rotateX(68deg) rotateZ(-14deg)' }}
      >
        <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-[#111815] p-1 rounded-full border border-[#D4B779]/60 shadow-lg">
          <Plane className="w-3.5 h-3.5 text-[#D4B779]" />
        </div>
      </motion.div>

      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-3 rounded-full border border-[#10B981]/40"
        style={{ transform: 'rotateY(55deg) rotateX(18deg)' }}
      />

      <div
        className="relative w-[72%] h-[72%] rounded-full border border-[#10B981]/50 shadow-2xl overflow-hidden flex items-center justify-center"
        style={{
          background:
            'radial-gradient(circle at 32% 28%, #10B981 0%, #047857 38%, #111815 78%, #080B0A 100%)',
          boxShadow:
            'inset -14px -14px 28px rgba(8,11,10,0.85), 0 0 30px rgba(16,185,129,0.22)',
        }}
      >
        <motion.svg
          viewBox="0 0 120 120"
          animate={{ x: [-12, 12, -12] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="w-full h-full opacity-45"
        >
          <ellipse cx="60" cy="60" rx="22" ry="56" fill="none" stroke="#D4B779" strokeWidth="1" />
          <ellipse cx="60" cy="60" rx="42" ry="56" fill="none" stroke="#34D399" strokeWidth="0.9" />
          <line x1="6" y1="40" x2="114" y2="40" stroke="#34D399" strokeWidth="0.8" />
          <line x1="6" y1="60" x2="114" y2="60" stroke="#D4B779" strokeWidth="1" />
          <line x1="6" y1="80" x2="114" y2="80" stroke="#34D399" strokeWidth="0.8" />
        </motion.svg>

        <div className="absolute top-[34%] left-[52%] flex items-center justify-center">
          <MapPin className="w-4 h-4 text-[#D4B779] drop-shadow-[0_0_6px_rgba(212,183,121,0.9)]" />
        </div>
        <div className="absolute bottom-[32%] left-[42%] w-2 h-2 rounded-full bg-[#34D399] shadow-[0_0_8px_#34D399]" />
        <div className="absolute top-[48%] right-[30%] w-1.5 h-1.5 rounded-full bg-[#D4B779]" />
      </div>

      <div className="absolute -bottom-1 -right-1 bg-[#19251F] border border-[#26362E] p-1.5 rounded-xl shadow-lg">
        <Compass className="w-4 h-4 text-[#10B981]" />
      </div>
    </div>
  );
};
