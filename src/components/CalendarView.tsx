import React, { useEffect, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Flame,
  Gem,
  Home,
  Info,
  Package,
  ShoppingCart,
  Sparkles,
  Target,
  UserCheck,
} from 'lucide-react';
import {
  DAILY_LOGIN_REWARDS,
  getCaliforniaDateInfo,
  isCalendarTodayClaimed,
} from '../game/clubStore';
import { getLiveEventConfig } from '../game/laLigaEvent';
import { ClubState } from '../game/types';

interface CalendarViewProps {
  club: ClubState;
  onClaimLoginReward: (day: number) => number | null;
  onOpenLaLigaEvent: () => void;
  onOpenLaLigaDraft: () => void;
  onBack: () => void;
}

const MONTH_NAMES = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
];

export const CalendarView: React.FC<CalendarViewProps> = ({
  club,
  onClaimLoginReward,
  onOpenLaLigaEvent,
  onOpenLaLigaDraft,
  onBack,
}) => {
  const [cal, setCal] = useState(() => getCaliforniaDateInfo());
  const [monthOffset, setMonthOffset] = useState(0);
  const [justClaimedAmount, setJustClaimedAmount] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = getCaliforniaDateInfo();
      setCal((prev) => {
        if (prev.dateKey !== next.dateKey) {
          setJustClaimedAmount(null);
        }
        return next;
      });
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const liveEvent = getLiveEventConfig(cal.dateKey);
  const todayReward = DAILY_LOGIN_REWARDS[cal.day - 1] ?? 10000;
  const todayClaimed = isCalendarTodayClaimed(club, cal);

  const viewDate = new Date(cal.year, cal.monthIndex + monthOffset, 1);
  const viewYear = viewDate.getFullYear();
  const viewMonthIdx = viewDate.getMonth();
  const viewDaysInMonth = new Date(viewYear, viewMonthIdx + 1, 0).getDate();
  const viewFirstWeekday = viewDate.getDay();
  const monthPrefix = `${viewYear}-${String(viewMonthIdx + 1).padStart(2, '0')}`;
  const isCurrentMonth = monthOffset === 0;

  const totalClaimed = Math.max(
    club.claimedLoginDateKeys?.length ?? 0,
    club.claimedLoginDays?.length ?? 0,
  );
  const streakCount = Math.max(totalClaimed, todayClaimed ? 1 : 0);
  const streakProgressPct = Math.min(100, Math.round(((streakCount % 4) / 3) * 100) || (streakCount > 0 ? 100 : 12));

  const handleClaimToday = () => {
    const earned = onClaimLoginReward(cal.day);
    if (earned) {
      setJustClaimedAmount(earned);
    }
  };

  const renderTileVisual = (day: number) => {
    const reward = DAILY_LOGIN_REWARDS[day - 1] ?? 5000;
    const isTodayTile = isCurrentMonth && day === cal.day;

    return (
      <div className="flex flex-col items-center justify-center my-auto">
        <img
          src="/icons/fc/gems.png"
          alt="Gems"
          referrerPolicy="no-referrer"
          className={`object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)] ${
            isTodayTile ? 'w-7 h-7 sm:w-8 sm:h-8 scale-105' : 'w-6 h-6 sm:w-7 sm:h-7'
          }`}
        />
        <span
          className={`font-mono-tabular text-[9px] sm:text-[10px] font-extrabold mt-0.5 leading-none tabular-nums ${
            isTodayTile ? 'text-[#25F497]' : 'text-white'
          }`}
        >
          x{reward.toLocaleString()}
        </span>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden select-none text-white bg-[#0B2313]">
      {/* Authentic Dark Pitch Turf Backdrop + Diagonal Chalk Line */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse at 32% 45%, rgba(45,115,52,0.72) 0%, rgba(18,52,25,0.92) 55%, rgba(6,16,10,0.98) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 opacity-30"
        style={{
          backgroundImage:
            'repeating-linear-gradient(125deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 34px, transparent 34px, transparent 68px)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-10 -left-10 w-[52%] h-[180%] border-r-[8px] border-white/25 rotate-[34deg] origin-top"
      />

      {/* TOP BAR */}
      <header className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-6 pt-3 pb-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Home"
            className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 border border-white/20 flex items-center justify-center text-white cursor-pointer transition shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wider text-white leading-none truncate">
            DAILY LOGIN REWARDS
          </h1>
          {justClaimedAmount && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1DF59C] text-[#03130D] font-mono-tabular text-[11px] font-black uppercase">
              <Sparkles className="w-3 h-3" />+{justClaimedAmount.toLocaleString()} GEMS
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenLaLigaDraft}
            aria-label="Open Specials"
            className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/60 border border-white/15 flex items-center justify-center text-white cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onBack}
            aria-label="Home"
            className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/60 border border-white/15 flex items-center justify-center text-white cursor-pointer"
          >
            <Home className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Info Line */}
      <div className="relative z-20 px-16 sm:px-24 -mt-1 pb-1.5 flex items-center gap-2 text-xs text-white/90 shrink-0">
        <Info className="w-4 h-4 text-white fill-white/15 shrink-0" />
        <span className="truncate">Log in every day to claim free daily Gems!</span>
        <span className="hidden md:inline font-mono-tabular text-[10px] uppercase tracking-wider text-emerald-200/80">
          · {MONTH_NAMES[viewMonthIdx]} {viewYear}
        </span>
      </div>

      {/* MAIN STAGE: Left Vertical Rail + Center 7-Col Calendar + Right Promo Card */}
      <main className="relative z-10 flex-1 min-h-0 flex items-center gap-3 sm:gap-5 px-2.5 sm:px-5 pb-2 overflow-hidden">
        {/* LEFT ICON RAIL */}
        <aside className="hidden sm:flex flex-col gap-2.5 shrink-0 self-start pt-2">
          <button
            type="button"
            onClick={onOpenLaLigaEvent}
            className="w-[4.5rem] h-[4.5rem] rounded-xl bg-[#0F2433]/85 hover:bg-[#163348] border border-white/15 flex flex-col items-center justify-center gap-1 text-slate-200 cursor-pointer transition shadow-lg"
          >
            <Sparkles className="w-5 h-5 text-sky-300" />
            <span className="font-mono-tabular text-[9px] font-bold uppercase tracking-wider text-center leading-tight">
              {liveEvent.name}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenLaLigaEvent}
            className="relative w-[4.5rem] h-[4.5rem] rounded-xl bg-[#0F2433]/85 hover:bg-[#163348] border border-white/15 flex flex-col items-center justify-center gap-1 text-slate-200 cursor-pointer transition shadow-lg"
          >
            <span className="absolute -top-1.5 -right-1 px-1.5 py-0.5 rounded bg-gradient-to-r from-amber-500 to-orange-600 text-white font-mono-tabular text-[8px] font-black uppercase">
              NEW
            </span>
            <svg viewBox="0 0 36 36" className="w-7 h-7 drop-shadow">
              <defs>
                <linearGradient id="calCone" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#F8FAFC" />
                  <stop offset="100%" stopColor="#94A3B8" />
                </linearGradient>
              </defs>
              <polygon points="18,4 28,28 8,28" fill="url(#calCone)" />
              <rect x="6" y="27" width="24" height="4" rx="1.5" fill="#CBD5E1" />
            </svg>
            <span className="font-mono-tabular text-[9px] font-extrabold uppercase tracking-wider">
              TASKS
            </span>
          </button>

          <div className="w-[4.5rem] h-[4.5rem] rounded-xl bg-[#25F497] border-2 border-white/70 flex flex-col items-center justify-center gap-1 text-[#042415] shadow-[0_0_24px_rgba(37,244,151,0.45)]">
            <CalendarIcon className="w-5 h-5" />
            <span className="font-mono-tabular text-[9px] font-black uppercase tracking-wider">
              LOGIN
            </span>
          </div>
        </aside>

        {/* CENTER: 7-Column Staggered Dark Daily Calendar Grid + NEXT MONTH pill */}
        <section className="flex-1 min-w-0 h-full flex flex-col items-center justify-center gap-2.5 overflow-y-auto no-scrollbar">
          <div className="w-full max-w-[46rem] grid grid-cols-7 gap-1 sm:gap-1.5">
            {Array.from({ length: viewFirstWeekday }, (_, idx) => (
              <div key={`pad-${idx}`} />
            ))}

            {Array.from({ length: viewDaysInMonth }, (_, idx) => {
              const day = idx + 1;
              const isToday = isCurrentMonth && day === cal.day;
              const dayKey = `${monthPrefix}-${String(day).padStart(2, '0')}`;
              const isClaimed = Boolean(club.claimedLoginDateKeys?.includes(dayKey));

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    if (isToday && !isClaimed) {
                      handleClaimToday();
                    }
                  }}
                  className={`relative aspect-[1/0.86] min-h-[3.2rem] sm:min-h-[3.85rem] rounded-md p-1 flex flex-col justify-between text-left transition-all border ${
                    isToday && !isClaimed
                      ? 'bg-[#09181F]/92 border-[#25F497] ring-2 ring-[#25F497]/70 cursor-pointer shadow-[0_0_16px_rgba(37,244,151,0.45)] hover:scale-[1.04]'
                      : isToday && isClaimed
                      ? 'bg-[#081A16]/90 border-[#25F497]/75 cursor-default'
                      : 'bg-[#081116]/82 border-white/12 cursor-default'
                  }`}
                >
                  <div className="flex items-start justify-between w-full leading-none">
                    <span className="font-mono-tabular text-[9px] sm:text-[10px] font-bold text-white/85 tabular-nums">
                      {String(day).padStart(2, '0')}
                    </span>
                    {isClaimed && (
                      <span className="w-3.5 h-3.5 rounded-full bg-[#25F497] text-[#032415] flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                      </span>
                    )}
                  </div>

                  {renderTileVisual(day)}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMonthOffset((m) => (m === 0 ? 1 : 0))}
            className="min-h-[36px] px-7 py-1.5 rounded-full bg-[#3A4D65]/80 hover:bg-[#49617E] border border-white/35 text-white font-display text-sm sm:text-base font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition shadow-lg"
          >
            <span>{monthOffset === 0 ? 'NEXT MONTH' : 'CURRENT MONTH'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </section>

        {/* RIGHT: SPECIALS, AND MORE! Card */}
        <aside className="hidden lg:flex w-[14.5rem] shrink-0 flex-col gap-3 items-center">
          <div className="w-full rounded-xl overflow-hidden border border-[#25F497]/75 bg-gradient-to-b from-[#071A1C]/92 via-[#0A1F18]/92 to-[#051210]/95 shadow-[0_18px_40px_rgba(0,0,0,0.6)] p-3.5 flex flex-col items-center gap-3 relative">
            <div className="self-end w-7 h-7 rounded-md bg-gradient-to-br from-amber-300 to-yellow-500 text-[#1C1202] flex items-center justify-center shadow">
              <ShoppingCart className="w-4 h-4" />
            </div>

            <div className="relative w-full h-36 flex flex-col items-center justify-center gap-2">
              <img
                src="/icons/fc/gems.png"
                alt="Daily Gems"
                referrerPolicy="no-referrer"
                className="w-24 h-24 object-contain drop-shadow-[0_12px_24px_rgba(244,63,94,0.55)]"
              />
              <span className="px-3 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/50 font-mono-tabular text-xs font-black text-rose-200 tabular-nums">
                +{todayReward.toLocaleString()} GEMS
              </span>
            </div>

            <div className="font-display text-sm font-black uppercase tracking-wider text-white text-center">
              DAILY GEMS
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenLaLigaDraft}
            className="w-full min-h-[42px] rounded-full bg-gradient-to-r from-[#25F497] to-[#2DD4BF] hover:brightness-105 text-[#031F16] font-display text-sm font-black uppercase tracking-wider cursor-pointer shadow-lg transition"
          >
            EXPLORE NOW
          </button>
        </aside>
      </main>

      {/* BOTTOM STREAK BAR */}
      <footer className="relative z-20 px-4 sm:px-8 py-2.5 bg-gradient-to-r from-[#0B1218]/95 via-[#121D24]/92 to-[#0B1218]/95 border-t border-white/15 shrink-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4">
        {/* Streak Shield Badge */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex flex-col items-center">
            <span className="font-display text-xs font-black uppercase tracking-wider text-white leading-none mb-1">
              STREAK
            </span>
            <div
              className="w-11 h-12 bg-gradient-to-b from-[#6D28D9] via-[#4C1D95] to-[#2E1065] border-2 border-[#FACC15] flex flex-col items-center justify-center shadow-lg"
              style={{ clipPath: 'polygon(0% 0%, 100% 0%, 100% 72%, 50% 100%, 0% 72%)' }}
            >
              <span className="font-display text-xl font-black text-white leading-none tabular-nums">
                {streakCount}
              </span>
              <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400 -mt-0.5" />
            </div>
          </div>
        </div>

        {/* Golden Streak Progress Track */}
        <div className="flex-1 min-w-[200px] max-w-2xl flex flex-col gap-1.5">
          <div className="text-[11px] font-semibold text-slate-200 flex items-center justify-between gap-2">
            <span>Keep the streak going to earn more rewards!</span>
            <span className="font-mono-tabular text-[10px] text-[#25F497] font-bold">
              {cal.monthShort} {cal.day}: +{todayReward.toLocaleString()} GEMS
            </span>
          </div>
          <div className="relative h-2 rounded-full bg-white/15 flex items-center">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FACC15] via-[#FDE047] to-[#F59E0B] transition-all duration-300"
              style={{ width: `${streakProgressPct}%` }}
            />
            {[33, 66, 98].map((pos, idx) => {
              const reached = streakProgressPct >= pos - 2;
              return (
                <div
                  key={pos}
                  style={{ left: `${pos}%` }}
                  className="absolute -translate-x-1/2 flex flex-col items-center"
                >
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center border-2 ${
                      idx === 0 && reached
                        ? 'bg-orange-500 border-yellow-200 text-white shadow-[0_0_10px_rgba(251,146,60,0.8)]'
                        : reached
                        ? 'bg-[#FACC15] border-white text-[#1C1202]'
                        : 'bg-[#0F172A] border-white/30 text-white/50'
                    }`}
                  >
                    {idx === 0 ? (
                      <Flame className="w-3 h-3 fill-current" />
                    ) : idx === 2 ? (
                      <img src="/icons/fc/gems.png" alt="" referrerPolicy="no-referrer" className="w-4 h-4 object-contain" />
                    ) : null}
                  </div>
                  <span className="font-mono-tabular text-[9px] font-bold text-slate-300 mt-1">
                    {idx + 1}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Instant Claim Today Action */}
        <div className="shrink-0">
          {todayClaimed ? (
            <div className="px-4 py-2 rounded-full bg-[#09281D] border border-[#25F497]/60 text-[#25F497] font-display text-sm font-black uppercase tracking-wider flex items-center gap-1.5">
              <Check className="w-4 h-4 stroke-[3]" />
              Claimed Today
            </div>
          ) : (
            <button
              type="button"
              onClick={handleClaimToday}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#25F497] to-[#2DD4BF] hover:brightness-105 text-[#031F16] font-display text-sm sm:text-base font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-[0_0_20px_rgba(37,244,151,0.45)]"
            >
              <img src="/icons/fc/gems.png" alt="" referrerPolicy="no-referrer" className="w-5 h-5 object-contain" />
              Claim +{todayReward.toLocaleString()}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};
