import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Gem,
  Lock,
  Play,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  DAILY_LOGIN_REWARDS,
  getCaliforniaDateInfo,
  isCalendarTodayClaimed,
} from '../game/clubStore';
import { getLiveEventConfig, LEGENDS_SWITCH_DATE_KEY } from '../game/laLigaEvent';
import { PLAYERS } from '../game/legends';
import { ClubState } from '../game/types';

interface CalendarViewProps {
  club: ClubState;
  onClaimLoginReward: (day: number) => number | null;
  onOpenLaLigaEvent: () => void;
  onOpenLaLigaDraft: () => void;
  onBack: () => void;
}

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

export const CalendarView: React.FC<CalendarViewProps> = ({
  club,
  onClaimLoginReward,
  onOpenLaLigaEvent,
  onOpenLaLigaDraft,
  onBack,
}) => {
  const [cal, setCal] = useState(() => getCaliforniaDateInfo());
  const [selectedDay, setSelectedDay] = useState<number>(() => getCaliforniaDateInfo().day);
  const [justClaimedAmount, setJustClaimedAmount] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = getCaliforniaDateInfo();
      setCal((prev) => {
        if (prev.dateKey !== next.dateKey) {
          setSelectedDay(next.day);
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
  const selectedReward = DAILY_LOGIN_REWARDS[selectedDay - 1] ?? 3000;
  const monthPrefix = `${cal.year}-${String(cal.monthIndex + 1).padStart(2, '0')}`;
  const selectedDateKey = `${monthPrefix}-${String(selectedDay).padStart(2, '0')}`;
  const selectedClaimed = Boolean(club.claimedLoginDateKeys?.includes(selectedDateKey));

  const handleClaimToday = () => {
    const earned = onClaimLoginReward(cal.day);
    if (earned) {
      setJustClaimedAmount(earned);
    }
  };

  return (
    <div className="pointer-events-auto flex-1 min-h-0 flex flex-col gap-3 px-4 sm:px-6 lg:px-8 py-3 overflow-y-auto bg-[#F4F7FB]">
      {/* Top Action Strip: Bright Sapphire + Sky Gradient Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#174BA0] via-[#1565B8] to-[#0E8388] border border-white/25 px-4 py-3 shadow-lg">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 border border-white/30 text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Home
          </button>
          <div>
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-[#FDE047]" />
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-none">
                {cal.monthName.toUpperCase()} {cal.year} CALENDAR
              </h2>
            </div>
            <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-sky-100 mt-0.5 flex flex-wrap items-center gap-1.5">
              <Clock className="w-3 h-3 text-[#FDE047]" />
              <span>
                California Clock: {cal.monthShort} {cal.day}, {cal.year} · {cal.timeLabel} ({cal.zoneAbbr})
              </span>
              <span aria-hidden="true">·</span>
              <span>Daily Login 2,000–10,000 Gems</span>
            </p>
          </div>
        </div>

        {/* Daily Login Reward Claim Button */}
        <div className="flex items-center gap-2.5">
          {justClaimedAmount && (
            <div className="px-3 py-1.5 rounded-lg bg-[#10B981] text-white font-mono-tabular text-xs font-extrabold uppercase shadow-sm whitespace-nowrap">
              +{justClaimedAmount.toLocaleString()} Gems Claimed
            </div>
          )}
          <button
            type="button"
            disabled={todayClaimed}
            onClick={handleClaimToday}
            className={`min-h-[42px] px-4 py-2 rounded-xl font-display text-base font-extrabold uppercase tracking-wide flex items-center gap-2 transition-all whitespace-nowrap shrink-0 ${
              todayClaimed
                ? 'bg-[#0E9F6E] border border-[#6EE7B7] text-white cursor-default shadow-sm'
                : 'bg-gradient-to-r from-[#FDE047] via-[#FBBF24] to-[#FB923C] text-[#1C1202] hover:brightness-105 cursor-pointer shadow-[0_0_22px_rgba(253,224,71,0.45)]'
            }`}
          >
            {todayClaimed ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                {cal.monthShort} {cal.day} Claimed ({todayReward.toLocaleString()} Gems)
              </>
            ) : (
              <>
                <Gem className="w-4 h-4" />
                Claim {cal.monthShort} {cal.day}: +{todayReward.toLocaleString()} Gems
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Content: 7-Column Vibrant Calendar (Left 7 cols) + Today's Ballon d'Or Event Panel (Right 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0">
        {/* FULL MONTH CALENDAR */}
        <section className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#174691] via-[#155C9E] to-[#117386] border border-white/25 p-4 flex flex-col shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/20 pb-2.5 mb-3">
            <span className="font-display text-lg font-extrabold uppercase tracking-wider text-white">
              Monthly Login &amp; Event Schedule
            </span>
            <div className="flex items-center gap-3 text-[11px] font-mono-tabular uppercase text-sky-100">
              <span>
                {cal.monthShort} {cal.day} Event Active
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#FDE047] font-bold">{cal.daysInMonth} Days</span>
            </div>
          </div>

          {/* Weekday Header */}
          <div className="grid grid-cols-7 gap-1.5 mb-1.5">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-center font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-sky-100/90 py-1 bg-white/10 rounded-md"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Dynamic California Month Grid aligned to firstWeekday */}
          <div className="grid grid-cols-7 gap-1.5 flex-1">
            {Array.from({ length: cal.firstWeekday }, (_, blankIdx) => (
              <div key={`blank-${blankIdx}`} className="rounded-xl bg-white/5 min-h-[68px] sm:min-h-[78px]" />
            ))}
            {Array.from({ length: cal.daysInMonth }, (_, idx) => {
              const day = idx + 1;
              const reward = DAILY_LOGIN_REWARDS[idx] ?? 5000;
              const isToday = day === cal.day;
              const isEventDay = day === cal.day;
              const isPast = day < cal.day;
              const isFuture = day > cal.day;
              const dayKey = `${monthPrefix}-${String(day).padStart(2, '0')}`;
              const isClaimed = Boolean(club.claimedLoginDateKeys?.includes(dayKey));
              const isSelected = selectedDay === day;

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    setSelectedDay(day);
                    if (isToday && !isClaimed) {
                      handleClaimToday();
                    }
                  }}
                  className={`relative rounded-xl p-1.5 sm:p-2 flex flex-col justify-between text-left transition-all border min-h-[68px] sm:min-h-[78px] cursor-pointer ${
                    isEventDay
                      ? 'bg-gradient-to-br from-[#FDE047] via-[#F59E0B] to-[#EA580C] border-white text-[#1B1002] shadow-[0_0_24px_rgba(253,224,71,0.5)]'
                      : isSelected
                      ? 'bg-gradient-to-br from-[#38BDF8] to-[#0284C7] border-white text-white shadow-md'
                      : isPast
                      ? 'bg-gradient-to-br from-[#2356A8] to-[#1D4ED8] border-[#93C5FD]/40 text-white hover:brightness-110'
                      : 'bg-gradient-to-br from-[#0F8B8D] to-[#059669] border-[#6EE7B7]/50 text-white hover:brightness-110'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`font-display text-sm sm:text-base font-extrabold leading-none tabular-nums ${
                        isEventDay ? 'text-[#1B1002]' : 'text-white'
                      }`}
                    >
                      {day}
                    </span>
                    {isToday ? (
                      <span className="px-1.5 py-0.5 rounded bg-[#1B1002] text-[#FDE047] font-mono-tabular text-[8px] font-extrabold leading-none uppercase">
                        TODAY
                      </span>
                    ) : isClaimed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#A7F3D0] shrink-0" />
                    ) : isFuture ? (
                      <Lock className="w-3 h-3 text-emerald-100/80 shrink-0" />
                    ) : null}
                  </div>

                  {/* Live Event Badge (LA LIGA today, LEGENDS starting Dec 16) */}
                  {isEventDay ? (
                    <div
                      className={`my-0.5 px-1 py-0.5 rounded font-mono-tabular text-[8px] font-extrabold uppercase tracking-tight leading-tight truncate ${
                        liveEvent.isLegends
                          ? 'bg-[#F5D27A] text-[#1C1202]'
                          : 'bg-[#FF4B44] text-white'
                      }`}
                    >
                      {liveEvent.name}
                    </div>
                  ) : dayKey === LEGENDS_SWITCH_DATE_KEY ? (
                    <div className="my-0.5 px-1 py-0.5 rounded bg-[#F5D27A]/90 text-[#1C1202] font-mono-tabular text-[8px] font-extrabold uppercase tracking-tight leading-tight truncate">
                      LEGENDS!
                    </div>
                  ) : null}

                  {/* Daily Login Reward Gems (2,000 - 10,000) */}
                  <div className="flex items-center gap-1 mt-auto">
                    <Gem
                      className={`w-3 h-3 shrink-0 ${
                        isEventDay ? 'text-[#B91C1C]' : 'text-[#FDE047]'
                      }`}
                    />
                    <span
                      className={`font-mono-tabular text-[10px] font-extrabold truncate tabular-nums ${
                        isEventDay ? 'text-[#1B1002]' : 'text-white'
                      }`}
                    >
                      {(reward / 1000).toFixed(reward % 1000 === 0 ? 0 : 1)}K
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Day Inspector Bar */}
          <div className="mt-3 px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-extrabold uppercase text-white">
                {cal.monthShort} {selectedDay}, {cal.year}
              </span>
              <span className="text-sky-100" aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[#FDE047] font-extrabold tabular-nums">
                Daily Login Reward: {selectedReward.toLocaleString()} Gems
              </span>
            </div>
            <div className="font-mono-tabular text-[11px] uppercase">
              {selectedDay === cal.day ? (
                selectedClaimed ? (
                  <span className="text-[#A7F3D0] font-extrabold">Claimed Today · LA LIGA Live Active</span>
                ) : (
                  <button
                    type="button"
                    onClick={handleClaimToday}
                    className="px-3 py-1 rounded-lg bg-[#FDE047] text-[#1B1002] font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    Claim Now
                  </button>
                )
              ) : selectedDay < cal.day ? (
                <span className="text-sky-100">Past Day ({cal.zoneAbbr})</span>
              ) : (
                <span className="text-emerald-100">
                  Unlocks {cal.monthShort} {selectedDay} ({cal.zoneAbbr})
                </span>
              )}
            </div>
          </div>
        </section>

        {/* RIGHT: LIVE EVENT (LA LIGA Today -> LEGENDS Tomorrow) */}
        <section
          className={`lg:col-span-5 rounded-2xl border p-5 flex flex-col justify-between gap-4 relative overflow-hidden shadow-xl ${
            liveEvent.isLegends
              ? 'bg-gradient-to-br from-[#291B07] via-[#1B1308] to-[#0E1729] border-[#F5D27A]/75'
              : 'bg-gradient-to-br from-[#2B0C15] via-[#1C0E18] to-[#0E1729] border-[#FF4B44]/75'
          }`}
        >
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -right-14 -top-14 w-56 h-56 rounded-full blur-3xl ${
              liveEvent.isLegends ? 'bg-[#F5D27A]/25' : 'bg-[#FF4B44]/30'
            }`}
          />

          <div className="relative">
            <div
              className={`flex items-center gap-2 text-[11px] font-mono-tabular font-extrabold uppercase tracking-wider ${
                liveEvent.isLegends ? 'text-[#FFE28A]' : 'text-[#FF7A75]'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>
                {liveEvent.isLegends
                  ? 'NEW LIVE EVENT · PES 3D Icons Active'
                  : 'Switches to LEGENDS Tomorrow (Dec 16)'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-white">California Live</span>
            </div>

            <h3 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-white mt-2 leading-[0.95]">
              {liveEvent.name}{' '}
              <span className={liveEvent.isLegends ? 'text-[#F5D27A]' : 'text-[#FF4B44]'}>
                LIVE EVENT
              </span>
            </h3>
            <p className="text-xs sm:text-sm text-slate-200 mt-2 leading-relaxed">
              {liveEvent.isLegends ? (
                <>
                  The <strong className="text-[#FFE28A]">LEGENDS PES 3D Icons Tour</strong> is live! Earn{' '}
                  <strong className="text-[#6EE7B7]">Rank Up Points, Gems &amp; Shards</strong> and pack upgraded 122–124 Icon Legends.
                </>
              ) : (
                <>
                  Play today&apos;s <strong className="text-[#6EE7B7]">LA LIGA Daily Challenges</strong> before the event transforms into{' '}
                  <strong className="text-[#FDE047]">LEGENDS (PES 3D Icons)</strong> tomorrow!
                </>
              )}
            </p>

            {/* Daily Challenges Payout */}
            <div className="mt-4 p-3.5 rounded-xl bg-gradient-to-r from-[#FF4B44]/25 to-[#10B981]/25 border border-white/20 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#FECACA] font-bold">
                  Daily Tour Payout
                </div>
                <div className="font-display text-2xl font-extrabold uppercase text-white mt-0.5 tabular-nums">
                  {liveEvent.isLegends ? '+2,850 RANK PTS / DAY' : '+2,550 RANK PTS / DAY'}
                </div>
                <div className="text-[11px] text-slate-200">
                  Play daily free claims, Free Kick Targets &amp; 3v3 showcase matches
                </div>
              </div>
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
                  liveEvent.isLegends ? 'bg-[#F5D27A] text-[#1C1202]' : 'bg-[#FF4B44] text-white'
                }`}
              >
                <Trophy className="w-6 h-6" />
              </div>
            </div>

            {/* Featured Headliners */}
            <div className="mt-3 p-3.5 rounded-xl bg-white/10 border border-white/20">
              <div
                className={`flex items-center justify-between text-[11px] font-mono-tabular uppercase tracking-wider mb-2.5 font-bold ${
                  liveEvent.isLegends ? 'text-[#FFE28A]' : 'text-[#FF7A75]'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" />
                  {liveEvent.isLegends ? 'PES 3D Legends Icons' : 'La Liga Featured Icons'}
                </span>
                <span className="text-white">Live Boosts</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {liveEvent.aTierIds.slice(0, 3).map((id) => {
                  const p = PLAYERS[id];
                  if (!p) return null;
                  return (
                    <div
                      key={id}
                      className={`rounded-xl border p-2 flex flex-col items-center text-center shadow-sm ${
                        liveEvent.isLegends
                          ? 'bg-gradient-to-b from-[#2A1D08] to-[#111827] border-[#F5D27A]/60'
                          : 'bg-gradient-to-b from-[#2A0E17] to-[#111827] border-[#FF4B44]/60'
                      }`}
                    >
                      <img
                        src={p.photoUrl}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className={`w-12 h-12 rounded-full object-cover object-top border-2 ${
                          liveEvent.isLegends ? 'border-[#F5D27A]' : 'border-[#FF4B44]'
                        }`}
                      />
                      <div className="font-display text-sm font-extrabold uppercase text-white mt-1.5 leading-tight truncate w-full">
                        {p.shirtName}
                      </div>
                      <div
                        className={`text-[10px] font-mono-tabular font-extrabold tabular-nums ${
                          liveEvent.isLegends ? 'text-[#FFE28A]' : 'text-[#FF7A75]'
                        }`}
                      >
                        {p.clubTag} · {p.ovr}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Primary Actions: Open Event & Open Draft */}
          <div className="relative flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onOpenLaLigaEvent}
              className={`min-h-[50px] w-full px-5 py-3 rounded-xl font-display text-xl font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer hover:brightness-110 shadow-xl whitespace-nowrap ${
                liveEvent.isLegends
                  ? 'bg-gradient-to-r from-[#FFF1B8] via-[#F5D27A] to-[#D99B26] text-[#1C1202]'
                  : 'bg-gradient-to-r from-[#FF4B44] via-[#EF4444] to-[#E11D48] text-white'
              }`}
            >
              <Play className="w-5 h-5 fill-current" />
              Open {liveEvent.name} Daily Challenges
            </button>

            <button
              type="button"
              onClick={onOpenLaLigaDraft}
              className="min-h-[46px] w-full px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FDE047] to-[#F59E0B] hover:brightness-105 text-[#1B1002] font-display text-lg font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              Open {liveEvent.name} Draft
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
