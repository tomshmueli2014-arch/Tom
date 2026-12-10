import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ChevronRight,
  Crown,
  Flame,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import update11v11Img from '../assets/images/update_11v11_stadium_1796830475805.jpg';
import updateLaLigaImg from '../assets/images/update_laliga_tour_1796830473827.jpg';
import updateBallonDorImg from '../assets/images/update_ballondor_stars_1796830475339.jpg';
import { useGamepadNavigation } from '../game/useGamepadNavigation';

export type UpdateShortcutAction = 'hub' | '11v11' | 'club' | 'laliga';

interface UpdateNoteEntry {
  id: string;
  version: string;
  badge: string;
  dateLabel: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  imageAlt: string;
  accentHex: string;
  highlights: string[];
  actionLabel: string;
  actionTarget: UpdateShortcutAction;
  icon: 'stadium' | 'laliga' | 'ballondor';
}

const UPDATE_ENTRIES: UpdateNoteEntry[] = [
  {
    id: 'v2_7_11v11',
    version: 'UPDATE 2.7',
    badge: 'NEW · SEASON EXPANSION',
    dateLabel: 'LIVE NOW',
    title: '11v11 FULL STADIUM & FC MOBILE TACTICS',
    subtitle:
      'Step onto a full FIFA-ratio 11v11 stadium pitch scaled for 22 players, upgraded FC Mobile sprint biomechanics, and all 15 tactical positions.',
    imageUrl: update11v11Img,
    imageAlt: 'Floodlit 11v11 European football stadium pitch before kickoff',
    accentHex: '#1DF59C',
    highlights: [
      'Full 11v11 Kick Off with proportional 112m × 72.5m arena & wide broadcast framing',
      'All 15 FC Mobile positions (GK, CB, LB, RB, LWB, RWB, CDM, CM, CAM, LM, RM, LW, RW, CF, ST) & 5 formations',
      'Authentic formation kickoffs & upgraded FC Mobile running stride animation',
    ],
    actionLabel: 'ENTER STADIUM HUB',
    actionTarget: 'hub',
    icon: 'stadium',
  },
  {
    id: 'v2_6_laliga',
    version: 'UPDATE 2.6',
    badge: 'ACTIVE LIVE EVENT',
    dateLabel: 'LA LIGA TOUR',
    title: 'LA LIGA TOURNAMENT & 114–124 OVR TIERS',
    subtitle:
      'Daily free claim targets, skill drills, Rank Up points, multi-version star cards, and calibrated FC Mobile draft odds.',
    imageUrl: updateLaLigaImg,
    imageAlt: 'Crimson and gold La Liga night derby stadium tunnel and illuminated pitch',
    accentHex: '#EF4444',
    highlights: [
      'Daily La Liga Tour hub with free targets, skill challenges & milestone Rank Up crates',
      'Tap any card in My Club to open the FC Mobile Rank Up & Training popup',
      'Calibrated 114–118 C-Tier, 119–121 B-Tier & 122–124 A-Tier draft odds',
    ],
    actionLabel: 'OPEN LA LIGA TOUR',
    actionTarget: 'laliga',
    icon: 'laliga',
  },
  {
    id: 'v2_5_ballondor',
    version: 'UPDATE 2.5',
    badge: 'CHAMPS ARCHIVE',
    dateLabel: 'WALKOUTS & 3D',
    title: 'BALLON D’OR WALKOUTS & 30+ FPS ENGINE',
    subtitle:
      '3D Ballon d’Or trophy walkout reveals, ultra-high 122–124 legends, and automatic device performance tuning during startup.',
    imageUrl: updateBallonDorImg,
    imageAlt: 'Gold and obsidian championship gala stage inside packed night stadium',
    accentHex: '#F5B82E',
    highlights: [
      '3D Ballon d’Or trophy pedestal, laser stage sweep & pyrotechnic pack walkouts',
      '124 Buffon, 123 Yashin, 122 E. Martínez & high-detail 3D star portraits',
      'Automatic device GPU tier calibration locks smooth 30+ FPS gameplay',
    ],
    actionLabel: 'MANAGE 11v11 CLUB XI',
    actionTarget: 'club',
    icon: 'ballondor',
  },
];

interface UpdateSplashScreenProps {
  onContinue: (target: UpdateShortcutAction) => void;
}

