import React from 'react';
import { motion } from 'framer-motion';
import { useTheme } from '../context/ThemeContext';

export const AmbientBackground: React.FC = () => {
  const { isLight } = useTheme();
  const primaryStroke = isLight ? '#F97316' : '#10B981';
  const secondaryStroke = isLight ? '#EA580C' : '#047857';
  const tertiaryStroke = isLight ? '#F59E0B' : '#D4B779';

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-0 bg-[var(--yt-bg-main)] transition-colors duration-300">
      {/* 1. Architectural Dot Grid */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage: `radial-gradient(${isLight ? '#D1D5DB' : '#26362E'} 1.2px, transparent 1.2px)`,
          backgroundSize: '30px 30px',
        }}
      />

      {/* 2. Atmospheric Color Blooms */}
      <motion.div
        animate={{
          x: [0, 35, -25, 0],
          y: [0, -40, 25, 0],
          scale: [1, 1.12, 0.92, 1],
        }}
        transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
        className={`absolute -top-40 -right-40 w-[560px] h-[560px] rounded-full blur-3xl ${
          isLight
            ? 'bg-gradient-to-br from-[#F97316]/14 via-[#FFF1E6]/40 to-transparent'
            : 'bg-gradient-to-br from-[#047857]/25 via-[#10B981]/10 to-transparent'
        }`}
      />

      <motion.div
        animate={{
          x: [0, -40, 30, 0],
          y: [0, 35, -35, 0],
          scale: [1, 1.18, 0.9, 1],
        }}
        transition={{ duration: 30, repeat: Infinity, ease: 'easeInOut' }}
        className={`absolute top-1/3 -left-40 w-[520px] h-[520px] rounded-full blur-3xl ${
          isLight
            ? 'bg-gradient-to-tr from-[#EA580C]/12 via-[#FFF1E6]/30 to-transparent'
            : 'bg-gradient-to-tr from-[#10B981]/15 via-[#047857]/10 to-transparent'
        }`}
      />

      <div
        className={`absolute bottom-0 right-1/4 w-[420px] h-[420px] rounded-full blur-3xl ${
          isLight
            ? 'bg-gradient-to-tl from-[#F97316]/10 via-[#FFF1E6]/25 to-transparent'
            : 'bg-gradient-to-tl from-[#D4B779]/8 via-[#047857]/10 to-transparent'
        }`}
      />

      {/* 3. Vintage Rotating Cinema Film-Reel Backdrop Layers (Visible in Dark Mode; Light Mode uses clean video-matched airy white) */}
      {!isLight && (
        <>
          <div className="absolute -top-24 -right-24 w-[460px] h-[460px] sm:w-[620px] sm:h-[620px] blur-[1.2px] film-reel-spin opacity-[0.14]">
            <svg viewBox="0 0 400 400" fill="none" className="w-full h-full">
              <circle cx="200" cy="200" r="190" stroke={secondaryStroke} strokeWidth="2.5" strokeDasharray="10 8" />
              <circle cx="200" cy="200" r="168" stroke={primaryStroke} strokeWidth="1.5" strokeOpacity="0.5" />
              <circle cx="200" cy="200" r="154" stroke={tertiaryStroke} strokeWidth="1" strokeDasharray="3 14" strokeOpacity="0.6" />
              {[0, 72, 144, 216, 288].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const cx = 200 + Math.cos(rad) * 102;
                const cy = 200 + Math.sin(rad) * 102;
                return (
                  <circle
                    key={deg}
                    cx={cx}
                    cy={cy}
                    r="34"
                    stroke={tertiaryStroke}
                    strokeWidth="1.6"
                    fill="#080B0A"
                    fillOpacity="0.45"
                  />
                );
              })}
              <circle cx="200" cy="200" r="38" stroke={primaryStroke} strokeWidth="2" />
              <circle cx="200" cy="200" r="14" stroke={tertiaryStroke} strokeWidth="2" />
            </svg>
          </div>

          <div className="absolute -bottom-36 -left-32 w-[400px] h-[400px] sm:w-[540px] sm:h-[540px] blur-[1.5px] film-reel-spin-reverse opacity-[0.11]">
            <svg viewBox="0 0 400 400" fill="none" className="w-full h-full">
              <circle cx="200" cy="200" r="185" stroke={tertiaryStroke} strokeWidth="2" strokeDasharray="8 10" />
              <circle cx="200" cy="200" r="148" stroke={secondaryStroke} strokeWidth="1.5" />
              {[0, 60, 120, 180, 240, 300].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const cx = 200 + Math.cos(rad) * 95;
                const cy = 200 + Math.sin(rad) * 95;
                return <circle key={deg} cx={cx} cy={cy} r="28" stroke={primaryStroke} strokeWidth="1.4" />;
              })}
              <circle cx="200" cy="200" r="32" stroke={tertiaryStroke} strokeWidth="1.8" />
            </svg>
          </div>
        </>
      )}
    </div>
  );
};
