import React, { useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  Check,
  ChevronLeft,
  Home,
  Play,
  RefreshCw,
  Search,
  Shirt,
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
  DragSourceTarget11,
  ensureLineup11,
  ensureSubs11,
  getEffectivePlayerOvr,
  getPlayerRank,
  getRankUpCostPoints,
  getSkillMoveDef,
  getTeamKitPreset,
  hydrateEquippedSkillMove,
  hydrateOwnedSkillMoves,
  MAX_PLAYER_RANK,
  RANK_TIERS,
  SKILL_MOVES_CATALOG,
  TEAM_KIT_PRESETS,
} from '../game/clubStore';
import {
  ALL_FC_MOBILE_POSITIONS,
  FORMATION_11_LIST,
  FORMATIONS_11V11,
  getEffectiveSlotOvr,
  getPositionFitScore,
  getPositionGroup,
  getPositionOvrPenalty,
  PositionGroup,
} from '../game/formations';
import { PACK_POOL_IDS, PLAYERS } from '../game/legends';
import {
  CardTier,
  ClubState,
  Formation11Id,
  PlayerId,
  PlayerPosition,
  SkillMoveId,
  TeamKitId,
} from '../game/types';
import { ClubCrest } from './ClubFlags';
import { PlayerCard } from './PlayerCard';

