import React, { useId } from 'react';
import { useTheme } from '../context/ThemeContext';

export type YatraLogoVariant = 'full' | 'compact' | 'icon' | 'chatbot';

interface YatraLogoProps {
  variant?: YatraLogoVariant;
  className?: string;
  showTagline?: boolean;
}

/**
 * Recreates the transparent YATRA AI emblem (emerald compass ring, metallic gold pin,
 * India map silhouette, sweeping flight ribbon + plane, twin emerald mountain peaks)
 * and adaptive geometric wordmark for crisp legibility on both Obsidian Dark and White/Orange Light themes.
 */
export const YatraEmblem: React.FC<{ size?: number; className?: string }> = ({
  size = 44,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const { isLight } = useTheme();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 106"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`flex-shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`gold_${uid}`} x1="28" y1="14" x2="92" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0B8" />
          <stop offset="32%" stopColor="#E6B956" />
          <stop offset="72%" stopColor="#C5902A" />
          <stop offset="100%" stopColor="#8E6012" />
        </linearGradient>
        <linearGradient id={`goldAlt_${uid}`} x1="18" y1="68" x2="104" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B88322" />
          <stop offset="50%" stopColor="#F5D57A" />
          <stop offset="100%" stopColor="#FCE79C" />
        </linearGradient>
        <linearGradient id={`emerald_${uid}`} x1="18" y1="78" x2="102" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isLight ? '#047857' : '#059669'} />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor={isLight ? '#059669' : '#34D399'} />
        </linearGradient>
        <filter id={`drop_${uid}`} x="-10%" y="-10%" width="120%" height="125%">
          <feDropShadow
            dx="0"
            dy="1.5"
            stdDeviation={isLight ? '1.2' : '1.8'}
            floodColor={isLight ? '#1F2937' : '#000000'}
            floodOpacity={isLight ? '0.24' : '0.45'}
          />
        </filter>
      </defs>

      <g filter={`url(#drop_${uid})`}>
        {/* Outer Compass Arc */}
        <path
          d="M 27 72 A 39 39 0 1 1 93 72"
          stroke={`url(#emerald_${uid})`}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M 32 70 A 34 34 0 1 1 88 70"
          stroke="#D4B779"
          strokeOpacity="0.45"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* North Compass Needle Spike */}
        <polygon
          points="60,2 56.2,17 60,14.5 63.8,17"
          fill={`url(#gold_${uid})`}
          stroke={isLight ? '#784E0B' : 'none'}
          strokeWidth={isLight ? '0.4' : '0'}
        />

        {/* Golden Map Pin with Inner Cutout */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 60 19 C 44.5 19 32 31.5 32 47 C 32 62.5 52 80.5 60 88.5 C 68 80.5 88 62.5 88 47 C 88 31.5 75.5 19 60 19 Z M 60 28.5 C 49.8 28.5 41.5 36.8 41.5 47 C 41.5 57.2 49.8 65.5 60 65.5 C 70.2 65.5 78.5 57.2 78.5 47 C 78.5 36.8 70.2 28.5 60 28.5 Z"
          fill={`url(#gold_${uid})`}
          stroke={isLight ? '#7A510A' : '#3B2804'}
          strokeOpacity={isLight ? '0.45' : '0.35'}
          strokeWidth="0.7"
        />

        {/* India Map Silhouette inside Pin */}
        <path
          d="M 57.8 32.5 L 60.5 31.8 L 62.3 33.4 L 61.8 36.2 L 63.6 38.0 L 66.2 38.8 L 68.5 37.8 L 71.2 38.6 L 71.9 40.5 L 69.7 42.3 L 68.2 44.5 L 65.8 44.8 L 65.0 47.2 L 63.4 49.0 L 62.2 52.8 L 59.8 57.6 L 58.6 60.4 L 57.1 57.2 L 55.6 53.1 L 55.1 48.8 L 52.8 47.4 L 50.2 46.8 L 49.4 44.6 L 51.4 43.3 L 49.8 41.5 L 52.2 39.2 L 54.6 38.2 L 55.4 35.1 Z"
          fill={`url(#gold_${uid})`}
          stroke={isLight ? '#7A510A' : 'none'}
          strokeWidth={isLight ? '0.45' : '0'}
        />

        {/* Emerald & Gold Faceted Mountain Peaks at Pin Base */}
        {/* Left Mountain */}
        <polygon points="22,87 40,68 51,83" fill={`url(#emerald_${uid})`} />
        <polygon points="40,68 45,76 38,85 51,83" fill={isLight ? '#065F46' : '#033F2E'} />
        <polyline points="35,73.5 40,68 45,76" stroke="#FCE79C" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />

        {/* Right Mountain */}
        <polygon points="69,83 80,68 98,87" fill={`url(#emerald_${uid})`} />
        <polygon points="80,68 75,76 82,85 69,83" fill={isLight ? '#065F46' : '#033F2E'} />
        <polyline points="75,76 80,68 85,73.5" stroke="#FCE79C" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />

        {/* Golden Orbit Swoosh Launching Airplane */}
        <path
          d="M 16 67 C 19 75 43 70 67 56 C 83 47 93 38 98 32 C 89 39 74 49 60 56 C 37 68 20 68 18 63 Z"
          fill={`url(#goldAlt_${uid})`}
        />

        {/* Metallic Airplane Ascending Top-Right */}
        <g transform="translate(103, 24) rotate(-32)">
          <path
            d="M -7 0 L 7 -1.2 L 9.5 0 L 7 1.2 L -7 0 Z M 0 -0.8 L -3.5 -8.5 L -1 -8.5 L 3.8 -0.9 Z M 0 0.8 L -3.5 8.5 L -1 8.5 L 3.8 0.9 Z M -5.5 -0.4 L -8 -4.2 L -6.5 -4.2 L -4 -0.4 Z M -5.5 0.4 L -8 4.2 L -6.5 4.2 L -4 0.4 Z"
            fill={`url(#goldAlt_${uid})`}
            stroke={isLight ? '#7A510A' : 'none'}
            strokeWidth={isLight ? '0.35' : '0'}
          />
        </g>

        {/* Golden Curved Horizon Arc */}
        <path
          d="M 18 92 Q 60 81 102 92 Q 60 84.5 18 92 Z"
          fill={`url(#gold_${uid})`}
        />
      </g>
    </svg>
  );
};

