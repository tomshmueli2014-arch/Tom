import React, { useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  Check,
  ChevronDown,
  ChevronLeft,
  Play,
  RefreshCw,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  calculateSquadOvr,
  getEffectivePlayerOvr,
  getPlayerRank,
  getRankUpCostPoints,
  MAX_PLAYER_RANK,
  RANK_TIERS,
} from '../game/clubStore';
import { PACK_POOL_IDS, PLAYERS } from '../game/legends';
import { CardTier, ClubState, PlayerId } from '../game/types';
import { ClubCrest } from './ClubFlags';
import { PlayerCard } from './PlayerCard';

interface MyClubViewProps {
  club: ClubState;
  onAutoBuild: () => void;
  onAssignSlot: (
    slot: keyof ClubState['activeLineup'],
    playerId: PlayerId,
  ) => void;
  onRankUpPlayer?: (
    playerId: PlayerId,
    chancePct: 20 | 50 | 100,
  ) => { succeeded: boolean; newRank: number; pointsSpent: number } | null;
  onOpenLaLigaEvent?: () => void;
  onPlayWithClub: () => void;
  onOpenPacks: () => void;
  onBack?: () => void;
}

type FilterMode = 'owned' | 'all' | CardTier | 'c_tier' | 'gk';

const SLOT_META: Record<
  keyof ClubState['activeLineup'],
  { label: string; short: string; badge: string }
> = {
  winger: { label: 'Winger', short: 'LW', badge: 'LW' },
  forward: { label: 'Striker', short: 'ST', badge: 'ST' },
  midfielder: { label: 'Midfielder', short: 'CAM', badge: 'CAM' },
  goalkeeper: { label: 'Goalkeeper', short: 'GK', badge: 'GK' },
};

