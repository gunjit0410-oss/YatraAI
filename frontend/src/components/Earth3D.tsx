import React from 'react';
import { motion } from 'framer-motion';
import { Compass, Plane, MapPin } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface Earth3DProps {
  compact?: boolean;
}

/**
 * Lightweight GPU-accelerated 3D isometric globe with orbiting flight ring,
 * compass rose, and India coordinate highlights for Hero & Planner depth.
 */
export const Earth3D: React.FC<Earth3DProps> = ({ compact = false }) => {
  const sizeClass = compact ? 'w-32 h-32' : 'w-44 h-44 sm:w-52 sm:h-52';
  const { isLight } = useTheme();

  return (
    <div
      className={`relative flex items-center justify-center ${sizeClass} select-none pointer-events-none`}
      style={{ perspective: '900px' }}
    >
      <div
        className={`absolute inset-2 rounded-full blur-xl ${
          isLight
            ? 'bg-gradient-to-tr from-[#F97316]/30 via-[#FB923C]/20 to-[#10B981]/20'
            : 'bg-gradient-to-tr from-[#047857]/35 via-[#10B981]/20 to-[#D4B779]/15'
        }`}
      />

      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
        className={`absolute inset-0 rounded-full border border-dashed ${
          isLight ? 'border-[#F97316]/55' : 'border-[#D4B779]/45'
        }`}
        style={{ transform: 'rotateX(68deg) rotateZ(-14deg)' }}
      >
        <div
          className={`absolute -top-2.5 left-1/2 -translate-x-1/2 p-1 rounded-full border shadow-lg ${
            isLight
              ? 'bg-white border-[#F97316]/50'
              : 'bg-[#111815] border-[#D4B779]/60'
          }`}
        >
          <Plane className={`w-3.5 h-3.5 ${isLight ? 'text-[#F97316]' : 'text-[#D4B779]'}`} />
        </div>
      </motion.div>

      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
        className={`absolute inset-3 rounded-full border ${
          isLight ? 'border-[#EA580C]/35' : 'border-[#10B981]/40'
        }`}
        style={{ transform: 'rotateY(55deg) rotateX(18deg)' }}
      />

      <div
        className={`relative w-[72%] h-[72%] rounded-full border shadow-2xl overflow-hidden flex items-center justify-center ${
          isLight ? 'border-[#F97316]/45' : 'border-[#10B981]/50'
        }`}
        style={{
          background: isLight
            ? 'radial-gradient(circle at 32% 28%, #FB923C 0%, #EA580C 42%, #9A3412 80%, #431407 100%)'
            : 'radial-gradient(circle at 32% 28%, #10B981 0%, #047857 38%, #111815 78%, #080B0A 100%)',
          boxShadow: isLight
            ? 'inset -12px -12px 24px rgba(67,20,7,0.45), 0 0 28px rgba(249,115,22,0.22)'
            : 'inset -14px -14px 28px rgba(8,11,10,0.85), 0 0 30px rgba(16,185,129,0.22)',
        }}
      >
        <motion.svg
          viewBox="0 0 120 120"
          animate={{ x: [-12, 12, -12] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="w-full h-full opacity-45"
        >
          <ellipse cx="60" cy="60" rx="22" ry="56" fill="none" stroke={isLight ? '#FFF1E6' : '#D4B779'} strokeWidth="1" />
          <ellipse cx="60" cy="60" rx="42" ry="56" fill="none" stroke={isLight ? '#FDE68A' : '#34D399'} strokeWidth="0.9" />
          <line x1="6" y1="40" x2="114" y2="40" stroke={isLight ? '#FFF1E6' : '#34D399'} strokeWidth="0.8" />
          <line x1="6" y1="60" x2="114" y2="60" stroke={isLight ? '#FDE68A' : '#D4B779'} strokeWidth="1" />
          <line x1="6" y1="80" x2="114" y2="80" stroke={isLight ? '#FFF1E6' : '#34D399'} strokeWidth="0.8" />
        </motion.svg>

        <div className="absolute top-[34%] left-[52%] flex items-center justify-center">
          <MapPin className="w-4 h-4 text-[#FDE68A] drop-shadow-[0_0_6px_rgba(253,230,138,0.9)]" />
        </div>
        <div className="absolute bottom-[32%] left-[42%] w-2 h-2 rounded-full bg-white shadow-[0_0_8px_#fff]" />
        <div className="absolute top-[48%] right-[30%] w-1.5 h-1.5 rounded-full bg-[#FDE68A]" />
      </div>

      <div className="absolute -bottom-1 -right-1 bg-[var(--yt-bg-card)] border border-[var(--yt-border)] p-1.5 rounded-xl shadow-lg">
        <Compass className="w-4 h-4 text-[var(--yt-accent)]" />
      </div>
    </div>
  );
};
