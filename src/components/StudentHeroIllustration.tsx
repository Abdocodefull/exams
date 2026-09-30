import React from 'react';

export const StudentHeroIllustration: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div className={`relative w-full max-w-2xl mx-auto aspect-[16/10] select-none ${className}`}>
      <svg
        viewBox="0 0 800 520"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-2xl overflow-visible"
      >
        <defs>
          {/* Drop shadows */}
          <filter id="glow_star" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>

          <filter id="soft_shadow" x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="2" dy="8" stdDeviation="6" floodOpacity="0.25" floodColor="#0c3a6b" />
          </filter>
        </defs>

        {/* --- Background Floating Sparkles --- */}
        <g filter="url(#glow_star)" fill="#A855F7">
          <path d="M 120 170 Q 120 185 105 185 Q 120 185 120 200 Q 120 185 135 185 Q 120 185 120 170 Z" />
          <path d="M 680 220 Q 680 232 668 232 Q 680 232 680 244 Q 680 232 692 232 Q 680 232 680 220 Z" />
          <path d="M 370 380 Q 370 398 352 398 Q 370 398 370 416 Q 370 398 388 398 Q 370 398 370 380 Z" />
          <path d="M 230 180 Q 230 186 224 186 Q 230 186 230 192 Q 230 186 236 186 Q 230 186 230 180 Z" fill="#FDE047" />
          <path d="M 580 180 Q 580 186 574 186 Q 580 186 580 192 Q 580 186 586 186 Q 580 186 580 180 Z" fill="#F43F5E" />
          <circle cx="190" cy="180" r="3" fill="#FFFFFF" opacity="0.8" />
          <circle cx="610" cy="190" r="3.5" fill="#FFFFFF" opacity="0.8" />
          <circle cx="490" cy="390" r="2.5" fill="#FDE047" opacity="0.9" />
          <circle cx="160" cy="340" r="3" fill="#A855F7" opacity="0.7" />
        </g>

        {/* Small energy dashes */}
        <line x1="125" y1="340" x2="150" y2="338" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
        <line x1="645" y1="360" x2="670" y2="375" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />

        {/* --- High-Five Celebration Sparkle Burst (Behind Hands) --- */}
        <g transform="translate(400, 230)">
          <polygon
            points="0,-65 18,-20 62,-20 28,10 42,54 0,26 -42,54 -28,10 -62,-20 -18,-20"
            fill="#FACC15"
            stroke="#CA8A04"
            strokeWidth="3"
            filter="url(#soft_shadow)"
          />
          <polygon
            points="0,-45 12,-14 44,-14 20,7 29,38 0,18 -29,38 -20,7 -44,-14 -12,-14"
            fill="#FEF08A"
          />
        </g>

        {/* CHARACTER 1: LEFT STUDENT (Purple Sweater + Pink Pants) */}
        <g id="student_left" filter="url(#soft_shadow)">
          <path
            d="M260 300 Q240 370 210 395 Q180 405 160 380 Q175 350 215 345 Z"
            fill="#E11D48"
            stroke="#1E293B"
            strokeWidth="4"
          />
          <g transform="translate(140, 360)">
            <ellipse cx="25" cy="40" rx="32" ry="16" fill="#F8FAFC" stroke="#1E293B" strokeWidth="3.5" />
            <path d="M-2 42 Q25 48 55 42" stroke="#06B6D4" strokeWidth="4" strokeLinecap="round" />
            <rect x="18" y="24" width="14" height="12" rx="3" fill="#06B6D4" />
          </g>

          <path
            d="M275 315 Q335 375 330 405 Q290 420 260 415 Q240 375 255 330 Z"
            fill="#F43F5E"
            stroke="#1E293B"
            strokeWidth="4"
          />

          <path
            d="M245 220 C230 250 220 310 265 320 C305 325 335 300 330 255 C325 220 295 210 245 220 Z"
            fill="#8B5CF6"
            stroke="#1E293B"
            strokeWidth="4.5"
          />

          <path d="M280 205 L280 220" stroke="#E29D72" strokeWidth="8" strokeLinecap="round" />
          <circle cx="282" cy="190" r="16" fill="#E29D72" stroke="#1E293B" strokeWidth="4" />
          <path d="M268 185 Q282 170 296 185 Q290 174 274 176 Z" fill="#3B1E12" stroke="#1E293B" strokeWidth="2.5" />

          <path
            d="M240 235 Q210 270 245 300"
            fill="none"
            stroke="#8B5CF6"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <circle cx="250" cy="298" r="12" fill="#E29D72" stroke="#1E293B" strokeWidth="3" />

          <g transform="translate(230, 260) rotate(-15)">
            <rect x="0" y="0" width="70" height="90" rx="8" fill="#84CC16" stroke="#1E293B" strokeWidth="3.5" />
            <path d="M12 10 L58 10 M12 25 L58 25 M12 40 L45 40" stroke="#4D7C0F" strokeWidth="3" strokeLinecap="round" />
            <rect x="-8" y="-14" width="55" height="40" rx="4" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
            <line x1="-2" y1="-6" x2="38" y2="-6" stroke="#CBD5E1" strokeWidth="2.5" />
            <line x1="-2" y1="4" x2="28" y2="4" stroke="#CBD5E1" strokeWidth="2.5" />
          </g>

          <path
            d="M295 230 Q340 210 392 232"
            fill="none"
            stroke="#8B5CF6"
            strokeWidth="20"
            strokeLinecap="round"
          />
          <g transform="translate(390, 220)">
            <path
              d="M0 12 L12 0 L24 8 L18 24 L2 22 Z"
              fill="#E29D72"
              stroke="#1E293B"
              strokeWidth="3.5"
            />
          </g>
        </g>

        {/* CHARACTER 2: RIGHT STUDENT (Coral Shirt + Dark Pants) */}
        <g id="student_right" filter="url(#soft_shadow)">
          <path
            d="M510 310 Q565 370 600 375 Q620 345 590 325 Q550 310 510 310 Z"
            fill="#1E293B"
            stroke="#0F172A"
            strokeWidth="4"
          />
          <g transform="translate(585, 335)">
            <ellipse cx="25" cy="35" rx="30" ry="15" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" />
            <path d="M0 38 Q25 44 50 38" stroke="#EC4899" strokeWidth="4" strokeLinecap="round" />
          </g>

          <path
            d="M480 320 Q485 390 460 425 Q420 420 440 370 Q450 330 480 320 Z"
            fill="#1E293B"
            stroke="#0F172A"
            strokeWidth="4"
          />

          <path
            d="M470 225 C520 220 540 260 520 310 C480 325 450 315 445 270 C440 240 455 225 470 225 Z"
            fill="#FB7185"
            stroke="#1E293B"
            strokeWidth="4.5"
          />

          <path d="M475 210 L475 225" stroke="#BA7350" strokeWidth="7" strokeLinecap="round" />
          <circle cx="475" cy="195" r="16" fill="#BA7350" stroke="#1E293B" strokeWidth="4" />
          <ellipse cx="488" cy="188" rx="8" ry="12" fill="#8B5CF6" stroke="#1E293B" strokeWidth="2.5" />
          <path d="M465 188 Q475 178 488 185" stroke="#1E293B" strokeWidth="3" fill="none" />

          <path
            d="M510 240 Q530 280 485 305"
            fill="none"
            stroke="#FB7185"
            strokeWidth="20"
            strokeLinecap="round"
          />
          <circle cx="480" cy="305" r="12" fill="#BA7350" stroke="#1E293B" strokeWidth="3" />

          <g transform="translate(440, 275) rotate(20)">
            <rect x="0" y="0" width="70" height="90" rx="8" fill="#84CC16" stroke="#1E293B" strokeWidth="3.5" />
            <path d="M12 15 L58 15 M12 30 L58 30 M12 45 L40 45" stroke="#4D7C0F" strokeWidth="3" strokeLinecap="round" />
            <rect x="25" y="-12" width="45" height="35" rx="4" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
            <line x1="30" y1="-4" x2="60" y2="-4" stroke="#CBD5E1" strokeWidth="2.5" />
          </g>

          <path
            d="M455 240 Q430 225 405 235"
            fill="none"
            stroke="#FB7185"
            strokeWidth="20"
            strokeLinecap="round"
          />
          <g transform="translate(398, 222)">
            <path
              d="M8 8 L-4 18 L6 26 L18 18 Z"
              fill="#BA7350"
              stroke="#1E293B"
              strokeWidth="3.5"
            />
          </g>
        </g>
      </svg>
    </div>
  );
};

