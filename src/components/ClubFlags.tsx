import React from 'react';
import { CardTier } from '../game/types';

interface NationFlagProps {
  nationality: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'fill';
  className?: string;
}

const FLAG_DIMENSIONS = {
  xs: 'w-5 h-3.5',
  sm: 'w-6 h-4',
  md: 'w-8 h-5.5',
  lg: 'w-28 h-20 sm:w-36 sm:h-24',
  fill: 'w-full h-full',
};

export const NationFlag: React.FC<NationFlagProps> = ({
  nationality,
  size = 'sm',
  className = '',
}) => {
  const dim = FLAG_DIMENSIONS[size];
  const n = nationality.toLowerCase();

  const renderSvg = () => {
    if (n === 'england') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#ffffff" />
          <rect x="25" width="10" height="40" fill="#ce1124" />
          <rect y="15" width="60" height="10" fill="#ce1124" />
        </svg>
      );
    }
    if (n === 'brazil') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#009b3a" />
          <polygon points="30,5 54,20 30,35 6,20" fill="#fedf00" />
          <circle cx="30" cy="20" r="8.5" fill="#002776" />
          <path d="M21.8,19.2 Q30,16.5 38.2,21" stroke="#ffffff" strokeWidth="1.6" fill="none" />
        </svg>
      );
    }
    if (n === 'argentina') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="13.3" fill="#74acdf" />
          <rect y="13.3" width="60" height="13.4" fill="#ffffff" />
          <rect y="26.7" width="60" height="13.3" fill="#74acdf" />
          <circle cx="30" cy="20" r="4.2" fill="#f6b40e" stroke="#855a00" strokeWidth="0.6" />
        </svg>
      );
    }
    if (n === 'portugal') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="23" height="40" fill="#006600" />
          <rect x="23" width="37" height="40" fill="#ff0000" />
          <circle cx="23" cy="20" r="7" fill="#ffcc00" />
          <rect x="19.5" y="16" width="7" height="8" rx="1.5" fill="#ffffff" stroke="#cc0000" strokeWidth="1.2" />
        </svg>
      );
    }
    if (n === 'france') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="20" height="40" fill="#002395" />
          <rect x="20" width="20" height="40" fill="#ffffff" />
          <rect x="40" width="20" height="40" fill="#ed2939" />
        </svg>
      );
    }
    if (n === 'netherlands') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="13.3" fill="#ae1c28" />
          <rect y="13.3" width="60" height="13.4" fill="#ffffff" />
          <rect y="26.7" width="60" height="13.3" fill="#21468b" />
        </svg>
      );
    }
    if (n === 'italy') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="20" height="40" fill="#009246" />
          <rect x="20" width="20" height="40" fill="#ffffff" />
          <rect x="40" width="20" height="40" fill="#ce2b37" />
        </svg>
      );
    }
    if (n === 'spain') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="10" fill="#aa151b" />
          <rect y="10" width="60" height="20" fill="#f1bf00" />
          <rect y="30" width="60" height="10" fill="#aa151b" />
          <rect x="14" y="15" width="7" height="10" rx="1.5" fill="#aa151b" />
        </svg>
      );
    }
    if (n === 'norway') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#ba0c2f" />
          <rect x="16" width="11" height="40" fill="#ffffff" />
          <rect y="14.5" width="60" height="11" fill="#ffffff" />
          <rect x="18.5" width="6" height="40" fill="#00205b" />
          <rect y="17" width="60" height="6" fill="#00205b" />
        </svg>
      );
    }
    if (n === 'egypt') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="13.3" fill="#ce1126" />
          <rect y="13.3" width="60" height="13.4" fill="#ffffff" />
          <rect y="26.7" width="60" height="13.3" fill="#000000" />
          <path d="M27,16 L33,16 L31.5,24 L28.5,24 Z" fill="#c09300" />
        </svg>
      );
    }
    if (n === 'belgium') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="20" height="40" fill="#000000" />
          <rect x="20" width="20" height="40" fill="#fdda24" />
          <rect x="40" width="20" height="40" fill="#ef3340" />
        </svg>
      );
    }
    if (n === 'poland') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="20" fill="#ffffff" />
          <rect y="20" width="60" height="20" fill="#dc143c" />
        </svg>
      );
    }
    if (n === 'croatia') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="13.3" fill="#ff0000" />
          <rect y="13.3" width="60" height="13.4" fill="#ffffff" />
          <rect y="26.7" width="60" height="13.3" fill="#171796" />
          <rect x="25" y="14" width="10" height="12" rx="2" fill="#ffffff" stroke="#ff0000" strokeWidth="1.5" />
          <rect x="27" y="16" width="3" height="3" fill="#ff0000" />
          <rect x="30" y="19" width="3" height="3" fill="#ff0000" />
        </svg>
      );
    }
    if (n === 'germany') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="13.3" fill="#000000" />
          <rect y="13.3" width="60" height="13.4" fill="#dd0000" />
          <rect y="26.7" width="60" height="13.3" fill="#ffce00" />
        </svg>
      );
    }
    if (n === 'uruguay') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#ffffff" />
          {[1, 3, 5, 7].map((i) => (
            <rect key={i} y={i * 5} width="60" height="4.5" fill="#0038a8" />
          ))}
          <rect width="24" height="21" fill="#ffffff" />
          <circle cx="12" cy="10.5" r="5" fill="#fcd116" />
        </svg>
      );
    }
    if (n === 'colombia') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="20" fill="#fcd116" />
          <rect y="20" width="60" height="10" fill="#003893" />
          <rect y="30" width="60" height="10" fill="#ce1126" />
        </svg>
      );
    }
    if (n === 'ecuador') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="20" fill="#ffdd00" />
          <rect y="20" width="60" height="10" fill="#034ea2" />
          <rect y="30" width="60" height="10" fill="#ed1c24" />
          <circle cx="30" cy="20" r="4" fill="#8b5a2b" />
        </svg>
      );
    }
    if (n === 'japan') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#ffffff" />
          <circle cx="30" cy="20" r="10.5" fill="#bc002d" />
        </svg>
      );
    }
    if (n === 'south korea') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#ffffff" />
          <circle cx="30" cy="20" r="8.5" fill="#cd2e3a" />
          <path d="M21.5,20 A8.5,8.5 0 0,0 38.5,20 A4.25,4.25 0 0,1 30,20 A4.25,4.25 0 0,0 21.5,20 Z" fill="#0047a0" />
        </svg>
      );
    }
    if (n === 'morocco') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#c1272d" />
          <polygon points="30,11 32.5,18.5 40,18.5 34,23 36.2,30 30,25.6 23.8,30 26,23 20,18.5 27.5,18.5" fill="none" stroke="#006233" strokeWidth="2.2" />
        </svg>
      );
    }
    if (n === 'usa') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#ffffff" />
          {[0, 2, 4, 6, 8, 10, 12].map((i) => (
            <rect key={i} y={i * 3.1} width="60" height="3.1" fill="#b22234" />
          ))}
          <rect width="26" height="21.5" fill="#3c3b6e" />
        </svg>
      );
    }
    if (n === 'canada') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="15" height="40" fill="#ff0000" />
          <rect x="15" width="30" height="40" fill="#ffffff" />
          <rect x="45" width="15" height="40" fill="#ff0000" />
          <polygon points="30,10 33,18 39,17 35,23 36,27 31,26 31,31 29,31 29,26 24,27 25,23 21,17 27,18" fill="#ff0000" />
        </svg>
      );
    }
    if (n === 'mexico') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="20" height="40" fill="#006847" />
          <rect x="20" width="20" height="40" fill="#ffffff" />
          <rect x="40" width="20" height="40" fill="#ce1126" />
          <circle cx="30" cy="20" r="4" fill="#8b5a2b" />
        </svg>
      );
    }
    if (n === 'sweden') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#006aa7" />
          <rect x="17" width="8" height="40" fill="#fecc00" />
          <rect y="16" width="60" height="8" fill="#fecc00" />
        </svg>
      );
    }
    if (n === 'denmark') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#c8102e" />
          <rect x="18" width="6" height="40" fill="#ffffff" />
          <rect y="17" width="60" height="6" fill="#ffffff" />
        </svg>
      );
    }
    if (n === 'switzerland') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#ff0000" />
          <rect x="26" y="8" width="8" height="24" fill="#ffffff" />
          <rect x="18" y="16" width="24" height="8" fill="#ffffff" />
        </svg>
      );
    }
    if (n === 'scotland') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#005eb8" />
          <line x1="0" y1="0" x2="60" y2="40" stroke="#ffffff" strokeWidth="7" />
          <line x1="60" y1="0" x2="0" y2="40" stroke="#ffffff" strokeWidth="7" />
        </svg>
      );
    }
    if (n === 'turkey') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#e30a17" />
          <circle cx="24" cy="20" r="8.5" fill="#ffffff" />
          <circle cx="26.5" cy="20" r="6.8" fill="#e30a17" />
          <circle cx="35.5" cy="20" r="2.8" fill="#ffffff" />
        </svg>
      );
    }
    if (n === 'ukraine') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="20" fill="#0057b7" />
          <rect y="20" width="60" height="20" fill="#ffd700" />
        </svg>
      );
    }
    if (n === 'georgia') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#ffffff" />
          <rect x="25" width="10" height="40" fill="#ff0000" />
          <rect y="15" width="60" height="10" fill="#ff0000" />
          <circle cx="12" cy="8" r="2.2" fill="#ff0000" />
          <circle cx="48" cy="8" r="2.2" fill="#ff0000" />
          <circle cx="12" cy="32" r="2.2" fill="#ff0000" />
          <circle cx="48" cy="32" r="2.2" fill="#ff0000" />
        </svg>
      );
    }
    if (n === 'hungary') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="13.3" fill="#ce2939" />
          <rect y="13.3" width="60" height="13.4" fill="#ffffff" />
          <rect y="26.7" width="60" height="13.3" fill="#477050" />
        </svg>
      );
    }
    if (n === 'austria') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="13.3" fill="#ed2939" />
          <rect y="13.3" width="60" height="13.4" fill="#ffffff" />
          <rect y="26.7" width="60" height="13.3" fill="#ed2939" />
        </svg>
      );
    }
    if (n === 'ireland') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="20" height="40" fill="#169b62" />
          <rect x="20" width="20" height="40" fill="#ffffff" />
          <rect x="40" width="20" height="40" fill="#ff883e" />
        </svg>
      );
    }
    if (n === 'slovenia' || n === 'serbia') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="13.3" fill={n === 'serbia' ? '#c6363c' : '#ffffff'} />
          <rect y="13.3" width="60" height="13.4" fill="#0c4076" />
          <rect y="26.7" width="60" height="13.3" fill={n === 'serbia' ? '#ffffff' : '#ed1c24'} />
        </svg>
      );
    }
    if (n === 'nigeria') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="20" height="40" fill="#008751" />
          <rect x="20" width="20" height="40" fill="#ffffff" />
          <rect x="40" width="20" height="40" fill="#008751" />
        </svg>
      );
    }
    if (n === 'senegal' || n === 'cameroon' || n === 'ghana') {
      const c1 = n === 'ghana' ? '#cf0921' : '#00853f';
      const c2 = n === 'cameroon' ? '#ce1126' : '#fdef42';
      const c3 = n === 'senegal' ? '#e31b23' : n === 'cameroon' ? '#fcd116' : '#006b3f';
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="20" height="40" fill={c1} />
          <rect x="20" width="20" height="40" fill={c2} />
          <rect x="40" width="20" height="40" fill={c3} />
          <circle cx="30" cy="20" r="3.8" fill={n === 'ghana' ? '#000000' : '#00853f'} />
        </svg>
      );
    }
    if (n === 'ivory coast') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="20" height="40" fill="#f77f00" />
          <rect x="20" width="20" height="40" fill="#ffffff" />
          <rect x="40" width="20" height="40" fill="#009e60" />
        </svg>
      );
    }
    if (n === 'paraguay' || n === 'chile' || n === 'czechia') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="20" fill="#ffffff" />
          <rect y="20" width="60" height="20" fill="#d52b1e" />
          <rect width="22" height="20" fill="#0039a6" />
        </svg>
      );
    }
    if (n === 'soviet union' || n === 'ussr') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="40" fill="#cc0000" />
          <polygon points="15,6 16.5,10.5 21,10.5 17.4,13.2 18.8,17.5 15,14.8 11.2,17.5 12.6,13.2 9,10.5 13.5,10.5" fill="#ffd700" />
          <circle cx="15" cy="24" r="4.5" fill="none" stroke="#ffd700" strokeWidth="1.8" />
        </svg>
      );
    }
    if (n === 'russia') {
      return (
        <svg viewBox="0 0 60 40" className="w-full h-full">
          <rect width="60" height="13.3" fill="#ffffff" />
          <rect y="13.3" width="60" height="13.4" fill="#0039a6" />
          <rect y="26.7" width="60" height="13.3" fill="#d52b1e" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 60 40" className="w-full h-full">
        <rect width="60" height="40" fill="#1e293b" />
        <circle cx="30" cy="20" r="10" fill="#38bdf8" />
      </svg>
    );
  };

  return (
    <div
      className={`overflow-hidden rounded-[3px] border border-white/35 shadow-sm shrink-0 ${dim} ${className}`}
      title={nationality}
    >
      {renderSvg()}
    </div>
  );
};