export const YatraLogo: React.FC<YatraLogoProps> = ({
  variant = 'compact',
  className = '',
  showTagline = true,
}) => {
  const { isLight } = useTheme();

  if (variant === 'icon') {
    return <YatraEmblem size={44} className={className} />;
  }

  if (variant === 'chatbot') {
    return (
      <div className={`inline-flex items-center justify-center ${className}`}>
        <YatraEmblem size={28} />
      </div>
    );
  }

  const isFull = variant === 'full';
  const yatraTextColor = isLight ? 'text-[#1F2937]' : 'text-[#F5F5F0]';
  const aiClass = isLight
    ? 'bg-gradient-to-br from-[#F97316] via-[#EA580C] to-[#C2410C] bg-clip-text text-transparent'
    : 'bg-gradient-to-br from-[#34D399] via-[#10B981] to-[#059669] bg-clip-text text-transparent';

  return (
    <div
      className={`inline-flex ${
        isFull ? 'flex-col items-center text-center gap-1.5' : 'items-center gap-2.5 text-left'
      } select-none ${className}`}
    >
      <YatraEmblem size={isFull ? 76 : 44} />

      <div className={`flex flex-col ${isFull ? 'items-center' : 'items-start'}`}>
        <div
          className={`flex items-baseline font-black tracking-[0.12em] leading-none ${
            isFull ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-xl'
          }`}
          style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
        >
          <span className={yatraTextColor}>YATRA</span>
          <span className={`ml-1.5 ${aiClass}`}>AI</span>
        </div>

        {showTagline && (
          <div className="flex items-center gap-1.5 mt-1">
            {isFull && (
              <span
                className={`h-[1.5px] w-6 rounded-full ${
                  isLight
                    ? 'bg-gradient-to-r from-transparent to-[#F97316]'
                    : 'bg-gradient-to-r from-transparent to-[#D4B779]'
                }`}
              />
            )}
            <span
              className={`font-bold uppercase tracking-[0.22em] ${
                isFull ? 'text-[9px]' : 'text-[8.5px]'
              } ${isLight ? 'text-[#EA580C]' : 'text-[#D4B779]'}`}
            >
              Explore • Plan • Travel
            </span>
            {isFull && (
              <span
                className={`h-[1.5px] w-6 rounded-full ${
                  isLight
                    ? 'bg-gradient-to-l from-transparent to-[#F97316]'
                    : 'bg-gradient-to-l from-transparent to-[#D4B779]'
                }`}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
};