// 3D Corner Clay / Glossy Ribbons matching the uploaded image exactly
export const GlossyCornerTubes: React.FC = () => {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 select-none">
      {/* Top Left Yellow 3D Tube Loop (Faithful smooth loop matching the image) */}
      <div className="absolute -top-10 -left-10 sm:-top-8 sm:-left-8 w-56 h-56 sm:w-72 sm:h-72 drop-shadow-[0_20px_35px_rgba(0,0,0,0.35)]">
        <svg viewBox="0 0 300 300" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="top_tube_body" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFF9C4" />
              <stop offset="20%" stopColor="#FACC15" />
              <stop offset="60%" stopColor="#EAB308" />
              <stop offset="100%" stopColor="#CA8A04" />
            </linearGradient>

            <linearGradient id="top_tube_shadow" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#B45309" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#78350F" stopOpacity="0.8" />
            </linearGradient>

            <filter id="top_blur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
          </defs>

          {/* Ambient drop shadow under the tube */}
          <path
            d="M-20 80 C40 10 140 30 130 90 C120 150 20 120 60 170 C90 205 160 190 200 230"
            fill="none"
            stroke="#0c3a6b"
            strokeWidth="56"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.3"
            transform="translate(4, 12)"
          />

          {/* Main 3D Tube Body */}
          <path
            d="M-20 80 C40 10 140 30 130 90 C120 150 20 120 60 170 C90 205 160 190 200 230"
            fill="none"
            stroke="url(#top_tube_body)"
            strokeWidth="52"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Bottom curve shading */}
          <path
            d="M-20 80 C40 10 140 30 130 90 C120 150 20 120 60 170 C90 205 160 190 200 230"
            fill="none"
            stroke="url(#top_tube_shadow)"
            strokeWidth="14"
            strokeLinecap="round"
            strokeLinejoin="round"
            transform="translate(4, 8)"
          />

          {/* Specular White Top Shine Line */}
          <path
            d="M-15 76 C42 14 136 34 126 90 C116 146 24 118 62 166 C90 198 156 186 195 224"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="10"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.85"
            transform="translate(-3, -5)"
          />

          {/* Extra pinpoint gleam */}
          <circle cx="75" cy="50" r="6" fill="#FFFFFF" opacity="0.9" filter="url(#top_blur)" />
          <circle cx="75" cy="50" r="3" fill="#FFFFFF" />
        </svg>
      </div>

      {/* Bottom Right Yellow 3D Tube Loop (Smooth S-curve looping offscreen) */}
      <div className="absolute -bottom-10 -right-10 sm:-bottom-8 sm:-right-8 w-56 h-56 sm:w-80 sm:h-80 drop-shadow-[0_20px_40px_rgba(0,0,0,0.4)]">
        <svg viewBox="0 0 320 320" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="bottom_tube_body" x1="100%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#CA8A04" />
              <stop offset="35%" stopColor="#EAB308" />
              <stop offset="70%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#FFF9C4" />
            </linearGradient>

            <linearGradient id="bottom_tube_shadow" x1="100%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#78350F" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#B45309" stopOpacity="0.3" />
            </linearGradient>
          </defs>

          {/* Ambient drop shadow under the tube */}
          <path
            d="M320 240 C250 310 160 270 170 190 C180 115 280 145 240 80 C210 35 140 45 90 -10"
            fill="none"
            stroke="#0c3a6b"
            strokeWidth="56"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.3"
            transform="translate(6, 14)"
          />

          {/* Main 3D Tube Body */}
          <path
            d="M320 240 C250 310 160 270 170 190 C180 115 280 145 240 80 C210 35 140 45 90 -10"
            fill="none"
            stroke="url(#bottom_tube_body)"
            strokeWidth="52"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Bottom shading for cylinder depth */}
          <path
            d="M320 240 C250 310 160 270 170 190 C180 115 280 145 240 80 C210 35 140 45 90 -10"
            fill="none"
            stroke="url(#bottom_tube_shadow)"
            strokeWidth="14"
            strokeLinecap="round"
            strokeLinejoin="round"
            transform="translate(4, 8)"
          />

          {/* Specular White Top Shine Line */}
          <path
            d="M320 240 C250 310 160 270 170 190 C180 115 280 145 240 80 C210 35 140 45 90 -10"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="10"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.85"
            transform="translate(-3, -5)"
          />

          {/* Pinpoint gleam */}
          <circle cx="210" cy="180" r="5" fill="#FFFFFF" opacity="0.9" />
        </svg>
      </div>
    </div>
  );
};