interface ClubStyle {
  primary: string;
  secondary: string;
  accent: string;
  abbr: string;
}

const CLUB_PALETTES: Record<string, ClubStyle> = {
  'bayern munich': { primary: '#dc052d', secondary: '#ffffff', accent: '#0066b2', abbr: 'FCB' },
  'real madrid': { primary: '#f8fafc', secondary: '#d4af37', accent: '#1e3a8a', abbr: 'RMA' },
  'fc barcelona': { primary: '#004d98', secondary: '#a50044', accent: '#edbb00', abbr: 'BAR' },
  'fc barcelona u-12': { primary: '#004d98', secondary: '#a50044', accent: '#edbb00', abbr: 'BAR12' },
  'fc barcelona u-14': { primary: '#004d98', secondary: '#a50044', accent: '#edbb00', abbr: 'BAR14' },
  'fc barcelona u-16': { primary: '#004d98', secondary: '#a50044', accent: '#edbb00', abbr: 'BAR16' },
  'fc barcelona u-18': { primary: '#004d98', secondary: '#a50044', accent: '#edbb00', abbr: 'BAR18' },
  'barça atlètic': { primary: '#004d98', secondary: '#a50044', accent: '#edbb00', abbr: 'BARB' },
  'real madrid u-12': { primary: '#f8fafc', secondary: '#d4af37', accent: '#1e3a8a', abbr: 'RMA12' },
  'real madrid u-14': { primary: '#f8fafc', secondary: '#d4af37', accent: '#1e3a8a', abbr: 'RMA14' },
  'real madrid u-16': { primary: '#f8fafc', secondary: '#d4af37', accent: '#1e3a8a', abbr: 'RMA16' },
  'real madrid u-18': { primary: '#f8fafc', secondary: '#d4af37', accent: '#1e3a8a', abbr: 'RMA18' },
  'real madrid castilla': { primary: '#f8fafc', secondary: '#d4af37', accent: '#1e3a8a', abbr: 'RMAC' },
  'manchester city': { primary: '#6cabdd', secondary: '#1c2c5b', accent: '#f5d27a', abbr: 'MCI' },
  'liverpool fc': { primary: '#c8102e', secondary: '#00b2a9', accent: '#f6eb61', abbr: 'LIV' },
  'arsenal fc': { primary: '#ef0107', secondary: '#ffffff', accent: '#9c824a', abbr: 'ARS' },
  'man united': { primary: '#da291c', secondary: '#fbe122', accent: '#111827', abbr: 'MUN' },
  'ac milan': { primary: '#fb090b', secondary: '#111111', accent: '#f5d27a', abbr: 'ACM' },
  'inter miami': { primary: '#f7b5cd', secondary: '#231f20', accent: '#ffffff', abbr: 'MIA' },
  'santos fc': { primary: '#ffffff', secondary: '#111111', accent: '#f5d27a', abbr: 'SFC' },
  'ssc napoli': { primary: '#12a0d7', secondary: '#003c82', accent: '#ffffff', abbr: 'NAP' },
  napoli: { primary: '#12a0d7', secondary: '#003c82', accent: '#ffffff', abbr: 'NAP' },
  'al-nassr': { primary: '#facc15', secondary: '#1d4ed8', accent: '#ffffff', abbr: 'NSR' },
  'al-hilal': { primary: '#1d4ed8', secondary: '#ffffff', accent: '#38bdf8', abbr: 'HIL' },
  'afc ajax': { primary: '#ffffff', secondary: '#d2122e', accent: '#111111', abbr: 'AJA' },
  'chelsea fc': { primary: '#034694', secondary: '#ffffff', accent: '#dba111', abbr: 'CHE' },
  tottenham: { primary: '#ffffff', secondary: '#132257', accent: '#94a3b8', abbr: 'TOT' },
  'newcastle utd': { primary: '#111111', secondary: '#ffffff', accent: '#38bdf8', abbr: 'NEW' },
  'aston villa': { primary: '#670e36', secondary: '#95bfe5', accent: '#ffffff', abbr: 'AVL' },
  'west ham': { primary: '#7a263a', secondary: '#1bb1e7', accent: '#ffffff', abbr: 'WHU' },
  'crystal palace': { primary: '#1b458f', secondary: '#c4122e', accent: '#ffffff', abbr: 'CRY' },
  brighton: { primary: '#0057b8', secondary: '#ffffff', accent: '#ffcd00', abbr: 'BHA' },
  'atlético madrid': { primary: '#cb3524', secondary: '#ffffff', accent: '#272e61', abbr: 'ATM' },
  'athletic club': { primary: '#ee2523', secondary: '#ffffff', accent: '#111111', abbr: 'ATH' },
  'real sociedad': { primary: '#0067b1', secondary: '#ffffff', accent: '#003a70', abbr: 'RSO' },
  'villarreal cf': { primary: '#f7e100', secondary: '#005187', accent: '#ffffff', abbr: 'VIL' },
  'sevilla fc': { primary: '#ffffff', secondary: '#d4002a', accent: '#d4af37', abbr: 'SEV' },
  'bayer leverkusen': { primary: '#e32221', secondary: '#111111', accent: '#ffffff', abbr: 'B04' },
  'rb leipzig': { primary: '#ffffff', secondary: '#dd0741', accent: '#001f4d', abbr: 'RBL' },
  'borussia dortmund': { primary: '#fde100', secondary: '#111111', accent: '#ffffff', abbr: 'BVB' },
  'inter milan': { primary: '#010e80', secondary: '#111111', accent: '#d4af37', abbr: 'INT' },
  juventus: { primary: '#ffffff', secondary: '#111111', accent: '#d4af37', abbr: 'JUV' },
  'as roma': { primary: '#8e1f2f', secondary: '#f0bc42', accent: '#ffffff', abbr: 'ROM' },
  atalanta: { primary: '#1e71b8', secondary: '#111111', accent: '#ffffff', abbr: 'ATA' },
  'paris sg': { primary: '#004170', secondary: '#da291c', accent: '#ffffff', abbr: 'PSG' },
  'paris saint-germain': { primary: '#004170', secondary: '#da291c', accent: '#ffffff', abbr: 'PSG' },
  'losc lille': { primary: '#e01e37', secondary: '#111c3a', accent: '#ffffff', abbr: 'LIL' },
  'sporting cp': { primary: '#00843d', secondary: '#ffffff', accent: '#f5b82e', abbr: 'SCP' },
  galatasaray: { primary: '#a90432', secondary: '#fdb912', accent: '#111111', abbr: 'GAL' },
  'sl benfica': { primary: '#e8112d', secondary: '#ffffff', accent: '#d4af37', abbr: 'BEN' },
  'fc porto': { primary: '#003893', secondary: '#ffffff', accent: '#d4af37', abbr: 'POR' },
  palmeiras: { primary: '#006437', secondary: '#ffffff', accent: '#d4af37', abbr: 'PAL' },
  'everton fc': { primary: '#003399', secondary: '#ffffff', accent: '#ffffff', abbr: 'EVE' },
  'valencia cf': { primary: '#ffffff', secondary: '#111111', accent: '#f97316', abbr: 'VAL' },
  'celtic fc': { primary: '#018749', secondary: '#ffffff', accent: '#111111', abbr: 'CEL' },
  'psv eindhoven': { primary: '#ed1c24', secondary: '#ffffff', accent: '#111111', abbr: 'PSV' },
  feyenoord: { primary: '#da291c', secondary: '#ffffff', accent: '#111111', abbr: 'FEY' },
  flamengo: { primary: '#c52613', secondary: '#111111', accent: '#ffffff', abbr: 'FLA' },
  'as monaco': { primary: '#e51b24', secondary: '#ffffff', accent: '#d4af37', abbr: 'ASM' },
  fenerbahçe: { primary: '#002d72', secondary: '#ffed00', accent: '#ffffff', abbr: 'FEN' },
  'al-ahli': { primary: '#006847', secondary: '#ffffff', accent: '#d4af37', abbr: 'AHL' },
  wolves: { primary: '#fdb913', secondary: '#111111', accent: '#ffffff', abbr: 'WOL' },
  brentford: { primary: '#e30613', secondary: '#ffffff', accent: '#111111', abbr: 'BRE' },
  bournemouth: { primary: '#da291c', secondary: '#111111', accent: '#ffffff', abbr: 'BOU' },
  'ipswich town': { primary: '#3a64a3', secondary: '#ffffff', accent: '#ffffff', abbr: 'IPS' },
  'fc midtjylland': { primary: '#111111', secondary: '#da291c', accent: '#ffffff', abbr: 'FCM' },
  'dynamo moscow': { primary: '#0057a3', secondary: '#ffffff', accent: '#ffffff', abbr: 'DYN' },
};