interface MyClubViewProps {
  club: ClubState;
  onAutoBuild: () => void;
  onAutoBuild11?: () => void;
  onAssignSlot: (
    slot: keyof ClubState['activeLineup'],
    playerId: PlayerId,
  ) => void;
  onAssignSlot11?: (slotKey: string, playerId: PlayerId) => void;
  onDragMove11?: (
    from: DragSourceTarget11,
    to: { kind: 'slot'; slotKey: string } | { kind: 'sub'; subIdx: number },
  ) => void;
  onChangeFormation11?: (formationId: Formation11Id) => void;
  onChangeTeamSize?: (teamSize: 3 | 11) => void;
  onChangeTeamKit?: (kitId: TeamKitId) => void;
  onEquipSkillMove?: (skillId: SkillMoveId) => void;
  onOpenSkillStore?: () => void;
  onRankUpPlayer?: (
    playerId: PlayerId,
    chancePct: 20 | 50 | 100,
  ) => { succeeded: boolean; newRank: number; pointsSpent: number } | null;
  onOpenLaLigaEvent?: () => void;
  onPlayWithClub: (teamSize: 3 | 11) => void;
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
  onAutoBuild11,
  onAssignSlot,
  onAssignSlot11,
  onDragMove11,
  onChangeFormation11,
  onChangeTeamSize,
  onChangeTeamKit,
  onEquipSkillMove,
  onOpenSkillStore,
  onRankUpPlayer,
  onOpenLaLigaEvent,
  onPlayWithClub,
  onOpenPacks,
  onBack,
}) => {
  const teamSize: 3 | 11 = club.preferredTeamSize ?? 11;
  const formationId: Formation11Id =
    club.formation11 && FORMATIONS_11V11[club.formation11]
      ? club.formation11
      : '4-3-3-attack';
  const formationDef = FORMATIONS_11V11[formationId];
  const lineup11 = useMemo(() => ensureLineup11(club), [club]);
  const subs11 = useMemo(() => ensureSubs11(club), [club]);
  const activeKit = useMemo(() => getTeamKitPreset(club.teamKitId), [club.teamKitId]);
  const ownedSkillMoves = useMemo(
    () => hydrateOwnedSkillMoves(club.ownedSkillMoves),
    [club.ownedSkillMoves],
  );
  const equippedSkillMove = useMemo(
    () => hydrateEquippedSkillMove(club.equippedSkillMove, ownedSkillMoves),
    [club.equippedSkillMove, ownedSkillMoves],
  );
  const equippedSkillDef = useMemo(
    () => getSkillMoveDef(equippedSkillMove),
    [equippedSkillMove],
  );

  const [selectedSlot, setSelectedSlot] = useState<keyof ClubState['activeLineup']>('forward');
  const [selectedSlot11, setSelectedSlot11] = useState<string>('s10');
  const [dragSource, setDragSource] = useState<DragSourceTarget11 | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
  const [reservesOpen, setReservesOpen] = useState(false);
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [teamEditOpen, setTeamEditOpen] = useState(false);
  const [filter, setFilter] = useState<FilterMode>('owned');
  const [posGroupFilter, setPosGroupFilter] = useState<'ALL' | PositionGroup>('ALL');
  const [exactPosFilter, setExactPosFilter] = useState<'ALL' | PlayerPosition>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [autoBuiltFlash, setAutoBuiltFlash] = useState(false);

  // FC Mobile Player Action Popup & Rank Up State
  const [inspectedPlayerId, setInspectedPlayerId] = useState<PlayerId | null>(null);
  const [inspectedSlot, setInspectedSlot] = useState<keyof ClubState['activeLineup'] | null>(null);
  const [inspectedSlot11, setInspectedSlot11] = useState<string | null>(null);
  const [popupTab, setPopupTab] = useState<'actions' | 'rankup'>('actions');
  const [rankChance, setRankChance] = useState<20 | 50 | 100>(100);
  const [rankFeedback, setRankFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  const squadOvr = calculateSquadOvr(club, teamSize);
  const ownedSet = useMemo(() => new Set(club.ownedIds), [club.ownedIds]);
  const lineupSet = useMemo(() => {
    if (teamSize === 11) {
      return new Set(Object.values(lineup11));
    }
    return new Set(Object.values(club.activeLineup));
  }, [teamSize, lineup11, club.activeLineup]);

  const activeSlot11Meta = useMemo(
    () => formationDef.slots.find((s) => s.key === selectedSlot11) ?? formationDef.slots[0],
    [formationDef, selectedSlot11],
  );

  const captainId = teamSize === 11 ? lineup11.s10 || club.activeLineup.forward : club.activeLineup.forward;
  const captain = PLAYERS[captainId] || PLAYERS.hojlund;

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
    if (teamSize === 11) {
      return subs11.map((id) => PLAYERS[id]).filter(Boolean);
    }
    return club.ownedIds
      .filter((id) => !lineupSet.has(id) && Boolean(PLAYERS[id]))
      .map((id) => PLAYERS[id])
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 5);
  }, [teamSize, subs11, club.ownedIds, lineupSet]);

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
      if (posGroupFilter !== 'ALL' && getPositionGroup(p.position) !== posGroupFilter) {
        return false;
      }
      if (exactPosFilter !== 'ALL' && p.position !== exactPosFilter) {
        return false;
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
  }, [filter, posGroupFilter, exactPosFilter, ownedSet, searchQuery]);

  const handleAutoBuildClick = () => {
    if (teamSize === 11 && onAutoBuild11) {
      onAutoBuild11();
    } else {
      onAutoBuild();
    }
    setAutoBuiltFlash(true);
    window.setTimeout(() => setAutoBuiltFlash(false), 1400);
  };

  const openPlayerPopup = (
    playerId: PlayerId,
    slot?: keyof ClubState['activeLineup'],
    initialTab: 'actions' | 'rankup' = 'actions',
    slot11Key?: string,
  ) => {
    setInspectedPlayerId(playerId);
    setInspectedSlot(slot ?? null);
    setInspectedSlot11(slot11Key ?? null);
    setPopupTab(initialTab);
    setRankFeedback(null);
  };

  const openSlotPicker = (slot: keyof ClubState['activeLineup']) => {
    setSelectedSlot(slot);
    if (slot === 'goalkeeper') {
      setFilter('gk');
      setPosGroupFilter('GK');
    } else {
      if (filter === 'gk') setFilter('owned');
      setPosGroupFilter('ALL');
    }
    setExactPosFilter('ALL');
    setReservesOpen(true);
  };

  const openSlotPicker11 = (slotKey: string) => {
    setSelectedSlot11(slotKey);
    const meta = formationDef.slots.find((s) => s.key === slotKey);
    if (slotKey === 'gk') {
      setFilter('gk');
      setPosGroupFilter('GK');
    } else {
      if (filter === 'gk') setFilter('owned');
      setPosGroupFilter(meta ? getPositionGroup(meta.position) : 'ALL');
    }
    setExactPosFilter('ALL');
    setReservesOpen(true);
  };

  const handleAssignToLineup = (playerId: PlayerId) => {
    if (!ownedSet.has(playerId)) return;
    const p = PLAYERS[playerId];
    if (!p) return;
    if (teamSize === 11 && onAssignSlot11) {
      if (p.position === 'GK') {
        onAssignSlot11('gk', playerId);
        setSelectedSlot11('gk');
      } else {
        const target = selectedSlot11 === 'gk' ? 's10' : selectedSlot11;
        onAssignSlot11(target, playerId);
      }
    } else if (p.position === 'GK') {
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

  const finishDragDrop = (
    to: { kind: 'slot'; slotKey: string } | { kind: 'sub'; subIdx: number },
  ) => {
    setDragOverTarget(null);
    if (!dragSource || !onDragMove11 || teamSize !== 11) {
      setDragSource(null);
      return;
    }
    onDragMove11(dragSource, to);
    setDragSource(null);
  };

  const renderPitchCard = (
    slot: keyof ClubState['activeLineup'],
    posTag: string,
  ) => {
    const p = PLAYERS[club.activeLineup[slot]] || PLAYERS.hojlund;
    const rank = getPlayerRank(club, p.id);
    const active = (selectedSlot === slot && reservesOpen) || inspectedPlayerId === p.id;
    const slotPos = SLOT_META[slot].short as PlayerPosition;
    const oopPenalty = getPositionOvrPenalty(p.position, slotPos);
    return (
      <div className="flex flex-col items-center gap-1">
        <div className="w-[6.4rem] sm:w-[7.5rem] lg:w-[8.3rem]">
          <PlayerCard
            player={p}
            size="sm"
            rank={rank}
            slotOvrPenalty={oopPenalty}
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

  const renderPitchCard11 = (slotKey: string, slotPos: PlayerPosition) => {
    const pid = lineup11[slotKey] || 'hojlund';
    const p = PLAYERS[pid] || PLAYERS.hojlund;
    const rank = getPlayerRank(club, p.id);
    const active = (selectedSlot11 === slotKey && reservesOpen) || inspectedPlayerId === p.id;
    const fit = getPositionFitScore(p.position, slotPos);
    const oopPenalty = getPositionOvrPenalty(p.position, slotPos);
    const dropKey = `slot:${slotKey}`;
    const isDragSource = dragSource?.kind === 'slot' && dragSource.slotKey === slotKey;
    const isDropOver = dragOverTarget === dropKey && !isDragSource;
    const fitDotClass =
      oopPenalty === 0
        ? 'bg-[#00E072]'
        : oopPenalty >= -3
        ? 'bg-amber-400'
        : 'bg-rose-500';
    return (
      <div
        key={slotKey}
        draggable={Boolean(onDragMove11)}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', slotKey);
          setDragSource({ kind: 'slot', slotKey });
        }}
        onDragOver={(e) => {
          if (!dragSource) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverTarget !== dropKey) setDragOverTarget(dropKey);
        }}
        onDragLeave={() => {
          if (dragOverTarget === dropKey) setDragOverTarget(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          finishDragDrop({ kind: 'slot', slotKey });
        }}
        onDragEnd={() => {
          setDragSource(null);
          setDragOverTarget(null);
        }}
        className={`flex flex-col items-center gap-0.5 rounded-lg p-0.5 transition-all ${
          isDragSource ? 'opacity-45 scale-95' : ''
        } ${
          isDropOver
            ? 'ring-2 ring-[#C8FF29] bg-[#C8FF29]/15 scale-105'
            : dragSource
            ? 'hover:ring-1 hover:ring-white/40'
            : ''
        } ${onDragMove11 ? 'cursor-grab active:cursor-grabbing' : ''}`}
      >
        <div className="w-[4.15rem] sm:w-[4.45rem] xl:w-[4.8rem]">
          <PlayerCard
            player={p}
            size="sm"
            rank={rank}
            slotOvrPenalty={oopPenalty}
            selected={active}
            onClick={() => openPlayerPopup(p.id, undefined, 'actions', slotKey)}
          />
        </div>
        <span
          title={`Slot: ${slotPos} · Card: ${p.position} (${fit}% fit · ${oopPenalty === 0 ? 'Full OVR' : `${oopPenalty} OVR OOP`})`}
          className="px-1.5 py-0.2 rounded bg-[#070B12]/92 border border-white/15 font-mono-tabular text-[9px] font-extrabold uppercase tracking-wider text-slate-100 shadow flex items-center gap-1"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${fitDotClass}`} />
          <span>{slotPos}</span>
          {oopPenalty < 0 && (
            <span className={oopPenalty <= -5 ? 'text-rose-400' : 'text-amber-400'}>
              {oopPenalty}
            </span>
          )}
        </span>
      </div>
    );
  };

  return (
    <div className="pointer-events-auto relative flex-1 min-h-0 flex flex-col overflow-hidden bg-[#060B11] text-white select-none">
      {/* Dark Stadium Night + Angled Perspective Mowed Turf Pitch (1:1 IMG_0050 MY TEAM) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_54%_8%,rgba(34,197,94,0.34),transparent_48%),linear-gradient(180deg,#05080D_0%,#08141E_16%,#0C3B1F_45%,#105629_100%)]"
      />
      <svg
        viewBox="0 0 1200 720"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        {/* Dark Stadium Stands flanking left & right edges */}
        <polygon points="0,0 325,60 140,720 0,720" fill="rgba(5,10,18,0.88)" />
        <polygon points="1200,0 915,60 1090,720 1200,720" fill="rgba(5,10,18,0.88)" />
        {/* Tiered Stadium Stand Ribbing */}
        <g stroke="rgba(148,163,184,0.12)" strokeWidth="2">
          <line x1="0" y1="120" x2="295" y2="85" />
          <line x1="0" y1="220" x2="265" y2="165" />
          <line x1="0" y1="340" x2="230" y2="275" />
          <line x1="1200" y1="120" x2="940" y2="85" />
          <line x1="1200" y1="220" x2="965" y2="165" />
          <line x1="1200" y1="340" x2="998" y2="275" />
        </g>
        {/* Angled Illuminated Turf Surface */}
        <polygon points="325,52 915,52 1140,720 110,720" fill="url(#myTeamTurf)" />
        <defs>
          <linearGradient id="myTeamTurf" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1B6633" stopOpacity="0.92" />
            <stop offset="45%" stopColor="#1E7B3B" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#155A2C" stopOpacity="1" />
          </linearGradient>
        </defs>
        {/* Horizontal Alternating Mowed Grass Stripes */}
        <polygon points="302,118 938,118 962,188 278,188" fill="rgba(255,255,255,0.065)" />
        <polygon points="254,258 986,258 1012,334 228,334" fill="rgba(255,255,255,0.065)" />
        <polygon points="200,418 1040,418 1068,504 172,504" fill="rgba(255,255,255,0.065)" />
        <polygon points="142,592 1098,592 1126,684 114,684" fill="rgba(255,255,255,0.055)" />
        {/* Crisp White Perspective Pitch Lines */}
        <g stroke="rgba(255,255,255,0.38)" strokeWidth="2.5" fill="none">
          <polygon points="338,62 902,62 1110,700 138,700" />
          {/* Halfway line & Center Circle */}
          <line x1="252" y1="265" x2="988" y2="265" />
          <ellipse cx="620" cy="265" rx="112" ry="38" />
          <circle cx="620" cy="265" r="4" fill="rgba(255,255,255,0.55)" stroke="none" />
          {/* Top Penalty Box */}
          <polygon points="482,62 758,62 790,148 450,148" />
          <polygon points="552,62 688,62 698,96 542,96" />
          {/* Bottom Penalty Box */}
          <polygon points="396,508 844,508 898,700 342,700" />
          <polygon points="502,610 738,610 756,700 484,700" />
        </g>
        {/* Subtle Cyan/White Advertising Boards flanking Pitch */}
        <polygon points="325,52 915,52 915,62 325,62" fill="#0B1927" />
        <line x1="330" y1="57" x2="910" y2="57" stroke="#22D3EE" strokeWidth="1.5" strokeOpacity="0.6" />
      </svg>

      {/* Top Bar matching IMG_0050: "< MY TEAM" left + ball / cart / home icons right */}
      <header className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-6 pt-2.5 pb-1 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Menu"
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center text-white cursor-pointer transition-colors shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <h2 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wide text-white leading-none whitespace-nowrap drop-shadow">
            MY TEAM
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            title="Rank Up Points — earn daily in Live Events"
            className="hidden sm:flex h-8 px-2.5 rounded-full bg-black/55 border border-[#1DF59C]/45 items-center gap-1.5 whitespace-nowrap"
          >
            <ArrowUpCircle className="w-3.5 h-3.5 text-[#1DF59C] shrink-0" />
            <span className="font-mono-tabular text-[11px] font-black text-white tabular-nums">
              {(club.rankUpPoints ?? 0).toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onPlayWithClub(teamSize)}
            title={`Play ${teamSize === 11 ? '11v11' : '3v3'} Match`}
            aria-label={`Play ${teamSize === 11 ? '11v11' : '3v3'} Match`}
            className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 border border-white/25 flex items-center justify-center text-white cursor-pointer transition-colors"
          >
            <Play className="w-4 h-4 fill-current ml-0.5" />
          </button>

          <button
            type="button"
            onClick={onOpenPacks}
            title="Open Store / Packs"
            aria-label="Open Store"
            className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 border border-white/25 flex items-center justify-center text-white cursor-pointer transition-colors"
          >
            <ShoppingCart className="w-4 h-4" />
          </button>

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              title="Home"
              aria-label="Home"
              className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 border border-white/25 flex items-center justify-center text-white cursor-pointer transition-colors"
            >
              <Home className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Main Layout: Left Floating Card + Center Angled Pitch + Right Circular Icon Rail */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 px-3 sm:px-5 pb-2 pt-1 overflow-y-auto lg:overflow-hidden">
        {/* LEFT SIDEBAR matching IMG_0050 exact card stack */}
        <aside className="w-full lg:w-[13.5rem] xl:w-[14.25rem] shrink-0 flex flex-col justify-start lg:justify-center gap-0 z-20">
          <div className="rounded-lg overflow-hidden bg-[#0D1119]/92 border border-white/15 shadow-[0_14px_34px_rgba(0,0,0,0.65)] backdrop-blur-md">
            {/* Dark Lineup Dropdown Header */}
            <div className="flex items-center justify-between gap-1 px-2.5 py-2 bg-[#161C27]/95 border-b border-white/10">
              <button
                type="button"
                onClick={() => onChangeTeamSize?.(teamSize === 11 ? 3 : 11)}
                title="Switch between 11v11 Full XI and 3v3 Street"
                className="flex-1 flex items-center justify-between text-left text-xs font-display font-black uppercase tracking-wider text-white cursor-pointer hover:text-[#C8FF29]"
              >
                <span>{teamSize === 11 ? 'XI · 11v11' : '3v3 STREET'}</span>
                <span className="text-[10px] text-slate-300 font-mono-tabular">▾</span>
              </button>
            </div>

            {/* Club Crest + Pointed Red/Gold OVR Shield */}
            <div className="px-3 py-3 flex items-center justify-around gap-2 border-b border-white/10">
              <div className="flex flex-col items-center">
                <ClubCrest clubName={captain.clubName} tier={captain.tier} size="lg" />
              </div>

              <div
                style={{
                  clipPath: 'polygon(50% 0%, 95% 10%, 95% 74%, 50% 100%, 5% 74%, 5% 10%)',
                }}
                className="w-[4.2rem] h-[4.9rem] bg-gradient-to-b from-[#FDE68A] via-[#E11D48] to-[#7F1D1D] p-[2px] shadow-[0_10px_22px_rgba(225,29,72,0.4)] flex items-center justify-center shrink-0"
              >
                <div
                  style={{
                    clipPath: 'polygon(50% 0%, 95% 10%, 95% 74%, 50% 100%, 5% 74%, 5% 10%)',
                  }}
                  className="w-full h-full bg-gradient-to-b from-[#DC2626] via-[#991B1B] to-[#3B0808] flex flex-col items-center justify-center"
                >
                  <span className="text-[9px] font-extrabold uppercase tracking-widest text-white/90">
                    OVR
                  </span>
                  <span className="font-display text-3xl font-black text-white leading-none tabular-nums drop-shadow">
                    {squadOvr}
                  </span>
                </div>
              </div>
            </div>

            {/* Formation + Gems/Wins + 3 Tiny Tier Badges */}
            <div className="px-3 py-2.5 flex flex-col items-center gap-1.5 border-b border-white/10">
              <span className="text-xs font-display font-black uppercase tracking-wider text-white">
                {teamSize === 11 ? formationDef.shortLabel : '3-1 ATK'}
              </span>
              <span className="font-mono-tabular text-[11px] font-bold text-[#F5D27A] tabular-nums">
                {club.matchesWon} W · {club.gems.toLocaleString()}
              </span>
              <div className="flex items-center justify-center gap-2 mt-1">
                <div className="w-9 h-10 rounded bg-[#221C10] border border-[#F5D27A]/55 flex flex-col items-center justify-center">
                  <span className="text-[7px] font-extrabold text-[#FFE28A]">ICON</span>
                  <span className="font-mono-tabular text-[11px] font-black text-white leading-none mt-0.5">
                    {tierCounts.icon}
                  </span>
                </div>
                <div className="w-9 h-10 rounded bg-[#211022] border border-[#FF4D8D]/55 flex flex-col items-center justify-center">
                  <span className="text-[7px] font-extrabold text-[#FF6BA3]">HERO</span>
                  <span className="font-mono-tabular text-[11px] font-black text-white leading-none mt-0.5">
                    {tierCounts.hero}
                  </span>
                </div>
                <div className="w-9 h-10 rounded bg-[#111926] border border-[#C8FF29]/45 flex flex-col items-center justify-center">
                  <span className="text-[7px] font-extrabold text-[#C8FF29]">GOLD</span>
                  <span className="font-mono-tabular text-[11px] font-black text-white leading-none mt-0.5">
                    {tierCounts.cTier}
                  </span>
                </div>
              </div>
            </div>

            {/* 3 Stacked Rectangular Action Buttons matching IMG_0050 */}
            <div className="flex flex-col divide-y divide-white/10">
              <button
                type="button"
                onClick={handleAutoBuildClick}
                className={`h-10 px-3 text-left font-display text-sm font-black uppercase tracking-wider flex items-center gap-2.5 cursor-pointer transition-colors ${
                  autoBuiltFlash
                    ? 'bg-[#00E072] text-[#04140C]'
                    : 'bg-[#121823]/95 hover:bg-[#1C2638] text-white'
                }`}
              >
                {autoBuiltFlash ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : (
                  <RefreshCw className="w-4 h-4 text-slate-300 shrink-0" />
                )}
                <span>{autoBuiltFlash ? 'BEST XI BUILT' : 'AUTO BUILD'}</span>
              </button>

              <button
                type="button"
                onClick={() => setReservesOpen(true)}
                className="h-10 px-3 bg-[#121823]/95 hover:bg-[#1C2638] text-white font-display text-sm font-black uppercase tracking-wider flex items-center justify-between gap-2 cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-slate-300 shrink-0" />
                  RESERVES
                </span>
                <span className="font-mono-tabular text-[10px] text-slate-400">
                  {club.ownedIds.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTeamEditOpen(true)}
                className="h-10 px-3 bg-[#121823]/95 hover:bg-[#1C2638] text-white font-display text-sm font-black uppercase tracking-wider flex items-center gap-2.5 cursor-pointer transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4 text-slate-300 shrink-0" />
                <span>TEAM EDITING</span>
              </button>
            </div>
          </div>
        </aside>

        {/* CENTER LIVE STADIUM PITCH + BOTTOM SUBS ROW */}
        <section className="flex-1 min-h-0 flex flex-col justify-between gap-1.5">
          {teamSize === 11 ? (
            <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1 sm:gap-1.5 overflow-y-auto py-0.5">
              {([0, 1, 2, 3, 4] as const).map((rowIdx) => {
                const rowSlots = formationDef.slots
                  .filter((s) => s.uiRow === rowIdx)
                  .sort((a, b) => a.kickoffXFrac - b.kickoffXFrac);
                if (rowSlots.length === 0) return null;
                return (
                  <div
                    key={rowIdx}
                    className="flex items-start justify-center gap-3 sm:gap-6 lg:gap-9"
                  >
                    {rowSlots.map((slot) => renderPitchCard11(slot.key, slot.position))}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 sm:gap-4 py-1">
              <div className="flex items-start justify-center gap-6 sm:gap-14 lg:gap-20">
                {renderPitchCard('winger', 'LW')}
                {renderPitchCard('forward', 'ST')}
              </div>
              <div className="flex items-center justify-center">
                {renderPitchCard('midfielder', 'CAM')}
              </div>
              <div className="flex items-center justify-center">
                {renderPitchCard('goalkeeper', 'GK')}
              </div>
            </div>
          )}

          {/* Bottom Substitutes Bench Row */}
          <div className="shrink-0 flex flex-col items-center gap-0.5 pb-0.5">
            <div className="w-full flex items-center justify-center gap-1.5 sm:gap-2 overflow-x-auto">
              {(teamSize === 11 ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4]).map((idx) => {
                const reserve = benchReserves[idx];
                const subDropKey = `sub:${idx}`;
                const isSubSource = dragSource?.kind === 'sub' && dragSource.subIdx === idx;
                const isSubDropOver = dragOverTarget === subDropKey && !isSubSource;

                if (reserve) {
                  const resOvr = getEffectivePlayerOvr(club, reserve.id);
                  const resRank = getPlayerRank(club, reserve.id);
                  return (
                    <button
                      key={`${reserve.id}-${idx}`}
                      type="button"
                      draggable={teamSize === 11 && Boolean(onDragMove11)}
                      onDragStart={(e) => {
                        if (teamSize !== 11 || !onDragMove11) return;
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', `sub:${idx}`);
                        setDragSource({ kind: 'sub', subIdx: idx });
                      }}
                      onDragOver={(e) => {
                        if (teamSize !== 11 || !dragSource) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverTarget !== subDropKey) setDragOverTarget(subDropKey);
                      }}
                      onDragLeave={() => {
                        if (dragOverTarget === subDropKey) setDragOverTarget(null);
                      }}
                      onDrop={(e) => {
                        if (teamSize !== 11) return;
                        e.preventDefault();
                        finishDragDrop({ kind: 'sub', subIdx: idx });
                      }}
                      onDragEnd={() => {
                        setDragSource(null);
                        setDragOverTarget(null);
                      }}
                      onClick={() => openPlayerPopup(reserve.id, undefined, 'actions')}
                      title={`Drag onto XI to sub in, or click to Rank Up: ${reserve.name} (${resOvr} ${reserve.position})`}
                      className={`w-[3.7rem] sm:w-[4.5rem] h-12 sm:h-13 rounded-md bg-[#0B111A]/90 border px-1.5 py-1 flex flex-col items-center justify-between text-center shrink-0 transition-all ${
                        isSubSource
                          ? 'opacity-45 scale-95 border-white/20'
                          : isSubDropOver
                          ? 'border-[#C8FF29] ring-2 ring-[#C8FF29] scale-105'
                          : 'border-[#F5D27A]/45 hover:border-[#C8FF29]'
                      } ${teamSize === 11 && onDragMove11 ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
                    >
                      <div className="flex items-center justify-between w-full text-[9px] font-mono-tabular font-extrabold">
                        <span className="text-[#C8FF29]">{resOvr}</span>
                        <span className="text-slate-300">
                          {resRank > 0 ? `R${resRank}` : reserve.position}
                        </span>
                      </div>
                      <span className="font-display text-[11px] font-bold uppercase text-white truncate w-full leading-tight">
                        {reserve.shirtName}
                      </span>
                    </button>
                  );
                }
                return (
                  <button
                    key={`empty-${idx}`}
                    type="button"
                    onDragOver={(e) => {
                      if (teamSize !== 11 || !dragSource) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverTarget !== subDropKey) setDragOverTarget(subDropKey);
                    }}
                    onDragLeave={() => {
                      if (dragOverTarget === subDropKey) setDragOverTarget(null);
                    }}
                    onDrop={(e) => {
                      if (teamSize !== 11) return;
                      e.preventDefault();
                      finishDragDrop({ kind: 'sub', subIdx: idx });
                    }}
                    onClick={onOpenPacks}
                    title="Empty Sub Slot — Drag a player here or open Packs to sign more"
                    className={`w-[3.7rem] sm:w-[4.5rem] h-12 sm:h-13 rounded-md bg-[#111722]/70 border border-white/15 flex items-center justify-center text-[9px] font-mono-tabular uppercase shrink-0 cursor-pointer ${
                      isSubDropOver
                        ? 'border-[#C8FF29] ring-2 ring-[#C8FF29] text-[#C8FF29]'
                        : 'hover:border-white/35 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>SUB {idx + 1}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* RIGHT FLOATING CIRCULAR ACTION PILLS matching IMG_0050 */}
        <div className="hidden lg:flex flex-col items-center justify-center gap-3 shrink-0 pr-1 z-20">
          <button
            type="button"
            onClick={() => onPlayWithClub(teamSize)}
            title={`Play ${teamSize === 11 ? '11v11' : '3v3'}`}
            className="w-11 h-11 rounded-full bg-white text-[#0B111C] hover:scale-110 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.55)] cursor-pointer transition-transform"
          >
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </button>

          <button
            type="button"
            onClick={() => setSkillModalOpen(true)}
            title={`Equipped Skill: ${equippedSkillDef.name}`}
            className="w-11 h-11 rounded-full bg-white text-[#0B111C] hover:scale-110 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.55)] cursor-pointer transition-transform"
          >
            <Sparkles className="w-5 h-5 text-[#0F172A]" />
          </button>

          <button
            type="button"
            onClick={() => setTeamEditOpen(true)}
            title="Formations & Team Jersey"
            className="w-11 h-11 rounded-full bg-white text-[#0B111C] hover:scale-110 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.55)] cursor-pointer transition-transform"
          >
            <Shirt className="w-5 h-5 text-[#0F172A]" />
          </button>
        </div>
      </div>

      {/* TEAM EDITING POPOVER MODAL (Formation + Kit Color + Lineup Size) */}
      {teamEditOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0D131F] border border-white/15 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#080D15] border-b border-white/10">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#F5D27A]" />
                <h3 className="font-display text-xl font-black uppercase text-white">
                  TEAM EDITING
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTeamEditOpen(false)}
                aria-label="Close Team Editing"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              {/* 11v11 vs 3v3 Mode */}
              <div>
                <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-slate-400 mb-2">
                  Match Squad Mode
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {([11, 3] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => onChangeTeamSize?.(sz)}
                      className={`py-2 rounded-lg text-xs font-display font-black uppercase tracking-wider cursor-pointer transition-colors ${
                        teamSize === sz
                          ? 'bg-[#C8FF29] text-[#050B12]'
                          : 'bg-[#161F30] text-slate-200 border border-white/10 hover:border-white/30'
                      }`}
                    >
                      {sz === 11 ? '11v11 FULL XI' : '3v3 STREET'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Formation Picker */}
              {teamSize === 11 && (
                <div>
                  <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-widest text-slate-400 mb-2">
                    <span>Formation</span>
                    <span className="text-[#C8FF29] font-bold">{formationDef.shortLabel}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {FORMATION_11_LIST.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onChangeFormation11?.(f.id)}
                        className={`py-2 px-2 rounded-lg text-xs font-mono-tabular font-extrabold uppercase cursor-pointer transition-colors ${
                          formationId === f.id
                            ? 'bg-[#38BDF8] text-[#050B12]'
                            : 'bg-[#161F30] text-slate-300 hover:text-white border border-white/10'
                        }`}
                      >
                        {f.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Team Jersey Color Picker */}
              <div>
                <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-widest text-slate-400 mb-2">
                  <span>Team Jersey</span>
                  <span className="text-white font-bold">{activeKit.name}</span>
                </div>
                <div className="grid grid-cols-8 gap-2">
                  {TEAM_KIT_PRESETS.map((kit) => {
                    const isSelected = activeKit.id === kit.id;
                    return (
                      <button
                        key={kit.id}
                        type="button"
                        onClick={() => onChangeTeamKit?.(kit.id)}
                        title={`${kit.name} Kit`}
                        aria-label={`Select ${kit.name} kit`}
                        style={{
                          background: `linear-gradient(135deg, ${kit.jerseyPrimary} 58%, ${kit.jerseySecondary} 58%)`,
                        }}
                        className={`h-8 rounded-md border flex items-center justify-center cursor-pointer transition-transform ${
                          isSelected
                            ? 'ring-2 ring-[#C8FF29] border-white scale-110'
                            : 'border-white/25 hover:scale-105 opacity-85 hover:opacity-100'
                        }`}
                      >
                        {isSelected && (
                          <span className="w-2.5 h-2.5 rounded-full bg-[#C8FF29] ring-1 ring-[#050B12]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Equipped Skill Shortcut */}
              <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
                <div className="text-xs text-slate-300">
                  Skill Move:{' '}
                  <span className="text-white font-bold">{equippedSkillDef.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTeamEditOpen(false);
                    setSkillModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#1C2A40] border border-[#C8FF29]/45 text-[#C8FF29] text-xs font-bold uppercase cursor-pointer"
                >
                  Change Skill
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
                  SWAPPING:{' '}
                  {teamSize === 11
                    ? `${activeSlot11Meta.position} (${formationDef.shortLabel})`
                    : `${SLOT_META[selectedSlot].label} (${SLOT_META[selectedSlot].short})`}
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
                {teamSize === 11
                  ? formationDef.slots.map((slot) => {
                      const current = PLAYERS[lineup11[slot.key]];
                      const active = selectedSlot11 === slot.key;
                      return (
                        <button
                          key={slot.key}
                          type="button"
                          onClick={() => openSlotPicker11(slot.key)}
                          className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wide flex items-center gap-1 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#C8FF29] text-[#07090E]'
                              : 'bg-[#131C2E] text-slate-300 hover:text-white border border-white/10'
                          }`}
                        >
                          <span>{slot.position}:</span>
                          <span className="truncate max-w-[68px]">{current?.shirtName}</span>
                        </button>
                      );
                    })
                  : (['forward', 'winger', 'midfielder', 'goalkeeper'] as (keyof ClubState['activeLineup'])[]).map(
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
              <div className="relative w-full lg:w-64 shrink-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search player, pos, club..."
                  className="w-full min-h-[38px] pl-9 pr-3 rounded-lg bg-[#131C2E] border border-white/12 focus:border-[#C8FF29] outline-none text-xs text-white placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Filter Pills + All 15 FC Mobile Positions */}
            <div className="px-4 sm:px-6 py-2.5 border-b border-white/8 flex flex-col gap-2 bg-[#090F18]">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['owned', `My Owned (${club.ownedIds.length})`],
                    ['all', `All Pool (${PACK_POOL_IDS.length})`],
                    ['icon', 'A-Tier ICON (122–124)'],
                    ['hero', 'B-Tier Hero (119–121)'],
                    ['gold', 'High C-Tier (116–118)'],
                    ['c_tier', 'Base C-Tier (114–115)'],
                  ] as [FilterMode, string][]
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setFilter(val)}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wide cursor-pointer transition-colors ${
                      filter === val
                        ? 'bg-[#38BDF8] text-[#07090E]'
                        : 'bg-[#121A2A] border border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}

                <div className="h-4 w-px bg-white/15 mx-1" />

                {(['ALL', 'ATT', 'MID', 'DEF', 'GK'] as const).map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => {
                      setPosGroupFilter(grp);
                      setExactPosFilter('ALL');
                      if (grp !== 'GK' && filter === 'gk') setFilter('owned');
                    }}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-mono-tabular font-extrabold uppercase cursor-pointer transition-colors ${
                      posGroupFilter === grp && exactPosFilter === 'ALL'
                        ? 'bg-[#C8FF29] text-[#07090E]'
                        : 'bg-[#121A2A] border border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {grp}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {ALL_FC_MOBILE_POSITIONS.map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => {
                      setExactPosFilter((prev) => (prev === pos ? 'ALL' : pos));
                      setPosGroupFilter('ALL');
                      if (pos !== 'GK' && filter === 'gk') setFilter('owned');
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono-tabular font-extrabold uppercase cursor-pointer transition-colors ${
                      exactPosFilter === pos
                        ? 'bg-[#00E072] text-[#05120B]'
                        : 'bg-white/5 hover:bg-white/12 text-slate-300 border border-white/10'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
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
        const inspectedSlotPos = inspectedSlot11
          ? (formationDef.slots.find((s) => s.key === inspectedSlot11)?.position ?? player.position)
          : inspectedSlot
          ? (SLOT_META[inspectedSlot].short as PlayerPosition)
          : null;
        const slotPenalty = inspectedSlotPos
          ? getPositionOvrPenalty(player.position, inspectedSlotPos)
          : 0;
        const effectiveSlotOvr = inspectedSlotPos
          ? getEffectiveSlotOvr(curOvr, player.position, inspectedSlotPos)
          : curOvr;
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
                    {inspectedSlotPos ?? player.position}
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
                        slotOvrPenalty={slotPenalty}
                        inLineup={inLineup}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-7 flex flex-col gap-3">
                    <div>
                      <div className="text-[11px] font-mono-tabular uppercase tracking-widest text-slate-400">
                        {player.clubName} · {player.nationality} · Natural {player.position}
                      </div>
                      <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                        <span
                          className={`font-display text-4xl font-black tabular-nums leading-none ${
                            slotPenalty < 0 ? 'text-amber-400' : 'text-[#10B981]'
                          }`}
                        >
                          {effectiveSlotOvr} OVR
                        </span>
                        {slotPenalty < 0 && (
                          <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 font-mono-tabular text-[11px] font-bold text-rose-200">
                            {slotPenalty} OVR ({player.position} in {inspectedSlotPos})
                          </span>
                        )}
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

                      {inspectedSlot11 ? (
                        <button
                          type="button"
                          onClick={() => {
                            const s11 = inspectedSlot11;
                            setInspectedPlayerId(null);
                            openSlotPicker11(s11);
                          }}
                          className="min-h-[42px] w-full px-4 py-2 rounded-xl bg-[#131E30] hover:bg-[#1B2A42] border border-white/15 text-white font-display text-base font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4 text-[#38BDF8]" />
                          <span>
                            Swap Player in {formationDef.slots.find((s) => s.key === inspectedSlot11)?.position ?? 'Slot'}
                          </span>
                        </button>
                      ) : inspectedSlot ? (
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
                              : teamSize === 11
                              ? `Put in ${activeSlot11Meta.position} Slot`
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

      {/* EQUIPPED SKILL MOVES MODAL */}
      {skillModalOpen && (
        <div
          onClick={() => setSkillModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0A141E] p-5 shadow-2xl flex flex-col gap-4 max-h-[88dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-white/12 pb-3">
              <div>
                <h3 className="font-display text-2xl font-black uppercase tracking-wide text-white">
                  Club Skill Moves
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Choose which skill triggers when you swipe the Skill button in a match.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSkillModalOpen(false)}
                aria-label="Close Skill Moves"
                className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SKILL_MOVES_CATALOG.map((skill) => {
                const owned = ownedSkillMoves.includes(skill.id);
                const equipped = equippedSkillMove === skill.id;
                return (
                  <div
                    key={skill.id}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                      equipped
                        ? 'bg-[#0C261A] border-[#00E072] shadow-lg'
                        : owned
                        ? 'bg-[#101A26] border-white/15'
                        : 'bg-[#0A0F17] border-white/10 opacity-85'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-black uppercase text-white">
                        {skill.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-mono-tabular text-[10px] font-black uppercase ${
                          equipped
                            ? 'bg-[#00E072] text-[#04140B]'
                            : skill.isFree
                            ? 'bg-[#38BDF8]/20 text-[#7DD3FC]'
                            : owned
                            ? 'bg-white/10 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-200'
                        }`}
                      >
                        {equipped
                          ? 'EQUIPPED'
                          : skill.isFree
                          ? 'FREE BASE'
                          : owned
                          ? 'OWNED'
                          : `${skill.costGems.toLocaleString()} GEMS`}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 leading-snug">
                      {skill.description}
                    </p>

                    {owned ? (
                      <button
                        type="button"
                        disabled={equipped}
                        onClick={() => onEquipSkillMove?.(skill.id)}
                        className={`min-h-[38px] w-full px-3 py-1.5 rounded-lg font-display text-sm font-black uppercase tracking-wider cursor-pointer transition-colors ${
                          equipped
                            ? 'bg-[#00E072]/20 text-[#00E072] border border-[#00E072]/50 cursor-default'
                            : 'bg-white/12 hover:bg-[#00E072] hover:text-[#04140B] text-white'
                        }`}
                      >
                        {equipped ? 'Active in Match' : 'Equip Skill'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSkillModalOpen(false);
                          onOpenSkillStore?.();
                        }}
                        className="min-h-[38px] w-full px-3 py-1.5 rounded-lg bg-[#C8FF29]/20 hover:bg-[#C8FF29]/30 border border-[#C8FF29]/50 text-[#C8FF29] font-display text-sm font-black uppercase tracking-wider cursor-pointer"
                      >
                        Unlock in Store ({skill.costGems.toLocaleString()} Gems)
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