export const MyClubView: React.FC<MyClubViewProps> = ({
  club,
  onAutoBuild,
  onAssignSlot,
  onRankUpPlayer,
  onOpenLaLigaEvent,
  onPlayWithClub,
  onOpenPacks,
  onBack,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<keyof ClubState['activeLineup']>('forward');
  const [reservesOpen, setReservesOpen] = useState(false);
  const [filter, setFilter] = useState<FilterMode>('owned');
  const [searchQuery, setSearchQuery] = useState('');
  const [autoBuiltFlash, setAutoBuiltFlash] = useState(false);

  // FC Mobile Player Action Popup & Rank Up State
  const [inspectedPlayerId, setInspectedPlayerId] = useState<PlayerId | null>(null);
  const [inspectedSlot, setInspectedSlot] = useState<keyof ClubState['activeLineup'] | null>(null);
  const [popupTab, setPopupTab] = useState<'actions' | 'rankup'>('actions');
  const [rankChance, setRankChance] = useState<20 | 50 | 100>(100);
  const [rankFeedback, setRankFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  const squadOvr = calculateSquadOvr(club);
  const ownedSet = useMemo(() => new Set(club.ownedIds), [club.ownedIds]);
  const lineupSet = useMemo(
    () => new Set(Object.values(club.activeLineup)),
    [club.activeLineup],
  );

  const captain = PLAYERS[club.activeLineup.forward] || PLAYERS.hojlund;

  const tierCounts = useMemo(() => {
    let icon = 0;
    let hero = 0;
    let cTier = 0;
    for (const id of club.ownedIds) {
      const p = PLAYERS[id];
      if (!p) continue;
      if (p.tier === 'icon') icon++;
      else if (p.tier === 'hero') hero++;
      else cTier++;
    }
    return { icon, hero, cTier };
  }, [club.ownedIds]);

  const benchReserves = useMemo(() => {
    return club.ownedIds
      .filter((id) => !lineupSet.has(id) && Boolean(PLAYERS[id]))
      .map((id) => PLAYERS[id])
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 5);
  }, [club.ownedIds, lineupSet]);

  const sortedRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = PACK_POOL_IDS.map((id) => PLAYERS[id]).filter((p) => {
      if (filter === 'owned' && !ownedSet.has(p.id)) return false;
      if (filter === 'gk' && p.position !== 'GK') return false;
      if (filter === 'icon' || filter === 'hero') {
        if (p.tier !== filter) return false;
      } else if (filter === 'gold') {
        if (p.tier !== 'gold' || p.ovr <= 115) return false;
      } else if (filter === 'c_tier') {
        if (p.tier !== 'gold' || p.ovr > 115) return false;
      }
      if (q) {
        const hay = `${p.name} ${p.shirtName} ${p.clubName} ${p.nationality} ${p.position}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      const aOwned = ownedSet.has(a.id) ? 1 : 0;
      const bOwned = ownedSet.has(b.id) ? 1 : 0;
      if (aOwned !== bOwned) return bOwned - aOwned;
      return b.ovr - a.ovr;
    });
  }, [filter, ownedSet, searchQuery]);

  const handleAutoBuildClick = () => {
    onAutoBuild();
    setAutoBuiltFlash(true);
    window.setTimeout(() => setAutoBuiltFlash(false), 1400);
  };

  const openPlayerPopup = (
    playerId: PlayerId,
    slot?: keyof ClubState['activeLineup'],
    initialTab: 'actions' | 'rankup' = 'actions',
  ) => {
    setInspectedPlayerId(playerId);
    setInspectedSlot(slot ?? null);
    setPopupTab(initialTab);
    setRankFeedback(null);
  };

  const openSlotPicker = (slot: keyof ClubState['activeLineup']) => {
    setSelectedSlot(slot);
    if (slot === 'goalkeeper') {
      setFilter('gk');
    } else if (filter === 'gk') {
      setFilter('owned');
    }
    setReservesOpen(true);
  };

  const handleAssignToLineup = (playerId: PlayerId) => {
    if (!ownedSet.has(playerId)) return;
    const p = PLAYERS[playerId];
    if (!p) return;
    if (p.position === 'GK') {
      onAssignSlot('goalkeeper', playerId);
      setSelectedSlot('goalkeeper');
    } else {
      const targetSlot = selectedSlot === 'goalkeeper' ? 'forward' : selectedSlot;
      onAssignSlot(targetSlot, playerId);
    }
    setInspectedPlayerId(null);
    setReservesOpen(false);
  };

  const handleCardTap = (playerId: PlayerId) => {
    if (!ownedSet.has(playerId)) return;
    openPlayerPopup(playerId, undefined, 'actions');
  };

  const handleConfirmRankUp = () => {
    if (!inspectedPlayerId || !onRankUpPlayer) return;
    const res = onRankUpPlayer(inspectedPlayerId, rankChance);
    if (!res) return;
    if (res.succeeded) {
      setRankFeedback({
        text: `RANKED UP TO TIER ${res.newRank}! (+1 OVR · +2 ALL STATS)`,
        ok: true,
      });
    } else {
      setRankFeedback({
        text: `Rank Up missed (${rankChance}% roll). Select 100% for guaranteed rank up!`,
        ok: false,
      });
    }
  };

  const renderPitchCard = (
    slot: keyof ClubState['activeLineup'],
    posTag: string,
  ) => {
    const p = PLAYERS[club.activeLineup[slot]] || PLAYERS.messi;
    const rank = getPlayerRank(club, p.id);
    const active = (selectedSlot === slot && reservesOpen) || inspectedPlayerId === p.id;
    return (
      <div className="flex flex-col items-center gap-1">
        <div className="w-[6.4rem] sm:w-[7.5rem] lg:w-[8.3rem]">
          <PlayerCard
            player={p}
            size="sm"
            rank={rank}
            selected={active}
            onClick={() => openPlayerPopup(p.id, slot, 'actions')}
          />
        </div>
        <span className="px-2 py-0.5 rounded bg-[#070B12]/90 border border-white/15 font-mono-tabular text-[10px] font-extrabold uppercase tracking-widest text-slate-200 shadow">
          {posTag}
        </span>
      </div>
    );
  };

  return (
    <div className="pointer-events-auto relative flex-1 min-h-0 flex flex-col rounded-2xl overflow-hidden border border-white/12 bg-[#080E12] shadow-2xl">
      {/* Stadium Turf Perspective Backdrop matching FC Mobile MY TEAM */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_60%_10%,rgba(22,163,74,0.28),transparent_62%),linear-gradient(180deg,#05080D_0%,#0A301A_38%,#0F5228_100%)]"
      />
      <svg
        viewBox="0 0 1200 720"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-65"
      >
        {/* Subtle Horizontal Mowed Turf Stripes */}
        <polygon points="340,85 1130,85 1170,175 300,175" fill="rgba(255,255,255,0.045)" />
        <polygon points="270,265 1185,265 1198,355 245,355" fill="rgba(255,255,255,0.045)" />
        <polygon points="220,445 1200,445 1200,545 190,545" fill="rgba(255,255,255,0.045)" />
        {/* Crisp Pitch Perspective Lines */}
        <g stroke="rgba(255,255,255,0.34)" strokeWidth="2.5" fill="none">
          <polygon points="355,85 1125,85 1192,695 205,695" />
          <line x1="312" y1="210" x2="1142" y2="210" />
          <ellipse cx="730" cy="210" rx="115" ry="42" />
          <polygon points="515,495 930,495 965,695 480,695" />
          <polygon points="615,595 830,595 845,695 600,695" />
        </g>
      </svg>

      {/* Top "< MY TEAM" Bar */}
      <header className="relative z-10 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-[#090E15]/80 border-b border-white/10 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Menu"
              className="h-9 px-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center gap-1 text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Menu</span>
            </button>
          )}
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wider text-white leading-none">
            MY TEAM
          </h2>
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded bg-white/10 font-mono-tabular text-[11px] font-bold text-[#C8FF29]">
            {club.ownedIds.length}/{PACK_POOL_IDS.length} CARDS
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div
            title="Rank Up Points — earn daily in LA LIGA Event"
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0E1E2B] border border-[#10B981]/50 flex items-center gap-1.5"
          >
            <ArrowUpCircle className="w-4 h-4 text-[#10B981]" />
            <span className="font-mono-tabular text-xs font-black text-white tabular-nums">
              {(club.rankUpPoints ?? 0).toLocaleString()}
            </span>
            <span className="hidden md:inline font-mono-tabular text-[10px] font-bold uppercase text-emerald-300">
              RANK PTS
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenPacks}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#111927] border border-white/15 hover:border-[#00E072] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5 text-[#00E072]" />
            <span className="hidden sm:inline">Store</span>
          </button>

          <button
            type="button"
            onClick={onPlayWithClub}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#00E072] hover:bg-[#23f08b] text-[#05120B] font-display text-sm sm:text-base font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-[0_0_18px_rgba(0,224,114,0.3)]"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Play 3v3
          </button>
        </div>
      </header>

      {/* Main Content: Left Sidebar + Right Live Pitch */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col lg:flex-row gap-4 p-3 sm:p-5 overflow-y-auto">
        {/* LEFT SIDEBAR matching Image 2 */}
        <aside className="w-full lg:w-[15rem] shrink-0 flex flex-col gap-2.5">
          {/* Dark Team Card */}
          <div className="rounded-xl bg-[#0B1018]/90 border border-white/12 p-3.5 backdrop-blur-md shadow-xl">
            {/* Lineup Mode Pill */}
            <div className="w-full px-3 py-2 rounded-lg bg-[#131B26] border border-white/10 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-white">
              <span>3v3 CLUB XI</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </div>

            {/* Club Crest + Crimson/Gold Shield OVR Badge */}
            <div className="mt-3.5 flex items-center justify-around gap-2 py-1">
              <div className="flex flex-col items-center gap-1">
                <ClubCrest clubName={captain.clubName} tier={captain.tier} size="lg" />
                <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400 max-w-[90px] truncate">
                  {captain.clubName}
                </span>
              </div>

              {/* Pointed Crimson & Gold OVR Shield */}
              <div
                style={{
                  clipPath:
                    'polygon(50% 0%, 94% 12%, 94% 72%, 50% 100%, 6% 72%, 6% 12%)',
                }}
                className="w-20 h-24 bg-gradient-to-b from-[#E11D48] via-[#9F1239] to-[#4C0519] p-[2.5px] shadow-[0_10px_22px_rgba(225,29,72,0.35)] flex items-center justify-center shrink-0"
              >
                <div
                  style={{
                    clipPath:
                      'polygon(50% 0%, 94% 12%, 94% 72%, 50% 100%, 6% 72%, 6% 12%)',
                  }}
                  className="w-full h-full bg-gradient-to-b from-[#B91C1C] via-[#7F1D1D] to-[#2B0909] border border-[#F5D27A]/70 flex flex-col items-center justify-center"
                >
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#FFE28A]">
                    OVR
                  </span>
                  <span className="font-display text-4xl font-extrabold text-white leading-none tabular-nums drop-shadow">
                    {squadOvr}
                  </span>
                </div>
              </div>
            </div>

            {/* Formation + Card Value Summary */}
            <div className="mt-3 pt-2.5 border-t border-white/10 text-center">
              <div className="text-xs font-bold uppercase tracking-normal text-white">
                3-1 Attack · Formation
              </div>
              <div className="text-[11px] font-mono-tabular text-[#F5D27A] mt-0.5">
                {club.matchesWon} Wins · {club.gems.toLocaleString()} Gems
              </div>

              {/* 3 Mini Tier Badges */}
              <div className="grid grid-cols-3 gap-1.5 mt-2.5">
                <div className="py-1 px-1.5 rounded bg-[#221C10] border border-[#F5D27A]/45 text-center">
                  <div className="text-[9px] font-bold text-[#FFE28A]">ICON</div>
                  <div className="font-mono-tabular text-xs font-extrabold text-white">
                    {tierCounts.icon}
                  </div>
                </div>
                <div className="py-1 px-1.5 rounded bg-[#211022] border border-[#FF4D8D]/45 text-center">
                  <div className="text-[9px] font-bold text-[#FF6BA3]">HERO</div>
                  <div className="font-mono-tabular text-xs font-extrabold text-white">
                    {tierCounts.hero}
                  </div>
                </div>
                <div className="py-1 px-1.5 rounded bg-[#111926] border border-[#C8FF29]/35 text-center">
                  <div className="text-[9px] font-bold text-[#C8FF29]">C-TIER</div>
                  <div className="font-mono-tabular text-xs font-extrabold text-white">
                    {tierCounts.cTier}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Stacked Sidebar Action Buttons */}
          <button
            type="button"
            onClick={handleAutoBuildClick}
            className={`min-h-[44px] px-4 py-2 rounded-xl border text-left font-display text-base font-extrabold uppercase tracking-wider flex items-center gap-2.5 transition-colors cursor-pointer ${
              autoBuiltFlash
                ? 'bg-[#00E072] border-[#00E072] text-[#05120B]'
                : 'bg-[#0C121B]/92 border-white/15 hover:border-[#38BDF8] text-white'
            }`}
          >
            {autoBuiltFlash ? (
              <Check className="w-4 h-4 shrink-0" />
            ) : (
              <RefreshCw className="w-4 h-4 text-[#38BDF8] shrink-0" />
            )}
            <span>{autoBuiltFlash ? 'Best XI Built!' : 'Auto Build'}</span>
          </button>

          <button
            type="button"
            onClick={() => setReservesOpen(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0C121B]/92 border border-white/15 hover:border-[#C8FF29] text-white font-display text-base font-extrabold uppercase tracking-wider flex items-center justify-between gap-2 cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-[#C8FF29] shrink-0" />
              Reserves
            </span>
            <span className="font-mono-tabular text-xs text-slate-300">
              {club.ownedIds.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openSlotPicker('forward')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0C121B]/92 border border-white/15 hover:border-white/35 text-white font-display text-base font-extrabold uppercase tracking-wider flex items-center gap-2.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#F5D27A] shrink-0" />
            <span>Team Editing</span>
          </button>
        </aside>

        {/* RIGHT LIVE PITCH FORMATION + BENCH RESERVES */}
        <section className="flex-1 min-h-0 flex flex-col justify-between gap-3">
          {/* Pitch Cards Formation */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 sm:gap-4 py-1">
            {/* Attack Line: LW + ST */}
            <div className="flex items-start justify-center gap-6 sm:gap-14 lg:gap-20">
              {renderPitchCard('winger', 'LW')}
              {renderPitchCard('forward', 'ST')}
            </div>

            {/* Midfield Pivot: CAM */}
            <div className="flex items-center justify-center">
              {renderPitchCard('midfielder', 'CAM')}
            </div>

            {/* Goalkeeper Box: GK */}
            <div className="flex items-center justify-center">
              {renderPitchCard('goalkeeper', 'GK')}
            </div>
          </div>

          {/* Bottom 5-Slot Bench Reserves Bar matching Image 2 */}
          <div className="shrink-0 flex items-center justify-center gap-2 sm:gap-3 pt-1 pb-0.5 overflow-x-auto">
            {[0, 1, 2, 3, 4].map((idx) => {
              const reserve = benchReserves[idx];
              if (reserve) {
                const resOvr = getEffectivePlayerOvr(club, reserve.id);
                const resRank = getPlayerRank(club, reserve.id);
                return (
                  <button
                    key={reserve.id}
                    type="button"
                    onClick={() => openPlayerPopup(reserve.id, undefined, 'actions')}
                    title={`Click for Rank Up or Swap: ${reserve.name} (${resOvr} ${reserve.position})`}
                    className="w-16 sm:w-20 h-14 sm:h-16 rounded-lg bg-[#0A1018]/92 border border-[#F5D27A]/45 hover:border-[#C8FF29] p-1.5 flex flex-col items-center justify-between text-center shrink-0 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between w-full text-[10px] font-mono-tabular font-extrabold">
                      <span className="text-[#C8FF29]">{resOvr}</span>
                      <span className="text-slate-400">
                        {resRank > 0 ? `R${resRank}` : reserve.position}
                      </span>
                    </div>
                    <span className="font-display text-xs font-bold uppercase text-white truncate w-full">
                      {reserve.shirtName}
                    </span>
                  </button>
                );
              }
              return (
                <button
                  key={`empty-${idx}`}
                  type="button"
                  onClick={onOpenPacks}
                  title="Empty Bench Slot — Open Packs to sign more players"
                  className="w-16 sm:w-20 h-14 sm:h-16 rounded-lg bg-[#090E15]/60 border border-dashed border-white/15 hover:border-white/35 flex flex-col items-center justify-center text-[9px] font-mono-tabular uppercase text-slate-500 hover:text-slate-300 shrink-0 cursor-pointer"
                >
                  <span>SUB</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* RESERVES & DRAFT CATALOG DRAWER */}
      {reservesOpen && (
        <div className="fixed inset-0 z-50 bg-[#05080D]/88 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-6xl h-[88vh] rounded-2xl bg-[#0B111C] border border-white/15 flex flex-col overflow-hidden shadow-2xl">
            {/* Drawer Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10 bg-[#080D16]">
              <div className="flex items-center gap-3">
                <span className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-white">
                  Club Reserves &amp; Draft Pool
                </span>
                <span className="px-2.5 py-0.5 rounded bg-[#C8FF29]/15 border border-[#C8FF29]/40 font-mono-tabular text-xs font-bold text-[#C8FF29]">
                  SWAPPING: {SLOT_META[selectedSlot].label} ({SLOT_META[selectedSlot].short})
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenPacks}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#141E30] border border-[#F5D27A]/50 text-[#FFE28A] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Open Packs
                </button>
                <button
                  type="button"
                  onClick={() => setReservesOpen(false)}
                  aria-label="Close Reserves"
                  className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Slot Target Switcher + Search + Filters */}
            <div className="px-4 sm:px-6 py-3 border-b border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#0A101A]">
              {/* Target Slot Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(['forward', 'winger', 'midfielder', 'goalkeeper'] as (keyof ClubState['activeLineup'])[]).map(
                  (slotKey) => {
                    const current = PLAYERS[club.activeLineup[slotKey]];
                    const active = selectedSlot === slotKey;
                    return (
                      <button
                        key={slotKey}
                        type="button"
                        onClick={() => {
                          setSelectedSlot(slotKey);
                          if (slotKey === 'goalkeeper') setFilter('gk');
                          else if (filter === 'gk') setFilter('owned');
                        }}
                        className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wide flex items-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#C8FF29] text-[#07090E]'
                            : 'bg-[#131C2E] text-slate-300 hover:text-white border border-white/10'
                        }`}
                      >
                        <span>{SLOT_META[slotKey].short}:</span>
                        <span className="truncate max-w-[85px]">{current?.shirtName}</span>
                      </button>
                    );
                  },
                )}
              </div>

              {/* Search Input */}
              <div className="relative w-full lg:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search player, club, nation..."
                  className="w-full min-h-[38px] pl-9 pr-3 rounded-lg bg-[#131C2E] border border-white/12 focus:border-[#C8FF29] outline-none text-xs text-white placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Filter Pills */}
            <div className="px-4 sm:px-6 py-2.5 border-b border-white/8 flex flex-wrap items-center gap-1.5 bg-[#090F18]">
              {(
                [
                  ['owned', `My Owned (${club.ownedIds.length})`],
                  ['all', `All Pool (${PACK_POOL_IDS.length})`],
                  ['icon', 'A-Tier ICON (122–124)'],
                  ['hero', 'B-Tier Hero (119–121)'],
                  ['gold', 'High C-Tier (116–118)'],
                  ['c_tier', 'Base C-Tier (114–115)'],
                  ['gk', 'Goalkeepers'],
                ] as [FilterMode, string][]
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setFilter(val)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wide cursor-pointer transition-colors ${
                    filter === val
                      ? 'bg-[#38BDF8] text-[#07090E]'
                      : 'bg-[#121A2A] border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Cards Grid */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
              {sortedRoster.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-12">
                  <p className="font-display text-2xl font-bold uppercase text-white">
                    No matching cards found
                  </p>
                  <p className="text-xs mt-1">
                    Try switching to &ldquo;All Pool&rdquo; or clearing your search filter.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                  {sortedRoster.map((player) => {
                    const owned = ownedSet.has(player.id);
                    return (
                      <PlayerCard
                        key={player.id}
                        player={player}
                        size="sm"
                        rank={getPlayerRank(club, player.id)}
                        locked={!owned}
                        inLineup={lineupSet.has(player.id)}
                        onClick={owned ? () => handleCardTap(player.id) : undefined}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FC MOBILE PLAYER POPUP MENU + RANK UP SCREEN */}
      {inspectedPlayerId && PLAYERS[inspectedPlayerId] && (() => {
        const player = PLAYERS[inspectedPlayerId];
        const curRank = getPlayerRank(club, player.id);
        const curOvr = player.ovr + curRank;
        const nextRank = Math.min(MAX_PLAYER_RANK, curRank + 1);
        const isMaxRank = curRank >= MAX_PLAYER_RANK;
        const nextTierDef = RANK_TIERS[nextRank];
        const rankCost = isMaxRank ? 0 : getRankUpCostPoints(curRank, rankChance);
        const canAffordRank = !isMaxRank && (club.rankUpPoints ?? 0) >= rankCost;
        const inLineup = lineupSet.has(player.id);

        return (
          <div className="fixed inset-0 z-50 bg-black/78 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
            <div className="w-full max-w-2xl rounded-2xl bg-[#0B121D] border border-white/15 shadow-[0_28px_80px_rgba(0,0,0,0.85)] overflow-hidden text-white flex flex-col max-h-[92dvh]">
              {/* Top Modal Header */}
              <div className="px-5 py-3.5 bg-[#080E16] border-b border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="px-2 py-0.5 rounded bg-[#10B981]/20 border border-[#10B981]/50 font-mono-tabular text-[11px] font-extrabold text-[#10B981]">
                    {inspectedSlot ? SLOT_META[inspectedSlot].short : player.position}
                  </span>
                  <h3 className="font-display text-2xl font-black uppercase tracking-wide text-white leading-none">
                    {popupTab === 'rankup' ? 'RANK UP PLAYER' : player.name}
                  </h3>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="px-3 py-1 rounded-lg bg-[#0D1E2B] border border-[#10B981]/45 flex items-center gap-1.5 font-mono-tabular text-xs font-extrabold">
                    <ArrowUpCircle className="w-3.5 h-3.5 text-[#10B981]" />
                    <span className="text-white tabular-nums">
                      {(club.rankUpPoints ?? 0).toLocaleString()}
                    </span>
                    <span className="text-emerald-300 text-[10px]">RUP</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedPlayerId(null)}
                    aria-label="Close Player Menu"
                    className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              {popupTab === 'actions' ? (
                <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                  <div className="sm:col-span-5 flex flex-col items-center">
                    <div className="w-[178px]">
                      <PlayerCard
                        player={player}
                        size="md"
                        rank={curRank}
                        inLineup={inLineup}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-7 flex flex-col gap-3">
                    <div>
                      <div className="text-[11px] font-mono-tabular uppercase tracking-widest text-slate-400">
                        {player.clubName} · {player.nationality}
                      </div>
                      <div className="mt-1 flex items-baseline gap-2.5">
                        <span className="font-display text-4xl font-black text-[#10B981] tabular-nums leading-none">
                          {curOvr} OVR
                        </span>
                        <span className="font-mono-tabular text-xs font-bold uppercase text-slate-300">
                          {curRank === 0
                            ? 'Base Rank'
                            : `Rank ${curRank} (${RANK_TIERS[curRank].label})`}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">{player.tagline}</p>
                    </div>

                    {/* Ranked Stats Strip */}
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ['PAC', Math.min(99, player.stats.pace + curRank * 2)],
                          ['SHO', Math.min(99, player.stats.shooting + curRank * 2)],
                          ['PAS', Math.min(99, player.stats.passing + curRank * 2)],
                          ['DRI', Math.min(99, player.stats.dribbling + curRank * 2)],
                          ['CUR', Math.min(99, player.stats.curve + curRank * 2)],
                          ['PHY', Math.min(99, player.stats.physical + curRank * 2)],
                        ] as [string, number][]
                      ).map(([k, v]) => (
                        <div
                          key={k}
                          className="rounded-lg bg-[#111A29] border border-white/10 px-2.5 py-1.5 flex items-center justify-between"
                        >
                          <span className="font-mono-tabular text-[10px] font-bold text-slate-400">
                            {k}
                          </span>
                          <span className="font-display text-base font-black text-white tabular-nums">
                            {v}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* FC Mobile Action Menu Buttons */}
                    <div className="flex flex-col gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setPopupTab('rankup');
                          setRankFeedback(null);
                        }}
                        className="min-h-[46px] w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#10B981] via-[#22C55E] to-[#14B8A6] hover:brightness-110 text-[#03140D] font-display text-xl font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-[0_6px_22px_rgba(16,185,129,0.4)]"
                      >
                        <ArrowUpCircle className="w-5 h-5" />
                        <span>Rank Up {curRank > 0 ? `(Rank ${curRank} → ${isMaxRank ? 'MAX' : nextRank})` : ''}</span>
                      </button>

                      {inspectedSlot ? (
                        <button
                          type="button"
                          onClick={() => {
                            const slot = inspectedSlot;
                            setInspectedPlayerId(null);
                            openSlotPicker(slot);
                          }}
                          className="min-h-[42px] w-full px-4 py-2 rounded-xl bg-[#131E30] hover:bg-[#1B2A42] border border-white/15 text-white font-display text-base font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4 text-[#38BDF8]" />
                          <span>Swap Player in {SLOT_META[inspectedSlot].short}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAssignToLineup(player.id)}
                          className="min-h-[42px] w-full px-4 py-2 rounded-xl bg-[#131E30] hover:bg-[#1B2A42] border border-white/15 text-white font-display text-base font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Check className="w-4 h-4 text-[#38BDF8]" />
                          <span>
                            {player.position === 'GK'
                              ? 'Put in GK Slot'
                              : `Put in ${SLOT_META[selectedSlot === 'goalkeeper' ? 'forward' : selectedSlot].short} Slot`}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                /* RANK UP SUB-SCREEN */
                <div className="p-5 sm:p-6 overflow-y-auto flex flex-col gap-4">
                  {/* Rank 1-5 Progression Track */}
                  <div className="grid grid-cols-5 gap-1.5">
                    {RANK_TIERS.slice(1).map((tier) => {
                      const unlocked = curRank >= tier.rank;
                      const isTarget = !isMaxRank && nextRank === tier.rank;
                      return (
                        <div
                          key={tier.rank}
                          style={{
                            borderColor: unlocked || isTarget ? tier.colorHex : 'rgba(255,255,255,0.1)',
                            backgroundColor: unlocked ? `${tier.colorHex}26` : '#0E1725',
                          }}
                          className="rounded-xl border px-2 py-2 text-center flex flex-col items-center"
                        >
                          <span
                            style={{ backgroundColor: tier.colorHex }}
                            className="w-6 h-6 rounded-md font-display text-sm font-black text-white flex items-center justify-center shadow"
                          >
                            {tier.rank}
                          </span>
                          <span className="font-mono-tabular text-[10px] font-bold uppercase text-white mt-1">
                            +{tier.ovrBonus} OVR
                          </span>
                          <span className="text-[9px] text-slate-400">
                            {tier.costPoints} RUP
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Before vs After Card Comparison */}
                  <div className="flex items-center justify-center gap-4 sm:gap-6 py-2 rounded-xl bg-[#090F18] border border-white/10">
                    <div className="w-[126px] sm:w-[144px]">
                      <PlayerCard player={player} size="sm" rank={curRank} />
                    </div>

                    <div className="flex flex-col items-center text-center gap-1">
                      <Zap className="w-6 h-6 text-[#10B981]" />
                      <div className="font-display text-lg font-black text-[#10B981]">
                        {isMaxRank ? 'MAXED' : `${curOvr} → ${curOvr + 1}`}
                      </div>
                      <div className="font-mono-tabular text-[10px] uppercase text-slate-300">
                        {isMaxRank ? 'Rank 5 Gold' : '+1 OVR · +2 STATS'}
                      </div>
                    </div>

                    <div className="w-[126px] sm:w-[144px]">
                      <PlayerCard player={player} size="sm" rank={isMaxRank ? curRank : nextRank} />
                    </div>
                  </div>

                  {rankFeedback && (
                    <div
                      className={`px-4 py-2.5 rounded-xl border text-center font-mono-tabular text-xs font-extrabold uppercase tracking-wider ${
                        rankFeedback.ok
                          ? 'bg-[#10B981]/20 border-[#10B981] text-[#6EE7B7]'
                          : 'bg-rose-500/20 border-rose-400 text-rose-200'
                      }`}
                    >
                      {rankFeedback.text}
                    </div>
                  )}

                  {!isMaxRank ? (
                    <>
                      {/* FC Mobile Chance Selector (20% / 50% / 100%) */}
                      <div>
                        <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-slate-400 mb-1.5">
                          Select Rank Up Points Allocation
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {([20, 50, 100] as (20 | 50 | 100)[]).map((pct) => {
                            const c = getRankUpCostPoints(curRank, pct);
                            const active = rankChance === pct;
                            return (
                              <button
                                key={pct}
                                type="button"
                                onClick={() => setRankChance(pct)}
                                className={`p-2.5 rounded-xl border text-center cursor-pointer transition-colors ${
                                  active
                                    ? 'bg-[#0F2A22] border-[#10B981] text-white'
                                    : 'bg-[#111A29] border-white/10 text-slate-300 hover:border-white/25'
                                }`}
                              >
                                <div className="font-display text-lg font-black leading-none">
                                  {pct}% {pct === 100 ? 'SAFE' : 'ROLL'}
                                </div>
                                <div className="font-mono-tabular text-[11px] font-bold text-[#10B981] mt-1">
                                  {c.toLocaleString()} RUP
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setPopupTab('actions')}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#131E30] hover:bg-[#1B2A42] border border-white/15 text-xs font-bold uppercase tracking-wider text-white cursor-pointer"
                        >
                          ← Back
                        </button>

                        <button
                          type="button"
                          disabled={!canAffordRank}
                          onClick={handleConfirmRankUp}
                          className={`flex-1 min-h-[46px] px-5 py-2.5 rounded-xl font-display text-xl font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                            canAffordRank
                              ? 'bg-gradient-to-r from-[#10B981] to-[#C8FF29] text-[#03140D] hover:brightness-105 cursor-pointer shadow-[0_6px_22px_rgba(16,185,129,0.45)]'
                              : 'bg-white/8 text-slate-400 border border-white/10 cursor-not-allowed'
                          }`}
                        >
                          <ArrowUpCircle className="w-5 h-5" />
                          <span>
                            {canAffordRank
                              ? `RANK UP TO ${nextTierDef.label.toUpperCase()} (${rankCost} RUP)`
                              : `NEED ${(rankCost - (club.rankUpPoints ?? 0)).toLocaleString()} MORE RUP`}
                          </span>
                        </button>

                        {!canAffordRank && onOpenLaLigaEvent && (
                          <button
                            type="button"
                            onClick={() => {
                              setInspectedPlayerId(null);
                              onOpenLaLigaEvent();
                            }}
                            className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF4B44] to-[#DC2626] hover:brightness-110 text-white font-display text-base font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Trophy className="w-4 h-4" />
                            <span>Earn Rank Up Points in LA LIGA Daily Challenges</span>
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-xs font-mono-tabular font-bold uppercase text-[#FDE047]">
                        Maximum Orange Rank 5 Achieved!
                      </span>
                      <button
                        type="button"
                        onClick={() => setPopupTab('actions')}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#131E30] border border-white/15 text-xs font-bold uppercase text-white cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