interface ClubCrestProps {
  clubName: string;
  tier?: CardTier;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'fill';
  className?: string;
}

const CREST_SIZES = {
  xs: 'w-4 h-4',
  sm: 'w-6 h-6',
  md: 'w-7 h-7',
  lg: 'w-24 h-24 sm:w-28 sm:h-28',
  fill: 'w-full h-full',
};

export const ClubCrest: React.FC<ClubCrestProps> = ({
  clubName,
  tier = 'gold',
  size = 'sm',
  className = '',
}) => {
  const palette = CLUB_PALETTES[clubName.toLowerCase()] || {
    primary: tier === 'icon' ? '#f5d27a' : tier === 'hero' ? '#ff4d8d' : '#c8ff29',
    secondary: '#0f172a',
    accent: '#ffffff',
    abbr: clubName.slice(0, 3).toUpperCase(),
  };

  return (
    <svg
      viewBox="0 0 48 52"
      className={`${CREST_SIZES[size]} drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] shrink-0 ${className}`}
      aria-label={clubName}
    >
      <defs>
        <clipPath id={`crest-clip-${palette.abbr}`}>
          <path d="M6,6 L24,2 L42,6 L42,27 C42,38 32,46 24,50 C16,46 6,38 6,27 Z" />
        </clipPath>
      </defs>
      {/* Shield base */}
      <path
        d="M6,6 L24,2 L42,6 L42,27 C42,38 32,46 24,50 C16,46 6,38 6,27 Z"
        fill={palette.primary}
        stroke={palette.accent}
        strokeWidth="2.5"
      />
      {/* Diagonal / split crest stripe */}
      <g clipPath={`url(#crest-clip-${palette.abbr})`}>
        <rect x="24" y="0" width="24" height="54" fill={palette.secondary} fillOpacity="0.88" />
        <rect x="4" y="19" width="40" height="12" fill="#090d16" fillOpacity="0.82" />
      </g>
      {/* Inner border */}
      <path
        d="M8.5,8.5 L24,5 L39.5,8.5 L39.5,26.5 C39.5,35.8 31,42.8 24,46.4 C17,42.8 8.5,35.8 8.5,26.5 Z"
        fill="none"
        stroke={palette.accent}
        strokeWidth="1.2"
        strokeOpacity="0.85"
      />
      <text
        x="24"
        y="28.5"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="10.5"
        fontWeight="900"
        fontFamily="Barlow Condensed, sans-serif"
        letterSpacing="0.5"
      >
        {palette.abbr}
      </text>
    </svg>
  );
};