export const UpdateSplashScreen: React.FC<UpdateSplashScreenProps> = ({ onContinue }) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const current = UPDATE_ENTRIES[selectedIdx] || UPDATE_ENTRIES[0];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'ArrowRight') {
        e.preventDefault();
        setSelectedIdx((prev) => (prev + 1) % UPDATE_ENTRIES.length);
      } else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') {
        e.preventDefault();
        setSelectedIdx((prev) => (prev - 1 + UPDATE_ENTRIES.length) % UPDATE_ENTRIES.length);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onContinue('hub');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onContinue]);

  useGamepadNavigation({
    enabled: true,
    onBack: () => onContinue('hub'),
    onStart: () => onContinue(current.actionTarget),
    onTabPrev: () =>
      setSelectedIdx((prev) => (prev - 1 + UPDATE_ENTRIES.length) % UPDATE_ENTRIES.length),
    onTabNext: () => setSelectedIdx((prev) => (prev + 1) % UPDATE_ENTRIES.length),
  });

  const renderIcon = (icon: UpdateNoteEntry['icon'], color: string) => {
    if (icon === 'stadium') return <Users className="w-4 h-4" style={{ color }} />;
    if (icon === 'laliga') return <Flame className="w-4 h-4" style={{ color }} />;
    return <Crown className="w-4 h-4" style={{ color }} />;
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-50 bg-[#040911] text-white flex flex-col justify-between overflow-hidden select-none p-3 sm:p-5 lg:p-6"
    >
      {/* Dynamic Ambient Backdrop */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-22 scale-105 transition-all duration-500"
        style={{ backgroundImage: `url(${current.imageUrl})` }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-br from-[#040911]/95 via-[#07131E]/88 to-[#040911]/98"
        aria-hidden="true"
      />

      {/* Top Header Bar */}
      <header className="relative z-10 max-w-7xl w-full mx-auto flex items-center justify-between gap-3 shrink-0 pb-2 sm:pb-3 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#1DF59C] text-[#03140D] flex items-center justify-center font-display text-lg font-black italic">
            SL
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg sm:text-xl font-black uppercase tracking-wider text-white">
                WHAT&apos;S NEW IN SL 27
              </span>
              <span className="px-2 py-0.5 rounded bg-[#1DF59C]/15 border border-[#1DF59C]/45 font-mono-tabular text-[10px] font-black uppercase tracking-widest text-[#1DF59C]">
                PATCH HUB
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-400">
              Review latest game updates or jump straight into Kick Off
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onContinue('hub')}
          className="min-h-[42px] px-4 sm:px-6 py-2 rounded-xl bg-[#1DF59C] hover:bg-[#17D98A] text-[#03140D] font-display text-sm sm:text-base font-black uppercase tracking-wider flex items-center gap-2 shadow-[0_8px_24px_rgba(29,245,156,0.3)] cursor-pointer transition-transform active:scale-95"
        >
          <span>CONTINUE TO MENU</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </header>

      {/* Main Content Split: Featured Update Stage + Update Selector Cards */}
      <div className="relative z-10 max-w-7xl w-full mx-auto flex-1 min-h-0 py-3 sm:py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch overflow-y-auto lg:overflow-hidden">
        {/* Left: Hero Update Showcase */}
        <motion.section
          key={current.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="lg:col-span-8 rounded-2xl overflow-hidden border border-white/15 bg-[#08131F] shadow-[0_24px_70px_rgba(0,0,0,0.7)] flex flex-col min-h-0"
        >
          {/* 16:9 Art Stage */}
          <div className="relative flex-1 min-h-[190px] sm:min-h-[250px] bg-[#040911] overflow-hidden">
            <img
              src={current.imageUrl}
              alt={current.imageAlt}
              className="w-full h-full object-cover object-center"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(4,9,17,0.22) 0%, rgba(4,9,17,0.38) 45%, rgba(8,19,31,0.98) 100%)',
              }}
            />

            {/* Top Left Tags */}
            <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex items-center gap-2">
              <span
                className="px-2.5 py-1 rounded-md font-mono-tabular text-[11px] font-black uppercase tracking-wider text-[#040911] shadow-lg"
                style={{ backgroundColor: current.accentHex }}
              >
                {current.version}
              </span>
              <span className="px-2.5 py-1 rounded-md bg-black/75 border border-white/15 font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-white">
                {current.badge}
              </span>
            </div>

            {/* Bottom Headline Overlay */}
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
              <h1 className="font-display text-2xl sm:text-4xl lg:text-[40px] font-black uppercase tracking-tight text-white leading-[0.95] drop-shadow-[0_6px_18px_rgba(0,0,0,0.9)]">
                {current.title}
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
                {current.subtitle}
              </p>
            </div>
          </div>

          {/* Highlights Footer inside Featured Card */}
          <div className="p-4 sm:p-5 bg-[#08131F] border-t border-white/10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 shrink-0">
            <ul className="space-y-1.5 flex-1">
              {current.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs sm:text-sm text-slate-200">
                  <Sparkles
                    className="w-3.5 h-3.5 mt-0.5 shrink-0"
                    style={{ color: current.accentHex }}
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="flex items-center gap-2.5 shrink-0">
              {current.actionTarget !== 'hub' && (
                <button
                  type="button"
                  onClick={() => onContinue(current.actionTarget)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-white/20 bg-white/8 hover:bg-white/15 text-white font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{current.actionLabel}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onContinue('11v11')}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#1DF59C] to-[#0FC97E] hover:brightness-110 text-[#03140D] font-display text-sm sm:text-base font-black uppercase tracking-wider flex items-center gap-1.5 shadow-[0_8px_22px_rgba(29,245,156,0.28)] cursor-pointer"
              >
                <Zap className="w-4 h-4 fill-current" />
                <span>PLAY 11v11</span>
              </button>
            </div>
          </div>
        </motion.section>

        {/* Right: All Updates Timeline Selector */}
        <aside className="lg:col-span-4 flex flex-col gap-2.5 min-h-0">
          <div className="flex items-center justify-between px-1 shrink-0">
            <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-widest text-slate-400">
              SELECT UPDATE NOTES ({UPDATE_ENTRIES.length})
            </span>
            <span className="font-mono-tabular text-[10px] text-slate-500 uppercase">
              ↑ / ↓ SWITCH
            </span>
          </div>

          <div className="flex-1 flex flex-col gap-2.5 overflow-y-auto pr-0.5">
            {UPDATE_ENTRIES.map((entry, idx) => {
              const active = idx === selectedIdx;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`group text-left rounded-xl overflow-hidden border transition-all cursor-pointer flex flex-col shrink-0 ${
                    active
                      ? 'bg-[#0C1D2E] border-white/50 shadow-[0_10px_28px_rgba(0,0,0,0.55)]'
                      : 'bg-[#07111C]/90 border-white/10 hover:border-white/25 hover:bg-[#0A1725]'
                  }`}
                >
                  <div className="relative h-24 sm:h-28 w-full overflow-hidden bg-[#040911]">
                    <img
                      src={entry.imageUrl}
                      alt={entry.imageAlt}
                      className={`w-full h-full object-cover transition-transform duration-300 ${
                        active ? 'scale-105' : 'group-hover:scale-105 opacity-75'
                      }`}
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(4,9,17,0.15) 0%, rgba(7,17,28,0.92) 100%)',
                      }}
                    />
                    <div className="absolute top-2 left-2.5 flex items-center gap-1.5">
                      <span
                        className="px-2 py-0.5 rounded font-mono-tabular text-[10px] font-black uppercase tracking-wider text-[#040911]"
                        style={{ backgroundColor: entry.accentHex }}
                      >
                        {entry.version}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-black/70 font-mono-tabular text-[9px] font-bold uppercase text-slate-200">
                        {entry.dateLabel}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {renderIcon(entry.icon, entry.accentHex)}
                        <span className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wide text-white truncate">
                          {entry.title}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400 line-clamp-1">
                        {entry.subtitle}
                      </p>
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        active ? 'text-[#1DF59C] translate-x-0.5' : 'text-slate-500'
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick Bottom Summary Strip */}
          <div className="rounded-xl bg-[#07121E] border border-white/10 p-3 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Shield className="w-4 h-4 text-[#1DF59C] shrink-0" />
              <div className="text-[11px] text-slate-300 truncate">
                All 15 positions &amp; adaptive 30+ FPS active
              </div>
            </div>
            <Trophy className="w-4 h-4 text-[#F5B82E] shrink-0" />
          </div>
        </aside>
      </div>
    </motion.div>
  );
};
