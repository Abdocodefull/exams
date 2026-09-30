import React from 'react';

interface BrandLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  stacked?: boolean;
}

export const QudratLogoEmblem: React.FC<{ size?: number; className?: string }> = ({ 
  size = 64, 
  className = '' 
}) => {
  return (
    <div style={{ width: size, height: size }} className={`relative select-none flex-shrink-0 ${className}`}>
      <svg
        viewBox="0 0 400 400"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_10px_20px_rgba(0,0,0,0.25)] overflow-visible"
      >
        <defs>
          {/* Blue / Cyan left frame gradient */}
          <linearGradient id="left_frame_grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00E5FF" />
            <stop offset="40%" stopColor="#0091EA" />
            <stop offset="100%" stopColor="#2979FF" />
          </linearGradient>

          {/* Indigo / Purple right frame gradient */}
          <linearGradient id="right_frame_grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#448AFF" />
            <stop offset="50%" stopColor="#304FFE" />
            <stop offset="100%" stopColor="#6200EA" />
          </linearGradient>

          {/* Cyan inner chevron gradient */}
          <linearGradient id="inner_cyan_grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E0F7FA" />
            <stop offset="40%" stopColor="#00E5FF" />
            <stop offset="100%" stopColor="#00B0FF" />
          </linearGradient>

          {/* Orange inner chevron gradient */}
          <linearGradient id="inner_orange_grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFE082" />
            <stop offset="40%" stopColor="#FFB300" />
            <stop offset="100%" stopColor="#FB8C00" />
          </linearGradient>

          {/* Center exam paper gradient */}
          <linearGradient id="paper_grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#EAB308" />
          </linearGradient>

          {/* Glow filter */}
          <filter id="soft_glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* --- LEFT DIAMOND FRAME (Cyan / Royal Blue) --- */}
        <g transform="translate(130, 200) rotate(45)">
          <rect
            x="-72"
            y="-72"
            width="144"
            height="144"
            rx="24"
            fill="none"
            stroke="url(#left_frame_grad)"
            strokeWidth="18"
            strokeLinejoin="round"
          />
        </g>

        {/* --- RIGHT DIAMOND FRAME (Royal Blue / Indigo) --- */}
        <g transform="translate(270, 200) rotate(45)">
          <rect
            x="-72"
            y="-72"
            width="144"
            height="144"
            rx="24"
            fill="none"
            stroke="url(#right_frame_grad)"
            strokeWidth="18"
            strokeLinejoin="round"
          />
        </g>

        {/* --- LEFT INNER CYAN CHEVRON (<) --- */}
        <path
          d="M148 140 L96 198 L148 256"
          fill="none"
          stroke="url(#inner_cyan_grad)"
          strokeWidth="14"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Specular highlights on left chevron */}
        <path
          d="M144 146 L104 198 L144 250"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.8"
        />

        {/* --- RIGHT INNER ORANGE CHEVRON (>) --- */}
        <path
          d="M252 140 L304 198 L252 256"
          fill="none"
          stroke="url(#inner_orange_grad)"
          strokeWidth="14"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Specular highlights on right chevron */}
        <path
          d="M256 146 L296 198 L256 250"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.8"
        />

        {/* --- CENTER EXAM QUESTION SHEET (Golden Paper with أ، ب، ج، د) --- */}
        <g transform="translate(200, 200)">
          {/* Paper sheet shadow & body */}
          <rect
            x="-30"
            y="-46"
            width="60"
            height="92"
            rx="8"
            fill="url(#paper_grad)"
            stroke="#CA8A04"
            strokeWidth="2.5"
          />

          {/* Option 1: (أ) */}
          <circle cx="-16" cy="-30" r="7" fill="#0F172A" />
          <text x="-16" y="-26.5" fill="#FFFFFF" fontSize="9" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">أ</text>
          <line x1="-5" y1="-30" x2="20" y2="-30" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />

          {/* Option 2: (ب) */}
          <circle cx="-16" cy="-10" r="7" fill="#0F172A" />
          <text x="-16" y="-6.5" fill="#FFFFFF" fontSize="9" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">ب</text>
          <line x1="-5" y1="-10" x2="16" y2="-10" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />

          {/* Option 3: (ج) WITH CHECKMARK */}
          <circle cx="-16" cy="10" r="7" fill="#0F172A" />
          <text x="-16" y="13.5" fill="#FFFFFF" fontSize="9" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">ج</text>
          <line x1="-5" y1="10" x2="10" y2="10" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />
          {/* Green / Dark Checkmark beside 'ج' */}
          <path d="M12 9 L15 13 L24 5" fill="none" stroke="#15803D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

          {/* Option 4: (د) */}
          <circle cx="-16" cy="30" r="7" fill="#0F172A" />
          <text x="-16" y="33.5" fill="#FFFFFF" fontSize="9" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">د</text>
          <line x1="-5" y1="30" x2="18" y2="30" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
};

export const BrandLogo: React.FC<BrandLogoProps> = ({ 
  className = '', 
  size = 'md', 
  showSubtitle = false,
  stacked = false
}) => {
  const pixelSizes = {
    sm: 36,
    md: 46,
    lg: 60,
    xl: 96
  };

  const textSizes = {
    sm: 'text-2xl',
    md: 'text-3xl sm:text-4xl',
    lg: 'text-4xl sm:text-5xl',
    xl: 'text-5xl sm:text-6xl'
  };

  return (
    <div className={`inline-flex items-center select-none ${stacked ? 'flex-col gap-2' : 'gap-3'} ${className}`}>
      {/* Exact uploaded logo emblem */}
      <QudratLogoEmblem size={pixelSizes[size]} />

      {/* Brand Name in Arabic */}
      <div className={`flex flex-col ${stacked ? 'items-center text-center' : ''}`}>
        <span className={`font-black tracking-tight text-white font-['Cairo',sans-serif] drop-shadow-md leading-none ${textSizes[size]}`}>
          قُــدراتـك
        </span>
        {showSubtitle && (
          <span className="text-[11px] font-bold text-yellow-300 tracking-wider mt-1 opacity-95">
            نظام اختبارات القدرات
          </span>
        )}
      </div>
    </div>
  );
};
