import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Home,
  Lock,
  Pause,
  Play,
  Rewind,
  RotateCcw,
  SkipForward,
  Star,
} from 'lucide-react';
import { getAcademyMissionByDrill } from '../game/academyStore';
import { getSkillMoveDef } from '../game/clubStore';
import { VsAttackOutcomeSummary } from '../game/divisionRivalsStore';
import { getPositionOvrPenalty } from '../game/formations';
import { HUDState, PlayerId, PracticeDrill } from '../game/types';
import { MobileControls, TouchActionKind } from './MobileControls';
import { PlayerCard } from './PlayerCard';

interface MatchHUDProps {
  hud: HUDState;
  touchEnabled: boolean;
  playerRanks?: Record<PlayerId, number>;
  lastMatchReward: number | null;
  lastMatchRankPoints?: number | null;
  lastSkillReward?: { rankUpPoints: number; gems: number; shards: number } | null;
  lastVsAttackOutcome?: VsAttackOutcomeSummary | null;
  homeTeamLabel: string;
  onTogglePause: () => void;
  onSelectPracticeDrill: (drill: PracticeDrill) => void;
  onResetDrill: () => void;
  onRestartMatch: () => void;
  onExitToMenu: () => void;
  onJoystickMove: (nx: number, ny: number) => void;
  onTouchAction: (action: TouchActionKind, phase: 'start' | 'end') => void;
  onSwitchStar: () => void;
  onSkipReplay: () => void;
  onSetReplaySpeed?: (speed: 0.25 | 0.5 | 1) => void;
  onToggleReplayPause?: () => void;
  onRewindReplay?: () => void;
  onScrubReplay?: (progress: number) => void;
  onSelectReplayAngle?: (mode: 'auto' | 'orbit' | 'zoom' | 'ball') => void;
  onSkipWalkout?: () => void;
  onMakeSubstitution?: (outId: PlayerId, inId: PlayerId, resumeMatch?: boolean) => void;
  onDismissSubPrompt?: () => void;
  defaultShowHints?: boolean;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const MatchHUD: React.FC<MatchHUDProps> = ({
  hud,
  touchEnabled,
  playerRanks,
  lastMatchReward,
  lastMatchRankPoints = null,
  lastSkillReward = null,
  lastVsAttackOutcome,
  homeTeamLabel,
  onTogglePause,
  onSelectPracticeDrill,
  onResetDrill,
  onRestartMatch,
  onExitToMenu,
  onJoystickMove,
  onTouchAction,
  onSwitchStar,
  onSkipReplay,
  onSetReplaySpeed,
  onToggleReplayPause,
  onRewindReplay,
  onScrubReplay,
  onSelectReplayAngle,
  onSkipWalkout,
  onMakeSubstitution,
  onDismissSubPrompt,
  defaultShowHints = true,
}) => {
  const [showHints, setShowHints] = useState(defaultShowHints);
  const [subDrawerOpen, setSubDrawerOpen] = useState(false);
  const [selectedSubOutId, setSelectedSubOutId] = useState<PlayerId | null>(null);
  const [selectedSubInId, setSelectedSubInId] = useState<PlayerId | null>(null);

  const subState = hud.substitution;
  const subCanMake = Boolean(
    subState && subState.subsUsed < subState.maxSubs && subState.bench.length > 0,
  );
  const subAllLineup = subState
    ? [...subState.activeOutfield, ...(subState.activeGk ? [subState.activeGk] : [])]
    : [];
  const subModalVisible = Boolean(
    subState &&
      !hud.fullTime &&
      (subState.postGoalPromptActive || (hud.paused && subDrawerOpen)),
  );

  useEffect(() => {
    setShowHints(defaultShowHints);
  }, [defaultShowHints]);

  useEffect(() => {
    if (!hud.paused) {
      setSubDrawerOpen(false);
    }
  }, [hud.paused]);

  useEffect(() => {
    if (!subModalVisible || !subState) return;
    const allPlayers = [
      ...subState.activeOutfield,
      ...(subState.activeGk ? [subState.activeGk] : []),
    ];
    if (!selectedSubOutId || !allPlayers.some((p) => p.id === selectedSubOutId)) {
      const outfield = subState.activeOutfield;
      const sorted = [...(outfield.length > 0 ? outfield : allPlayers)].sort(
        (a, b) => a.stamina - b.stamina,
      );
      setSelectedSubOutId(sorted[0]?.id ?? null);
    }
    if (!selectedSubInId || !subState.bench.some((p) => p.id === selectedSubInId)) {
      const sortedBench = [...subState.bench].sort((a, b) => b.ovr - a.ovr);
      setSelectedSubInId(sortedBench[0]?.id ?? null);
    }
  }, [subModalVisible, subState, selectedSubOutId, selectedSubInId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') setShowHints((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const totalPoss = Math.max(1, hud.stats.homePossessionFrames + hud.stats.awayPossessionFrames);
  const homePossPct = Math.round((hud.stats.homePossessionFrames / totalPoss) * 100);
  const awayPossPct = 100 - homePossPct;

  const sg = hud.mode === 'practice' ? hud.skillGame : null;
  const academyMission = sg ? getAcademyMissionByDrill(sg.drill) : undefined;
  const swipe = sg?.swipe;
  const nextSkillOrder: PracticeDrill[] = [
    'passing',
    'penalty',
    'dribbling',
    'freekick',
    'finesse',
    'power_shot',
    'skills',
    'counter',
  ];
  const nextSkillDrill: PracticeDrill = sg
    ? nextSkillOrder[(nextSkillOrder.indexOf(sg.drill) + 1 + nextSkillOrder.length) % nextSkillOrder.length] || 'freekick'
    : 'freekick';
  const penaltySavePhase =
    sg?.drill === 'penalty' && (sg.penaltyPhase === 'save_ready' || sg.penaltyPhase === 'save_flight');

  const swipePathD =
    swipe && swipe.points.length >= 2
      ? swipe.points
          .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${(pt.x * 100).toFixed(2)} ${(pt.y * 100).toFixed(2)}`)
          .join(' ')
      : '';
  const swipeLastPt = swipe && swipe.points.length > 0 ? swipe.points[swipe.points.length - 1] : null;
  const swipeFirstPt = swipe && swipe.points.length > 0 ? swipe.points[0] : null;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5 sm:p-3.5 lg:p-4">
      {/* Live SVG Swipe Curve Tracer Overlay (Free Kick Spin & Penalty Kick/Save Swipe) */}
      {swipe?.active && swipeFirstPt && swipeLastPt && (
        <div className="fixed inset-0 z-[22] pointer-events-none">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            {swipePathD && (
              <>
                <path
                  d={swipePathD}
                  fill="none"
                  stroke={swipe.mode === 'dive' ? '#38BDF8' : '#00E072'}
                  strokeWidth="1.45"
                  strokeOpacity="0.34"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={swipePathD}
                  fill="none"
                  stroke={swipe.mode === 'dive' ? '#7DD3FC' : '#C8FF29'}
                  strokeWidth="0.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}
            <circle
              cx={swipeFirstPt.x * 100}
              cy={swipeFirstPt.y * 100}
              r="0.85"
              fill="#FFFFFF"
              fillOpacity="0.85"
            />
            <circle
              cx={swipeLastPt.x * 100}
              cy={swipeLastPt.y * 100}
              r="1.15"
              fill={swipe.mode === 'dive' ? '#38BDF8' : '#C8FF29'}
            />
          </svg>
          <div
            style={{
              left: `${Math.min(82, Math.max(18, swipeLastPt.x * 100))}%`,
              top: `${Math.min(78, Math.max(15, swipeLastPt.y * 100 - 7))}%`,
              transform: 'translate(-50%, -100%)',
            }}
            className="absolute px-3 py-1.5 rounded-lg bg-[#070B14]/92 border border-[#C8FF29]/70 font-mono-tabular text-[11px] font-black uppercase tracking-wider text-white whitespace-nowrap shadow-xl"
          >
            {swipe.mode === 'dive' ? (
              <span className="text-[#38BDF8]">SWIPE TO DIVE</span>
            ) : swipe.powerPct > 10 ? (
              <span>
                PWR <strong className="text-[#C8FF29]">{swipe.powerPct}%</strong> · CURVE{' '}
                <strong className="text-[#F5B82E]">
                  {swipe.curveDeg}° {swipe.spinDir < 0 ? '← L' : swipe.spinDir > 0 ? 'R →' : '·'}
                </strong>
              </span>
            ) : (
              <span className="text-slate-300">SWIPE UP WITH SPIN</span>
            )}
          </div>
        </div>
      )}
      {/* FC Mobile-Style SL 27 Broadcast Replay Stinger Wipe */}
      {hud.replay?.active && hud.replay.introProgress < 0.99 && (() => {
        const p = hud.replay.introProgress;
        const wipeIn = Math.min(1, p / 0.34);
        const wipeOut = p > 0.64 ? Math.min(1, (p - 0.64) / 0.35) : 0;
        const curtainOpacity = wipeIn * (1 - wipeOut);
        const slideOffset = p < 0.5 ? (1 - wipeIn) * -105 : wipeOut * 110;
        const crestScale = 0.82 + wipeIn * 0.22 + wipeOut * 0.14;
        const isFoul = hud.replay.triggerKind === 'foul';
        const isRed =
          hud.replay.cardEvent?.card === 'red' ||
          hud.replay.cardEvent?.card === 'second_yellow_red';
        const isYellow = hud.replay.cardEvent?.card === 'yellow';
        const accentHex = isRed ? '#EF4444' : isYellow ? '#F5B82E' : '#C8FF29';
        return (
          <div
            aria-hidden="true"
            style={{ opacity: curtainOpacity }}
            className="fixed inset-0 z-[28] pointer-events-none overflow-hidden flex items-center justify-center bg-[#060911]/88"
          >
            {/* Sweeping diagonal broadcast shutters */}
            <div
              style={{
                transform: `translateX(${slideOffset}%) skewX(-18deg)`,
                borderColor: accentHex,
              }}
              className="absolute inset-y-0 -left-1/4 w-[150%] bg-gradient-to-r from-[#060911] via-[#0F1B2E] to-[#060911] border-y-4 opacity-95"
            />
            <div
              style={{
                transform: `translateX(${slideOffset * 1.35}%) skewX(-18deg)`,
                backgroundColor: accentHex,
              }}
              className="absolute inset-y-0 left-1/3 w-3 opacity-85"
            />
            <div
              style={{
                transform: `translateX(${slideOffset * -1.15}%) skewX(-18deg)`,
                backgroundColor: accentHex,
              }}
              className="absolute inset-y-0 right-1/3 w-1.5 opacity-60"
            />

            {/* Metallic SL 27 Shield Crest */}
            <div
              style={{ transform: `scale(${crestScale})` }}
              className="relative flex flex-col items-center text-center px-8 py-6"
            >
              <div className="flex items-center gap-3 px-6 py-3 rounded-2xl bg-[#0B1220]/95 border-2 border-white/20 shadow-[0_0_60px_rgba(200,255,41,0.32)]">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-5xl sm:text-7xl font-black italic tracking-tighter text-white leading-none">
                    SL
                  </span>
                  <span
                    style={{ backgroundColor: accentHex }}
                    className="px-2.5 py-0.5 rounded-lg text-[#060911] font-display text-3xl sm:text-5xl font-black italic tracking-tight leading-none"
                  >
                    27
                  </span>
                </div>
                {isFoul && (isRed || isYellow) && (
                  <div
                    className={`w-6 h-9 rounded-md border-2 border-white/80 shadow-lg ${
                      isRed ? 'bg-[#EF4444]' : 'bg-[#F5B82E]'
                    }`}
                  />
                )}
              </div>
              <div
                style={{ color: accentHex }}
                className="mt-3 font-mono-tabular text-xs sm:text-sm font-black uppercase tracking-[0.35em]"
              >
                {isFoul
                  ? hud.replay.cardEvent?.penaltyKick
                    ? 'VAR · PENALTY & CARD CHECK'
                    : 'VAR · FOUL REVIEW'
                  : 'INSTANT REPLAY'}
              </div>
              <div className="mt-1 font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wider text-white">
                {hud.replay.headline}
              </div>
            </div>
          </div>
        );
      })()}

      {/* VS Attack Instant Fade-to-Black Transition Curtain (sits under z-30 Top Bar so 90s clock & ticker stay visible) */}
      {hud.mode === 'vs_attack' && (hud.vsAttack?.fadeAlpha ?? 0) > 0.01 && (
        <div
          aria-hidden="true"
          style={{ opacity: hud.vsAttack?.fadeAlpha ?? 0 }}
          className="fixed inset-0 z-[25] bg-black pointer-events-none flex items-center justify-center"
        >
          {hud.vsAttack?.outcomeText && (hud.vsAttack?.fadeAlpha ?? 0) > 0.35 && (
            <div className="text-center px-6">
              <div
                className={`font-display text-4xl sm:text-6xl font-black uppercase tracking-tight ${
                  hud.vsAttack.outcomeText.includes('GOAL')
                    ? 'text-[#C8FF29]'
                    : hud.vsAttack.outcomeText.includes('SAVED')
                    ? 'text-[#38BDF8]'
                    : 'text-white'
                }`}
              >
                {hud.vsAttack.outcomeText}
              </div>
              <div className="mt-1 font-mono-tabular text-xs font-bold uppercase tracking-widest text-slate-400">
                LOADING NEXT CHANCE...
              </div>
            </div>
          )}
        </div>
      )}

      {/* TOP BAR: Row 1 (Scorebug + Controls), Row 2 (Practice / VS Attack Chance Bar + Touch Power Meter) */}
      <div className="relative z-30 flex flex-col gap-2 w-full">
        <div className="flex items-center justify-between gap-2 w-full">
          {/* EA SPORTS FC Mobile 26 Broadcast Scorebug */}
          <div className="pointer-events-auto flex items-stretch overflow-hidden bg-[#050B10]/94 border border-white/15 shadow-[0_8px_24px_rgba(0,0,0,0.6)] shrink-0">
            {hud.mode === 'vs_attack' ? (
              <>
                <div className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-gradient-to-r from-[#1DF59C] to-[#10B981] text-[#03120B] font-display text-xs sm:text-sm font-black italic uppercase tracking-wider whitespace-nowrap flex items-center">
                  VS ATK
                </div>
                <div className="px-2 sm:px-3 py-1.5 sm:py-2 bg-[#07141E] flex items-center gap-1.5">
                  <span className="w-1 h-4 bg-[#1DF59C]" />
                  <span className="font-display text-sm sm:text-base font-black italic tracking-wide text-white uppercase whitespace-nowrap">
                    YOU
                  </span>
                </div>
                <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 bg-[#04080E] font-display text-base sm:text-xl font-black text-[#1DF59C] tabular-nums">
                  {hud.homeScore}
                </div>
                <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 bg-[#04080E] font-display text-base sm:text-xl font-black text-white tabular-nums border-l border-white/10">
                  {hud.awayScore}
                </div>
                <div className="px-2 sm:px-3 py-1.5 sm:py-2 bg-[#1D0F16] flex items-center gap-1.5">
                  <span className="font-display text-sm sm:text-base font-extrabold tracking-wide text-white uppercase max-w-[96px] truncate">
                    {hud.vsAttack?.opponentName || 'OPP'}
                  </span>
                  <span className="w-1 h-4 rounded-sm bg-[#EF4444]" />
                  {hud.vsAttack?.opponentJustScored && (
                    <span className="px-1.5 py-0.5 rounded bg-[#EF4444] text-white font-mono-tabular text-[10px] font-black uppercase whitespace-nowrap">
                      +1 GOAL
                    </span>
                  )}
                </div>
                <div className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-[#08131E] border-l border-white/10 flex items-center gap-2">
                  <span
                    className={`font-mono-tabular text-xs sm:text-sm font-black tabular-nums whitespace-nowrap ${
                      hud.clockSeconds <= 15 ? 'text-[#EF4444]' : 'text-[#1DF59C]'
                    }`}
                  >
                    {formatClock(hud.clockSeconds)}
                  </span>
                  <span className="hidden lg:inline font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">
                    LIVE TICKER
                  </span>
                </div>
              </>
            ) : hud.mode === 'practice' ? (
              <>
                <div className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-gradient-to-r from-[#1DF59C] to-[#C8FF29] text-[#03120B] font-display text-xs sm:text-base font-black italic uppercase tracking-wider whitespace-nowrap flex items-center">
                  {sg && sg.drill !== 'freeplay' && sg.drill !== 'finesse' ? 'SKILL GAME' : 'PRACTICE'}
                </div>
                {sg ? (
                  <div className="px-2.5 sm:px-3.5 py-1.5 flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs font-mono-tabular whitespace-nowrap">
                    <span className="text-slate-300">
                      SCORE <strong className="text-[#1DF59C] text-sm sm:text-base">{sg.score.toLocaleString()}</strong>
                    </span>
                    {sg.combo > 1 && (
                      <span className="px-1.5 py-0.5 rounded bg-[#F5B82E] text-[#07090E] font-black text-[10px] sm:text-xs">
                        {sg.combo}×
                      </span>
                    )}
                    {sg.timeLeftSec !== null && (
                      <>
                        <span className="text-slate-500">·</span>
                        <span
                          className={`font-black text-xs sm:text-sm ${
                            sg.timeLeftSec <= 10 ? 'text-[#EF4444]' : 'text-white'
                          }`}
                        >
                          {formatClock(sg.timeLeftSec)}
                        </span>
                      </>
                    )}
                    {sg.attemptsLeft !== null && (
                      <>
                        <span className="text-slate-500">·</span>
                        <span className="text-slate-300">
                          BALLS <strong className="text-white text-xs sm:text-sm">{sg.attemptsLeft}</strong>
                        </span>
                      </>
                    )}
                    <span className="hidden md:inline text-slate-500">·</span>
                    <span className="hidden md:inline text-slate-300">
                      BEST <strong className="text-[#38BDF8] text-xs">{sg.highScore.toLocaleString()}</strong>
                    </span>
                    <span className="hidden lg:inline text-slate-500">·</span>
                    <span className="hidden lg:inline text-slate-300">
                      SHOT <strong className="text-[#F5B82E] text-xs">{hud.stats.lastShotKmh} KM/H</strong>
                    </span>
                  </div>
                ) : (
                  <div className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs font-mono-tabular whitespace-nowrap">
                    <span className="text-slate-300">
                      GLS <strong className="text-white text-xs sm:text-sm">{hud.stats.practiceGoals}</strong>
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-300">
                      SAV <strong className="text-[#38BDF8] text-xs sm:text-sm">{hud.stats.awaySaves}</strong>
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="px-2 sm:px-3 py-1.5 sm:py-2 bg-[#0A1929] flex items-center gap-1.5 sm:gap-2">
                  <span className="w-1 h-4 sm:h-5 rounded-sm bg-[#1DF59C]" />
                  <span className="font-display text-sm sm:text-lg font-extrabold tracking-wide text-white uppercase max-w-[76px] truncate">
                    {hud.isFriendMatch ? hud.friendHomeName || 'HOME' : hud.homeTeamShort || 'LEG'}
                  </span>
                  {(hud.discipline?.homeYellows ?? 0) > 0 && (
                    <span
                      title={`${hud.discipline?.homeYellows} Yellow Card(s)`}
                      className="px-1 py-0.5 rounded-[3px] bg-[#F5B82E] text-[#07090E] font-mono-tabular text-[9px] font-black leading-none"
                    >
                      {hud.discipline?.homeYellows}
                    </span>
                  )}
                  {(hud.discipline?.homeReds ?? 0) > 0 && (
                    <span
                      title={`${hud.discipline?.homeReds} Red Card(s) - Player Sent Off`}
                      className="px-1 py-0.5 rounded-[3px] bg-[#EF4444] text-white font-mono-tabular text-[9px] font-black leading-none"
                    >
                      -{hud.discipline?.homeReds}
                    </span>
                  )}
                </div>
                <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 bg-[#04080E] font-display text-base sm:text-xl font-black text-[#1DF59C] tabular-nums">
                  {hud.homeScore}
                </div>
                <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 bg-[#04080E] font-display text-base sm:text-xl font-black text-white tabular-nums border-l border-white/10">
                  {hud.awayScore}
                </div>
                <div className="px-2 sm:px-3 py-1.5 sm:py-2 bg-[#1D0F16] flex items-center gap-1.5 sm:gap-2">
                  {(hud.discipline?.awayReds ?? 0) > 0 && (
                    <span
                      title={`${hud.discipline?.awayReds} Red Card(s) - Player Sent Off`}
                      className="px-1 py-0.5 rounded-[3px] bg-[#EF4444] text-white font-mono-tabular text-[9px] font-black leading-none"
                    >
                      -{hud.discipline?.awayReds}
                    </span>
                  )}
                  {(hud.discipline?.awayYellows ?? 0) > 0 && (
                    <span
                      title={`${hud.discipline?.awayYellows} Yellow Card(s)`}
                      className="px-1 py-0.5 rounded-[3px] bg-[#F5B82E] text-[#07090E] font-mono-tabular text-[9px] font-black leading-none"
                    >
                      {hud.discipline?.awayYellows}
                    </span>
                  )}
                  <span className="font-display text-sm sm:text-lg font-extrabold tracking-wide text-white uppercase max-w-[76px] truncate">
                    {hud.isFriendMatch ? hud.friendAwayName || 'FRIEND' : hud.awayTeamShort || 'WLD'}
                  </span>
                  <span className="w-1 h-4 sm:h-5 rounded-sm bg-[#EF4444]" />
                </div>
                <div className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-[#08131E] border-l border-white/10 flex items-center gap-2">
                  <span className="font-mono-tabular text-[11px] sm:text-sm font-black text-white whitespace-nowrap">
                    {hud.isGoldenGoal ? 'GG' : formatClock(hud.clockSeconds)}
                  </span>
                  {hud.isFriendMatch ? (
                    <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#1DF59C] text-[#04120C] font-mono-tabular text-[10px] font-extrabold uppercase whitespace-nowrap">
                      VS FRIEND · {hud.friendSide === 'away' ? 'RED' : 'BLUE'}
                    </span>
                  ) : hud.eventType === 'laliga' ? (
                    <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#FF4B44] text-white font-mono-tabular text-[10px] font-extrabold uppercase whitespace-nowrap">
                      LA LIGA LIVE
                    </span>
                  ) : (
                    hud.eventType === 'ballondor' && (
                      <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#F5D27A] text-[#07090E] font-mono-tabular text-[10px] font-extrabold uppercase whitespace-nowrap">
                        BALLON D&apos;OR · +20K
                      </span>
                    )
                  )}
                </div>
              </>
            )}
          </div>

          {/* Top Right: Crisp FC Mobile Menu + Pause Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onExitToMenu}
              title="Back to Menu"
              aria-label="Back to Menu"
              className="min-w-[38px] min-h-[38px] px-2.5 flex items-center justify-center gap-1.5 bg-[#050B10]/94 border border-white/15 text-slate-200 hover:text-[#1DF59C] hover:border-[#1DF59C]/55 cursor-pointer transition-colors"
            >
              <Home className="w-4 h-4" />
              <span className="hidden sm:inline font-display text-xs font-black italic uppercase tracking-wider">
                Menu
              </span>
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              title="Pause Match"
              aria-label="Pause Match"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center bg-[#050B10]/94 border border-white/15 text-slate-200 hover:text-[#1DF59C] hover:border-[#1DF59C]/55 cursor-pointer transition-colors"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Row 2: Compact Chance / Skill-Drill Indicator (top-right kept unobstructed on mobile) */}
        {(hud.mode === 'practice' || hud.mode === 'vs_attack') && (
          <div className="flex flex-wrap items-start justify-between gap-2 w-full">
            {hud.mode === 'vs_attack' && hud.vsAttack ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0A0F1A]/92 border border-white/12">
                <span
                  className={`px-1.5 py-0.5 rounded font-mono-tabular text-[10px] font-black uppercase whitespace-nowrap ${
                    hud.vsAttack.chanceQuality === 'GREAT CHANCE'
                      ? 'bg-[#C8FF29] text-[#07090E]'
                      : hud.vsAttack.chanceQuality === 'COUNTER'
                      ? 'bg-[#F5B82E] text-[#07090E]'
                      : 'bg-[#38BDF8] text-[#07090E]'
                  }`}
                >
                  {hud.vsAttack.chanceQuality}
                </span>
                <span className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wide text-white whitespace-nowrap">
                  CHANCE #{hud.vsAttack.chanceNumber} · {hud.vsAttack.scenarioTitle}
                </span>
              </div>
            ) : hud.mode === 'practice' && sg ? (
              <div className="flex flex-col gap-1.5 max-w-full">
                {/* Live Skill Game Status & Mode Telemetry Bar */}
                {sg && (
                  <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-[#0A0F1A]/92 border border-white/12 max-w-4xl">
                    <div className="min-w-0 flex items-center gap-2 flex-wrap">
                      <span className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wide text-[#C8FF29] whitespace-nowrap">
                        {sg.title}
                      </span>
                      {sg.ballLocked && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#162238] border border-[#38BDF8]/45 font-mono-tabular text-[10px] font-bold uppercase text-[#7DD3FC] whitespace-nowrap">
                          <Lock className="w-2.5 h-2.5" />
                          {penaltySavePhase ? 'GK DIVE' : 'BALL LOCKED'}
                        </span>
                      )}
                      <span className="text-[11px] sm:text-xs text-slate-300 truncate max-w-xl">
                        {sg.instruction}
                      </span>
                      {academyMission && (
                        <span className="hidden md:inline-block px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-mono-tabular font-bold text-emerald-200 max-w-md truncate">
                          TIP: {academyMission.proTip}
                        </span>
                      )}
                    </div>

                    {/* Mode-Specific Scorecard / Progress */}
                    {sg.drill === 'freekick' && (
                      <div className="flex items-center gap-2 font-mono-tabular text-[11px] font-bold whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-[#141D2E] text-white">
                          TARGETS {sg.freeKickTargetsHit}/{sg.freeKickTargetsTotal}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#141D2E] text-[#F5B82E]">
                          BEND {sg.freeKickLastCurveDeg}°
                        </span>
                      </div>
                    )}

                    {sg.drill === 'penalty' && (
                      <div className="flex items-center gap-2.5 font-mono-tabular text-[11px] font-bold whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded uppercase ${
                            penaltySavePhase
                              ? 'bg-[#38BDF8] text-[#07090E]'
                              : 'bg-[#C8FF29] text-[#07090E]'
                          }`}
                        >
                          {penaltySavePhase ? 'YOUR SAVE' : 'YOUR KICK'} · RD {sg.penaltyRound}/{sg.penaltyMaxRounds}
                        </span>
                        <div className="flex items-center gap-1">
                          <span className="text-slate-400">YOU</span>
                          {Array.from({ length: Math.max(sg.penaltyMaxRounds, sg.penaltyHomeResults.length) }).map((_, i) => {
                            const r = sg.penaltyHomeResults[i];
                            return (
                              <span
                                key={i}
                                className={`w-4 h-4 rounded-sm flex items-center justify-center text-[9px] font-black ${
                                  r === 'goal'
                                    ? 'bg-[#C8FF29] text-[#07090E]'
                                    : r === 'save' || r === 'miss'
                                    ? 'bg-[#EF4444] text-white'
                                    : 'bg-white/10 text-slate-500'
                                }`}
                              >
                                {r === 'goal' ? '✓' : r ? '✕' : '·'}
                              </span>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-slate-400">CPU</span>
                          {Array.from({ length: Math.max(sg.penaltyMaxRounds, sg.penaltyAwayResults.length) }).map((_, i) => {
                            const r = sg.penaltyAwayResults[i];
                            return (
                              <span
                                key={i}
                                className={`w-4 h-4 rounded-sm flex items-center justify-center text-[9px] font-black ${
                                  r === 'goal'
                                    ? 'bg-[#EF4444] text-white'
                                    : r === 'save'
                                    ? 'bg-[#38BDF8] text-[#07090E]'
                                    : r === 'miss'
                                    ? 'bg-slate-600 text-white'
                                    : 'bg-white/10 text-slate-500'
                                }`}
                              >
                                {r === 'goal' ? '✓' : r === 'save' ? 'S' : r ? '✕' : '·'}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {sg.drill === 'dribbling' && (
                      <div className="flex items-center gap-2 font-mono-tabular text-[11px] font-bold whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-[#141D2E] text-white">
                          GATES {sg.dribblingGatesCleared}/{sg.dribblingTotalGates}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#141D2E] text-rose-300">
                          CONES {sg.dribblingConeHits}
                        </span>
                        {sg.dribblingFinishReady && (
                          <span className="px-2 py-0.5 rounded bg-[#C8FF29] text-[#07090E] font-black">
                            SHOOT TO FINISH!
                          </span>
                        )}
                      </div>
                    )}

                    {sg.drill === 'passing' && (
                      <div className="flex items-center gap-2 font-mono-tabular text-[11px] font-bold whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded font-black ${
                            sg.passingRequiredKind === 'ground'
                              ? 'bg-[#38BDF8] text-[#07090E]'
                              : 'bg-[#F5B82E] text-[#07090E]'
                          }`}
                        >
                          {sg.passingRequiredKind === 'ground'
                            ? 'GROUND PASS [J/F] → ZONE'
                            : 'LOFTED PASS [K/G] → CUTOUT'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#141D2E] text-white">
                          HITS {sg.passingHits}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div />
            )}
          </div>
        )}
      </div>

      {/* UPPER-CENTER: Goal Celebration Banner OR Transient Match Event (kept clear of bottom-center radar & controls) */}
      <div className="flex-1 flex flex-col items-center justify-start pt-2 sm:pt-4 gap-2 pointer-events-none">
        {hud.goalBanner && !hud.replay?.active && (
          <div
            className={`relative overflow-hidden px-4 sm:px-6 py-2.5 sm:py-3 bg-[#050B10]/96 fc-diagonal-slash border-y-2 ${
              hud.goalBanner.team === 'home' ? 'border-[#1DF59C]' : 'border-[#FF2E4C]'
            } shadow-[0_18px_48px_rgba(0,0,0,0.82)] flex items-center gap-3.5 sm:gap-5 max-w-[94vw]`}
          >
            <div
              aria-hidden="true"
              className={`w-1.5 self-stretch shrink-0 ${
                hud.goalBanner.team === 'home' ? 'bg-[#1DF59C]' : 'bg-[#FF2E4C]'
              }`}
            />
            <div className="min-w-0 text-left">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-2 py-0.5 fc-crest-clip font-mono-tabular text-[10px] font-black uppercase tracking-widest ${
                    hud.goalBanner.team === 'home'
                      ? 'bg-[#1DF59C] text-[#03120B]'
                      : 'bg-[#FF2E4C] text-white'
                  }`}
                >
                  {hud.goalBanner.team === 'home'
                    ? `${hud.homeTeamShort || 'HOME'} GOAL`
                    : `${hud.awayTeamShort || 'AWAY'} GOAL`}
                </span>
                <span className="font-mono-tabular text-[11px] font-bold text-[#F5D27A] uppercase">
                  {hud.goalBanner.minuteText}
                </span>
                {hud.goalBanner.isTopBins && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#07090E] font-mono-tabular text-[10px] font-black uppercase">
                    TOP BINS
                  </span>
                )}
              </div>

              <div className="font-display text-2xl sm:text-4xl lg:text-[42px] font-black italic uppercase tracking-tight text-white leading-none mt-1.5 truncate">
                {hud.goalBanner.scorerName}
              </div>

              <div className="mt-1.5 flex items-center gap-2.5 font-mono-tabular text-[11px] font-bold text-slate-300 uppercase whitespace-nowrap">
                <span className="text-white">#{hud.goalBanner.scorerNumber}</span>
                {hud.goalBanner.scorerProfile && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="text-[#C8FF29]">
                      {hud.goalBanner.scorerProfile.position}{' '}
                      {hud.goalBanner.scorerProfile.ovr +
                        Math.max(
                          0,
                          Math.min(5, playerRanks?.[hud.goalBanner.scorerId ?? ''] ?? 0),
                        )}{' '}
                      OVR
                    </span>
                  </>
                )}
                <span className="text-slate-600">·</span>
                <span>{hud.goalBanner.shotKmh} KM/H</span>
              </div>
            </div>

            {hud.goalBanner.scorerProfile && (
              <div className="w-[74px] sm:w-[92px] shrink-0">
                <PlayerCard
                  player={hud.goalBanner.scorerProfile}
                  size="sm"
                  rank={playerRanks?.[hud.goalBanner.scorerId ?? ''] ?? 0}
                />
              </div>
            )}
          </div>
        )}

        {!hud.goalBanner && !hud.replay?.active && hud.gkHolding && (
          <div className="px-4 py-1.5 rounded-xl border border-[#38BDF8]/70 bg-[#071828]/95 text-[#E0F2FE] font-mono-tabular text-[11px] sm:text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-xl">
            <span className="w-2 h-2 rounded-full bg-[#38BDF8] animate-pulse shrink-0" />
            <span>
              {touchEnabled
                ? 'GK POSSESSION · TAP A PLAYER OR PRESS PASS / SHOOT TO DISTRIBUTE'
                : 'GK POSSESSION · MOVE TO AIM · PASS (J/F) OR PUNT (SPACE/K) TO DISTRIBUTE'}
            </span>
          </div>
        )}

        {!hud.goalBanner && !hud.replay?.active && sg?.bannerText && !sg.finished && (
          <div
            className={`px-5 py-2.5 rounded-xl border font-display text-xl sm:text-3xl font-black uppercase tracking-wider shadow-2xl ${
              sg.bannerTone === 'lime'
                ? 'bg-[#081A10]/95 border-[#C8FF29] text-[#C8FF29]'
                : sg.bannerTone === 'gold'
                ? 'bg-[#1F1807]/95 border-[#F5B82E] text-[#FFE28A]'
                : sg.bannerTone === 'cyan'
                ? 'bg-[#081C29]/95 border-[#38BDF8] text-[#7DD3FC]'
                : 'bg-[#2A0A10]/95 border-[#EF4444] text-[#FECACA]'
            }`}
          >
            {sg.bannerText}
          </div>
        )}

        {!hud.goalBanner && !hud.replay?.active && !sg?.bannerText && hud.lastEventText && (
          <div
            className={`px-4 py-2 rounded-xl border font-display text-base sm:text-lg font-bold uppercase tracking-wider flex items-center gap-2.5 shadow-xl ${
              hud.lastEventTone === 'red'
                ? 'bg-[#2A0A10]/95 border-[#EF4444] text-[#FEE2E2]'
                : hud.lastEventTone === 'yellow'
                ? 'bg-[#251A05]/95 border-[#F5B82E] text-[#FEF3C7]'
                : hud.lastEventTone === 'gold'
                ? 'bg-[#1F1807]/95 border-[#F5D27A] text-[#FFE28A]'
                : hud.lastEventTone === 'save'
                ? 'bg-[#081C29]/95 border-[#38BDF8] text-[#E0F2FE]'
                : 'bg-[#0A0F1A]/92 border-white/15 text-white'
            }`}
          >
            {(hud.lastEventTone === 'red' || hud.lastEventTone === 'yellow') && (
              <span
                className={`w-3 h-4 rounded-[2px] border border-white/75 shrink-0 ${
                  hud.lastEventTone === 'red' ? 'bg-[#EF4444]' : 'bg-[#F5B82E]'
                }`}
              />
            )}
            <span>{hud.lastEventText}</span>
          </div>
        )}
      </div>

      {/* SKILL GAME COMPLETE CARD OVERLAY */}
      {sg?.finished && !hud.paused && !hud.fullTime && (
        <div className="fixed inset-0 z-[35] pointer-events-auto bg-[#050B10]/88 flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[#071119] fc-diagonal-slash border border-[#1DF59C]/55 p-5 sm:p-6 text-center shadow-[0_24px_64px_rgba(0,0,0,0.85)]">
            <div className="inline-block px-3 py-0.5 fc-crest-clip bg-[#1DF59C] text-[#03120B] font-mono-tabular text-[10px] font-black uppercase tracking-widest">
              SKILL GAME COMPLETE
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black italic uppercase text-white mt-2">
              {sg.title}
            </h2>

            {/* 3-Star Rating */}
            <div className="flex items-center justify-center gap-2 my-4">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`w-9 h-9 ${
                    n <= sg.starsEarned
                      ? 'text-[#F5B82E] fill-[#F5B82E]'
                      : 'text-slate-700'
                  }`}
                />
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center font-mono-tabular">
              <div className="p-2.5 rounded-xl bg-[#090D16] border border-white/10">
                <div className="text-[10px] text-slate-400">FINAL SCORE</div>
                <div className="text-lg font-black text-[#C8FF29] tabular-nums">
                  {sg.score.toLocaleString()}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#090D16] border border-white/10">
                <div className="text-[10px] text-slate-400">BEST SCORE</div>
                <div className="text-lg font-black text-white tabular-nums">
                  {sg.highScore.toLocaleString()}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#090D16] border border-white/10">
                <div className="text-[10px] text-slate-400">MAX COMBO</div>
                <div className="text-lg font-black text-[#F5B82E] tabular-nums">
                  {sg.maxCombo}×
                </div>
              </div>
            </div>

            {sg.drill === 'penalty' && (
              <div className="mt-3 px-3 py-2 rounded-lg bg-[#090D16] border border-white/10 font-mono-tabular text-xs font-bold uppercase text-white">
                {sg.penaltyWinner === 'home' ? 'SHOOTOUT VICTORY!' : 'CPU TOOK THE SHOOTOUT'} ·{' '}
                {sg.penaltyHomeResults.filter((r) => r === 'goal').length} -{' '}
                {sg.penaltyAwayResults.filter((r) => r === 'goal').length}
              </div>
            )}

            {lastSkillReward && (
              <div className="mt-3 px-3 py-2 rounded-xl bg-[#0D241E] border border-[#10B981]/60 font-mono-tabular text-xs font-extrabold uppercase text-[#6EE7B7]">
                LA LIGA REWARD: +{lastSkillReward.rankUpPoints} RANK PTS · +
                {lastSkillReward.gems.toLocaleString()} GEMS
                {lastSkillReward.shards > 0 ? ` · +${lastSkillReward.shards} SHARDS` : ''}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-5">
              <button
                type="button"
                onClick={onResetDrill}
                className="min-h-[44px] py-2 px-3 rounded-xl bg-[#C8FF29] text-[#07090E] font-display text-base font-extrabold uppercase tracking-wide flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Retry (R)
              </button>
              <button
                type="button"
                onClick={() => onSelectPracticeDrill(nextSkillDrill)}
                className="min-h-[44px] py-2 px-3 rounded-xl bg-[#162238] text-white border border-white/15 hover:border-[#C8FF29]/60 font-display text-base font-extrabold uppercase tracking-wide flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
                Next Drill
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="min-h-[44px] py-2 px-3 rounded-xl bg-[#162033] text-slate-200 border border-white/10 hover:text-white font-display text-base font-extrabold uppercase tracking-wide flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM BAR (Walkout Cutscene Banner, Broadcast Replay Bar, Desktop HUD, or Mobile Touch Controls) */}
      {hud.walkoutCutscene?.active ? (
        <div className="flex flex-col items-center gap-2">
          <div className="pointer-events-auto w-full max-w-2xl bg-[#050B10]/95 fc-diagonal-slash border-y-2 border-[#1DF59C] px-5 py-3.5 flex items-center justify-between gap-4 shadow-2xl">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-mono-tabular font-bold uppercase tracking-widest text-[#1DF59C]">
                <span>{hud.walkoutCutscene.title}</span>
                <span>·</span>
                <span className="text-slate-300">{hud.walkoutCutscene.subtitle}</span>
              </div>
              <div className="font-display text-2xl sm:text-3xl font-black italic uppercase text-white tracking-wide truncate mt-0.5">
                {hud.walkoutCutscene.homeClub}{' '}
                <span className="text-slate-400 text-lg not-italic">vs</span>{' '}
                {hud.walkoutCutscene.awayClub}
              </div>
            </div>
            {onSkipWalkout && (
              <button
                type="button"
                onClick={onSkipWalkout}
                className="min-h-[42px] px-4 py-2 fc-btn-primary text-sm sm:text-base flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <SkipForward className="w-4 h-4 fill-current" />
                Skip Walkout
              </button>
            )}
          </div>
          <div className="px-3 py-1 bg-[#050B10]/85 border border-white/12 text-[10px] font-mono-tabular uppercase tracking-wider text-slate-300">
            Press SPACE or tap SKIP WALKOUT
          </div>
        </div>
      ) : hud.replay?.active ? (
        <div className="flex flex-col items-center gap-1.5">
          <div className="pointer-events-auto w-full max-w-2xl bg-[#050B10]/95 fc-diagonal-slash border-y-2 border-[#1DF59C] px-4 py-3 flex flex-col gap-2.5 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 fc-crest-clip font-display text-xs font-black italic uppercase tracking-wider ${
                      hud.replay.triggerKind === 'foul'
                        ? hud.replay.cardEvent?.card === 'yellow'
                          ? 'bg-[#F5B82E] text-[#07090E]'
                          : 'bg-[#EF4444] text-white'
                        : 'bg-[#C8FF29] text-[#07090E]'
                    }`}
                  >
                    {hud.replay.triggerKind === 'foul'
                      ? hud.replay.cardEvent?.card === 'red'
                        ? 'RED CARD'
                        : hud.replay.cardEvent?.card === 'second_yellow_red'
                        ? '2ND YELLOW → RED'
                        : hud.replay.cardEvent?.card === 'yellow'
                        ? 'YELLOW CARD'
                        : 'VAR PENALTY'
                      : 'GOAL REPLAY'}
                  </span>
                  <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-[#C8FF29] truncate">
                    {hud.replay.angleLabel} · {hud.replay.speed}×{hud.replay.paused ? ' · PAUSED' : ''}
                  </span>
                  {hud.replay.subline && (
                    <span className="hidden sm:inline font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      · {hud.replay.subline}
                    </span>
                  )}
                </div>
                <div className="font-display text-lg sm:text-2xl font-extrabold uppercase text-white truncate mt-0.5">
                  {hud.replay.headline}
                </div>
              </div>

              <button
                type="button"
                onClick={onSkipReplay}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#C8FF29] hover:bg-[#d8ff66] text-[#07090E] font-display text-sm sm:text-base font-extrabold uppercase tracking-wide flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <SkipForward className="w-4 h-4 fill-current" />
                Skip
              </button>
            </div>

            {/* Scrubbable Progress Timeline */}
            <div className="flex items-center gap-2.5">
              <span className="font-mono-tabular text-[10px] font-bold text-slate-400 tabular-nums w-10">
                {(hud.replay.progress * hud.replay.durationSec).toFixed(1)}s
              </span>
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(hud.replay.progress * 1000)}
                onChange={(e) => onScrubReplay?.(Number(e.target.value) / 1000)}
                aria-label="Scrub Replay Timeline"
                className="flex-1 h-1.5 accent-[#C8FF29] cursor-pointer"
              />
              <span className="font-mono-tabular text-[10px] font-bold text-slate-400 tabular-nums w-10 text-right">
                {hud.replay.durationSec.toFixed(1)}s
              </span>
            </div>

            {/* Interactive Playback, Speed & Angle Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-1.5">
                {onRewindReplay && (
                  <button
                    type="button"
                    onClick={onRewindReplay}
                    title="Rewind 2.5s (R / Left)"
                    className="px-2.5 py-1.5 rounded-lg bg-[#141D2E] hover:bg-[#1E2B44] text-slate-200 font-mono-tabular text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Rewind className="w-3.5 h-3.5" />
                    -2.5s
                  </button>
                )}
                {onToggleReplayPause && (
                  <button
                    type="button"
                    onClick={onToggleReplayPause}
                    title="Pause / Play (P)"
                    className="px-2.5 py-1.5 rounded-lg bg-[#141D2E] hover:bg-[#1E2B44] text-white font-mono-tabular text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {hud.replay.paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
                    {hud.replay.paused ? 'Play' : 'Pause'}
                  </button>
                )}
              </div>

              {onSetReplaySpeed && (
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0E1524] border border-white/10">
                  {([0.25, 0.5, 1] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onSetReplaySpeed(spd)}
                      className={`px-2 py-1 rounded-md font-mono-tabular text-[11px] font-bold cursor-pointer ${
                        hud.replay?.speed === spd
                          ? 'bg-[#C8FF29] text-[#07090E]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {spd}×
                    </button>
                  ))}
                </div>
              )}

              {onSelectReplayAngle && (
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0E1524] border border-white/10">
                  {(
                    [
                      ['auto', 'Auto'],
                      ['orbit', 'Orbit'],
                      ['zoom', 'Zoom'],
                      ['ball', 'Ball'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onSelectReplayAngle(mode)}
                      className={`px-2 py-1 rounded-md font-mono-tabular text-[11px] font-bold cursor-pointer ${
                        hud.replay?.angleMode === mode
                          ? 'bg-[#38BDF8] text-[#07090E]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="px-3 py-1 rounded-md bg-[#070B14]/80 border border-white/10 text-[10px] font-mono-tabular uppercase tracking-wider text-slate-300">
            SPACE Skip · P Pause · R Rewind · S Speed · C Angle
          </div>
        </div>
      ) : !touchEnabled ? (
        (() => {
          const isHorizontalCam = hud.cameraMode === 'broadcast' || hud.cameraMode === 'stadium';
          return (
            <div className="flex items-end justify-between gap-4">
              {/* Live 2D Tactical Radar Minimap (Matches Broadcast/Stadium Left-to-Right Orientation) */}
              <div
                className={`pointer-events-auto hidden sm:block rounded-xl bg-[#05130E]/82 border border-[#1DF59C]/25 relative overflow-hidden p-1.5 ${
                  isHorizontalCam ? 'w-[9.8rem] h-[6.2rem]' : 'w-[6.5rem] h-[9.75rem]'
                }`}
              >
                {isHorizontalCam ? (
                  <svg viewBox="0 0 150 100" className="w-full h-full opacity-55">
                    <rect x="4" y="4" width="142" height="92" fill="none" stroke="#94a3b8" strokeWidth="1.5" />
                    <line x1="75" y1="4" x2="75" y2="96" stroke="#94a3b8" strokeWidth="1.2" />
                    <circle cx="75" cy="50" r="14" fill="none" stroke="#94a3b8" strokeWidth="1.2" />
                    <rect x="4" y="26" width="22" height="48" fill="none" stroke="#94a3b8" strokeWidth="1.2" />
                    <rect x="124" y="26" width="22" height="48" fill="none" stroke="#94a3b8" strokeWidth="1.2" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 100 150" className="w-full h-full opacity-55">
                    <rect x="4" y="4" width="92" height="142" fill="none" stroke="#94a3b8" strokeWidth="1.5" />
                    <line x1="4" y1="75" x2="96" y2="75" stroke="#94a3b8" strokeWidth="1.2" />
                    <circle cx="50" cy="75" r="14" fill="none" stroke="#94a3b8" strokeWidth="1.2" />
                    <rect x="26" y="4" width="48" height="22" fill="none" stroke="#94a3b8" strokeWidth="1.2" />
                    <rect x="26" y="124" width="48" height="22" fill="none" stroke="#94a3b8" strokeWidth="1.2" />
                  </svg>
                )}
                {hud.radar.map((dot) => {
                  const left = isHorizontalCam
                    ? `${((1 - dot.z) / 2) * 88 + 6}%`
                    : `${((dot.x + 1) / 2) * 86 + 7}%`;
                  const top = isHorizontalCam
                    ? `${((dot.x + 1) / 2) * 86 + 7}%`
                    : `${((dot.z + 1) / 2) * 88 + 6}%`;
                  const bg =
                    dot.team === 'ball'
                      ? 'bg-white w-2.5 h-2.5 ring-2 ring-[#1DF59C]'
                      : dot.isUser
                      ? 'bg-[#1DF59C] w-3 h-3 ring-2 ring-white'
                      : dot.team === 'home'
                      ? 'bg-[#38BDF8] w-2.5 h-2.5'
                      : 'bg-[#EF4444] w-2.5 h-2.5';
                  return (
                    <div
                      key={dot.id}
                      style={{ left, top, transform: 'translate(-50%, -50%)' }}
                      className={`absolute rounded-full ${bg}`}
                    />
                  );
                })}
              </div>

          {/* Center Collapsible Controls Hint Strip */}
          <div className="pointer-events-auto hidden md:flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowHints((v) => !v)}
              className="px-3 py-1 rounded-md bg-[#0A0F1A]/90 border border-white/10 text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              {showHints ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              <span>{showHints ? 'Hide Controls (H)' : 'Show Controls (H)'}</span>
            </button>

            {showHints && (
              hud.gamepadName ? (
                <div className="px-4 py-2 rounded-xl bg-[#0A0F1A]/92 border border-[#C8FF29]/35 flex items-center gap-3.5 text-xs text-slate-300">
                  <span><strong className="text-[#C8FF29]">LS</strong> Move</span>
                  <span>
                    <strong className="text-[#C8FF29]">
                      Hold {hud.gamepadFamily === 'playstation' ? 'R1' : hud.gamepadFamily === 'nintendo' ? 'R' : 'RB'}
                    </strong>{' '}
                    Sprint
                  </span>
                  <span>
                    <strong className="text-[#C8FF29]">
                      {hud.gamepadFamily === 'playstation' ? '✕' : hud.gamepadFamily === 'nintendo' ? 'B' : 'A'}
                    </strong>{' '}
                    Pass
                  </span>
                  <span>
                    <strong className="text-[#C8FF29]">
                      {hud.gamepadFamily === 'playstation' ? '○' : hud.gamepadFamily === 'nintendo' ? 'A' : 'B'}
                    </strong>{' '}
                    Shoot
                  </span>
                  <span>
                    <strong className="text-[#F5B82E]">
                      {hud.gamepadFamily === 'playstation' ? 'RS↑ / □' : hud.gamepadFamily === 'nintendo' ? 'RS↑ / Y' : 'RS↑ / X'}
                    </strong>{' '}
                    Rainbow
                  </span>
                  <span>
                    <strong className="text-[#C8FF29]">
                      {hud.gamepadFamily === 'playstation' ? '△' : hud.gamepadFamily === 'nintendo' ? 'X' : 'Y'}
                    </strong>{' '}
                    Through
                  </span>
                  <span>
                    <strong className="text-[#C8FF29]">
                      {hud.gamepadFamily === 'playstation' ? 'L1' : hud.gamepadFamily === 'nintendo' ? 'L' : 'LB'}
                    </strong>{' '}
                    Switch
                  </span>
                  <span><strong className="text-[#C8FF29]">+ / Start</strong> Pause</span>
                </div>
              ) : (
                <div className="px-4 py-2 rounded-xl bg-[#0A0F1A]/92 border border-white/12 flex items-center gap-3.5 text-xs text-slate-300">
                  <span><strong className="text-[#C8FF29]">WASD</strong> Move</span>
                  <span><strong className="text-[#C8FF29]">Shift</strong> Sprint</span>
                  <span><strong className="text-[#C8FF29]">Space / Click</strong> Shoot · Tackle</span>
                  <span><strong className="text-[#C8FF29]">E / Right-Click</strong> Curve</span>
                  <span><strong className="text-[#C8FF29]">J / K</strong> Pass · Through</span>
                  <span><strong className="text-[#F5B82E]">V</strong> Skill</span>
                  <span><strong className="text-[#C8FF29]">Q</strong> Switch</span>
                  <span><strong className="text-[#38BDF8]">Z</strong> GK Rush</span>
                  <span><strong className="text-[#C8FF29]">C</strong> Camera</span>
                </div>
              )
            )}
          </div>

          {/* Active Star Nameplate + Stamina + Shot Power Bar */}
          <div className="pointer-events-auto w-[15rem] p-3 rounded-xl bg-[#0A0F1A]/92 border border-white/12">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-xs font-bold text-[#F5B82E]">
                  #{hud.activePlayer.number}
                </span>
                <span className="font-display text-xl font-bold uppercase text-white tracking-wide">
                  {hud.activePlayer.name}
                </span>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#C8FF29]">
                {hud.activePlayer.ovr}
              </span>
            </div>

            <div className="mt-2">
              <div className="flex justify-between text-[10px] font-mono-tabular text-slate-400 mb-1">
                <span>STAMINA</span>
                <span>{hud.activePlayer.stamina}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#38BDF8] transition-all duration-75"
                  style={{ width: `${hud.activePlayer.stamina}%` }}
                />
              </div>
            </div>

            <div className="mt-2.5">
              <div className="flex justify-between text-[10px] font-mono-tabular text-slate-400 mb-1">
                <span>
                  {hud.shotType === 'finesse'
                    ? 'FINESSE CURVE POWER'
                    : hud.shotType === 'chip'
                    ? 'CHIP LOFT POWER'
                    : 'SHOT POWER'}
                </span>
                <span>{Math.round(hud.shotCharge * 100)}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    hud.shotCharge > 0.78
                      ? 'bg-[#EF4444]'
                      : hud.shotType === 'finesse'
                      ? 'bg-[#F5B82E]'
                      : hud.shotType === 'chip'
                      ? 'bg-[#38BDF8]'
                      : 'bg-[#C8FF29]'
                  }`}
                  style={{ width: `${Math.round(hud.shotCharge * 100)}%` }}
                />
              </div>
            </div>
          </div>
            </div>
          );
        })()
      ) : (
        /* Mobile Multi-Touch Controls Overlay + Bottom-Center FC Mobile 26 Radar & Active Star Pill */
        !hud.paused &&
        !hud.fullTime && (() => {
          const isHorizontalCam = hud.cameraMode === 'broadcast' || hud.cameraMode === 'stadium';
          return (
            <>
              <div className="fixed bottom-[0.5rem] left-1/2 -translate-x-1/2 z-[26] pointer-events-none hidden sm:flex flex-col items-center gap-1">
                {/* Compact FC Mobile 26 Active Star Nameplate + Stamina/Shot Charge Bar */}
                <div className="px-2.5 py-1 rounded-lg bg-[#050C14]/84 border border-white/15 flex items-center gap-2 min-w-[8.6rem] max-w-[11.5rem] w-auto">
                  <span className="font-mono-tabular text-[10px] font-black text-[#1DF59C] shrink-0">
                    #{hud.activePlayer.number}
                  </span>
                  <span className="font-display text-[11px] font-bold uppercase text-white whitespace-nowrap truncate flex-1">
                    {hud.activePlayer.name.split(' ').slice(-1)[0]}
                  </span>
                  <div className="w-7 h-1.5 rounded-full bg-white/15 overflow-hidden shrink-0">
                    <div
                      className={`h-full transition-all duration-75 ${
                        hud.shotCharge > 0.04
                          ? hud.shotCharge > 0.78
                            ? 'bg-[#EF4444]'
                            : hud.shotType === 'finesse'
                            ? 'bg-[#F5B82E]'
                            : hud.shotType === 'chip'
                            ? 'bg-[#38BDF8]'
                            : 'bg-[#1DF59C]'
                          : 'bg-[#38BDF8]'
                      }`}
                      style={{
                        width: `${
                          hud.shotCharge > 0.04
                            ? Math.round(hud.shotCharge * 100)
                            : hud.activePlayer.stamina
                        }%`,
                      }}
                    />
                  </div>
                </div>

                {/* Live 2D Pitch Radar */}
                <div
                  className={`rounded-xl bg-[#05130E]/74 border border-[#1DF59C]/25 relative overflow-hidden p-1 ${
                    isHorizontalCam ? 'w-[8.6rem] h-[5.2rem]' : 'w-[5.4rem] h-[7.8rem]'
                  }`}
                >
                  {isHorizontalCam ? (
                    <svg viewBox="0 0 150 100" className="w-full h-full opacity-55">
                      <rect x="4" y="4" width="142" height="92" fill="none" stroke="#cbd5e1" strokeWidth="1.6" />
                      <line x1="75" y1="4" x2="75" y2="96" stroke="#cbd5e1" strokeWidth="1.2" />
                      <circle cx="75" cy="50" r="14" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
                      <rect x="4" y="26" width="22" height="48" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
                      <rect x="124" y="26" width="22" height="48" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 100 150" className="w-full h-full opacity-55">
                      <rect x="4" y="4" width="92" height="142" fill="none" stroke="#cbd5e1" strokeWidth="1.6" />
                      <line x1="4" y1="75" x2="96" y2="75" stroke="#cbd5e1" strokeWidth="1.2" />
                      <circle cx="50" cy="75" r="14" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
                      <rect x="26" y="4" width="48" height="22" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
                      <rect x="26" y="124" width="48" height="22" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
                    </svg>
                  )}
                  {hud.radar.map((dot) => {
                    const left = isHorizontalCam
                      ? `${((1 - dot.z) / 2) * 88 + 6}%`
                      : `${((dot.x + 1) / 2) * 86 + 7}%`;
                    const top = isHorizontalCam
                      ? `${((dot.x + 1) / 2) * 86 + 7}%`
                      : `${((dot.z + 1) / 2) * 88 + 6}%`;
                    const bg =
                      dot.team === 'ball'
                        ? 'bg-white w-2.5 h-2.5 ring-2 ring-[#1DF59C]'
                        : dot.isUser
                        ? 'bg-[#1DF59C] w-2.5 h-2.5 ring-2 ring-white'
                        : dot.team === 'home'
                        ? 'bg-[#38BDF8] w-2 h-2'
                        : 'bg-[#EF4444] w-2 h-2';
                    return (
                      <div
                        key={dot.id}
                        style={{ left, top, transform: 'translate(-50%, -50%)' }}
                        className={`absolute rounded-full ${bg}`}
                      />
                    );
                  })}
                </div>
              </div>
              <MobileControls
                isPractice={hud.mode === 'practice'}
                hasBall={hud.activePlayer.hasBall}
                isDefending={Boolean(hud.isDefending)}
                ballLocked={Boolean(sg?.ballLocked)}
                penaltySavePhase={penaltySavePhase}
                shotCharge={hud.shotCharge}
                shotType={hud.shotType}
                equippedSkillLabel={getSkillMoveDef(hud.equippedSkillMove).shortLabel}
                sprintBoostActive={Boolean(hud.sprintBoostActive)}
                secondDefActive={Boolean(hud.secondDefActive)}
                gkRushActive={Boolean(hud.gkRushActive)}
                onJoystickMove={onJoystickMove}
                onAction={onTouchAction}
                onSwitchStar={onSwitchStar}
                onResetDrill={onResetDrill}
              />
            </>
          );
        })()
      )}

      {/* POST-GOAL & TACTICAL SUBSTITUTIONS OVERLAY (solid dark surface over WebGL, no backdrop-blur) */}
      {subModalVisible && subState && (() => {
        const outPlayer =
          subAllLineup.find((p) => p.id === selectedSubOutId) ?? subAllLineup[0] ?? null;
        const inPlayer =
          subState.bench.find((p) => p.id === selectedSubInId) ?? subState.bench[0] ?? null;
        const canConfirmSub = Boolean(
          outPlayer && inPlayer && subCanMake && onMakeSubstitution,
        );
        const projectedPenalty =
          outPlayer && inPlayer
            ? getPositionOvrPenalty(inPlayer.position, outPlayer.slotPosition || outPlayer.position)
            : 0;
        return (
          <div className="fixed inset-0 z-[45] pointer-events-auto bg-[#050B10]/92 flex items-center justify-center p-3 sm:p-5">
            <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col bg-[#071119] fc-diagonal-slash border border-[#1DF59C]/50 shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden text-white">
              <div className="px-4 sm:px-6 py-3 bg-[#050B10] border-b border-white/12 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono-tabular text-[11px] font-black uppercase tracking-widest text-[#1DF59C]">
                    {subState.postGoalPromptActive
                      ? 'EVERY 3 GOALS · TACTICAL SUBSTITUTION WINDOW'
                      : 'IN-MATCH TEAM MANAGEMENT'}
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-black italic uppercase tracking-wide text-white leading-none mt-0.5">
                    {subState.postGoalPromptActive
                      ? 'Make a Substitution Before Kickoff?'
                      : 'Live Squad Substitutions'}
                  </h2>
                </div>
                <div className="flex items-center gap-2 font-mono-tabular text-xs font-extrabold">
                  <span className="px-2.5 py-1 bg-[#0C1C26] border border-[#1DF59C]/35 text-slate-200 whitespace-nowrap">
                    SUBS USED: <strong className="text-[#1DF59C]">{subState.subsUsed}/{subState.maxSubs}</strong>
                  </span>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {/* Active Pitch Players */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular font-extrabold uppercase tracking-wider text-slate-300">
                    <span>On Pitch (Select Player Off)</span>
                    <span className="text-rose-300">SUB OFF</span>
                  </div>
                  <div className="flex flex-col gap-1.5 max-h-[48dvh] overflow-y-auto pr-1">
                    {subAllLineup.map((p) => {
                      const isSelected = outPlayer?.id === p.id;
                      const stamColor =
                        p.stamina >= 70
                          ? 'bg-[#1DF59C]'
                          : p.stamina >= 45
                          ? 'bg-amber-400'
                          : 'bg-rose-500';
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedSubOutId(p.id)}
                          className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#2A1019] border-rose-400 text-white'
                              : 'bg-[#101929] border-white/10 hover:border-white/25 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-9 py-1 rounded bg-[#070B12] border border-white/15 text-center font-mono-tabular text-[11px] font-black text-[#38BDF8] shrink-0">
                              {p.slotPosition || p.position}
                            </span>
                            <div className="min-w-0">
                              <div className="font-display text-base font-extrabold uppercase truncate leading-none">
                                {p.shirtName}
                              </div>
                              <div className="text-[10px] font-mono-tabular text-slate-400 mt-0.5 flex items-center gap-1.5">
                                <span>NAT {p.position}</span>
                                {p.ovrPenalty < 0 && (
                                  <span className="text-amber-300 font-bold">
                                    {p.ovrPenalty} OOP
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="flex flex-col items-end w-16">
                              <span className="font-mono-tabular text-[10px] font-bold text-slate-300">
                                {p.stamina}% STM
                              </span>
                              <div className="w-full h-1.5 rounded-full bg-white/12 overflow-hidden mt-0.5">
                                <div
                                  className={`h-full ${stamColor}`}
                                  style={{ width: `${p.stamina}%` }}
                                />
                              </div>
                            </div>
                            <span
                              className={`font-display text-xl font-black tabular-nums ${
                                p.ovrPenalty < 0 ? 'text-amber-400' : 'text-white'
                              }`}
                            >
                              {p.effectiveOvr}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bench Substitutes */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular font-extrabold uppercase tracking-wider text-slate-300">
                    <span>Substitutes Bench (Select Sub On)</span>
                    <span className="text-[#1DF59C]">SUB ON</span>
                  </div>
                  <div className="flex flex-col gap-1.5 max-h-[48dvh] overflow-y-auto pr-1">
                    {subState.bench.length === 0 ? (
                      <div className="p-6 rounded-xl bg-[#101929] border border-white/10 text-center text-xs text-slate-400">
                        No remaining bench substitutes available.
                      </div>
                    ) : (
                      subState.bench.map((b) => {
                        const isSelected = inPlayer?.id === b.id;
                        const fitPen = outPlayer
                          ? getPositionOvrPenalty(b.position, outPlayer.slotPosition || outPlayer.position)
                          : 0;
                        const effOvr = Math.max(40, b.ovr + fitPen);
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setSelectedSubInId(b.id)}
                            className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[#0C2B20] border-[#1DF59C] text-white'
                                : 'bg-[#101929] border-white/10 hover:border-white/25 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-9 py-1 rounded bg-[#070B12] border border-white/15 text-center font-mono-tabular text-[11px] font-black text-[#C8FF29] shrink-0">
                                {b.position}
                              </span>
                              <div className="min-w-0">
                                <div className="font-display text-base font-extrabold uppercase truncate leading-none">
                                  {b.shirtName}
                                </div>
                                <div className="text-[10px] font-mono-tabular text-emerald-300 mt-0.5 flex items-center gap-1.5">
                                  <span>100% FRESH</span>
                                  {outPlayer && fitPen < 0 && (
                                    <span className="text-amber-300 font-bold">
                                      ({fitPen} IN {outPlayer.slotPosition || outPlayer.position})
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`font-display text-xl font-black tabular-nums ${
                                  fitPen < 0 ? 'text-amber-400' : 'text-[#1DF59C]'
                                }`}
                              >
                                {effOvr}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="px-4 sm:px-6 py-3 bg-[#080D16] border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (subState.postGoalPromptActive) {
                      onDismissSubPrompt?.();
                    } else {
                      setSubDrawerOpen(false);
                    }
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#162033] hover:bg-[#1E2B44] border border-white/15 text-slate-100 font-display text-base font-extrabold uppercase tracking-wide whitespace-nowrap cursor-pointer"
                >
                  {subState.postGoalPromptActive ? 'Continue Kickoff (No Sub)' : 'Back to Pause'}
                </button>

                <button
                  type="button"
                  disabled={!canConfirmSub}
                  onClick={() => {
                    if (!outPlayer || !inPlayer || !onMakeSubstitution) return;
                    onMakeSubstitution(
                      outPlayer.id,
                      inPlayer.id,
                      Boolean(subState.postGoalPromptActive),
                    );
                    setSubDrawerOpen(false);
                    setSelectedSubOutId(null);
                    setSelectedSubInId(null);
                  }}
                  className={`min-h-[44px] flex-1 sm:flex-none px-5 py-2 rounded-xl font-display text-lg font-black uppercase tracking-wide flex items-center justify-center gap-2 whitespace-nowrap transition-all ${
                    canConfirmSub
                      ? 'bg-[#C8FF29] hover:bg-[#d8ff66] text-[#07090E] cursor-pointer shadow-[0_0_20px_rgba(200,255,41,0.35)]'
                      : 'bg-white/10 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <ArrowLeftRight className="w-4 h-4 shrink-0" />
                  <span>
                    {inPlayer && outPlayer
                      ? `SUB ON ${inPlayer.shirtName} FOR ${outPlayer.shirtName}${projectedPenalty < 0 ? ` (${projectedPenalty})` : ''}`
                      : 'CONFIRM SUBSTITUTION'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* PAUSE OR FULL-TIME MATCH REPORT OVERLAY */}
      {(hud.paused || hud.fullTime) && !subModalVisible && (
        <div className="fixed inset-0 z-40 pointer-events-auto bg-[#050B10]/88 flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-[#071119] fc-diagonal-slash border border-[#1DF59C]/45 shadow-[0_24px_64px_rgba(0,0,0,0.85)] p-4 sm:p-5">
            <div className="text-center border-b border-white/12 pb-4">
              <div className="inline-block px-3 py-0.5 fc-crest-clip bg-[#1DF59C] text-[#03120B] text-[10px] font-mono-tabular font-black uppercase tracking-widest">
                {hud.fullTime
                  ? hud.isFriendMatch
                    ? `FRIEND MATCH FULL TIME · ROOM ${hud.friendRoomCode || ''}`
                    : hud.mode === 'vs_attack'
                    ? 'VS ATTACK FULL TIME · 90S SHOOTOUT'
                    : 'FULL TIME MATCH REPORT'
                  : hud.isFriendMatch
                  ? 'LIVE FRIEND MATCH · PAUSE MENU'
                  : hud.mode === 'vs_attack'
                  ? 'VS ATTACK PAUSED'
                  : 'MATCH PAUSED'}
              </div>
              {hud.friendPeerLeftMsg && (
                <div className="mt-2 px-3 py-2 rounded-lg bg-red-500/15 border border-red-400/40 text-xs font-semibold text-red-200">
                  {hud.friendPeerLeftMsg}
                </div>
              )}
              {hud.mode !== 'practice' ? (
                <>
                  <div className="flex items-center justify-center gap-4 sm:gap-6 mt-2">
                    <div className="text-right">
                      <div className="font-display text-xl sm:text-2xl font-bold text-white uppercase">
                        {hud.isFriendMatch
                          ? `${hud.friendHomeName || 'HOME'}${hud.friendSide === 'home' ? ' (YOU)' : ''}`
                          : hud.mode === 'vs_attack'
                          ? 'YOU'
                          : 'HOME XI'}
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-400">
                        {hud.isFriendMatch ? 'Blue Kit' : homeTeamLabel}
                      </div>
                    </div>
                    <div className="font-display text-4xl sm:text-5xl font-extrabold text-[#C8FF29] tabular-nums">
                      {hud.homeScore} - {hud.awayScore}
                    </div>
                    <div className="text-left">
                      <div className="font-display text-xl sm:text-2xl font-bold text-white uppercase">
                        {hud.isFriendMatch
                          ? `${hud.friendAwayName || 'FRIEND'}${hud.friendSide === 'away' ? ' (YOU)' : ''}`
                          : hud.mode === 'vs_attack'
                          ? 'OPPONENT'
                          : 'WORLD XI'}
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-400">
                        {hud.isFriendMatch
                          ? 'Crimson Kit'
                          : hud.mode === 'vs_attack'
                          ? `${hud.vsAttack?.chanceNumber ?? 0} Chances Played`
                          : 'Mbappé · Haaland · Jude'}
                      </div>
                    </div>
                  </div>
                  {hud.fullTime && lastMatchReward !== null && (
                    <div className="mt-3 inline-flex flex-wrap items-center justify-center gap-2 px-4 py-1.5 rounded-lg bg-[#F5D27A]/15 border border-[#F5D27A]/50 text-[#FFE28A] font-mono-tabular text-xs font-extrabold uppercase tracking-wider">
                      {hud.eventType === 'laliga'
                        ? 'LA LIGA EVENT: '
                        : hud.eventType === 'ballondor'
                        ? "BALLON D'OR EVENT BONUS: "
                        : (hud.isFriendMatch && hud.friendSide === 'away'
                            ? hud.awayScore > hud.homeScore
                            : hud.homeScore > hud.awayScore)
                        ? 'VICTORY BONUS: '
                        : 'MATCH BONUS: '}
                      +{lastMatchReward.toLocaleString()} GEMS
                      {lastMatchRankPoints ? ` · +${lastMatchRankPoints} RANK UP PTS` : ''} AUTOSAVED TO CLUB
                    </div>
                  )}
                  {hud.fullTime && hud.mode === 'vs_attack' && lastVsAttackOutcome && (
                    <div className="mt-2.5 p-3 rounded-xl bg-[#091229] border border-cyan-400/30 flex flex-wrap items-center justify-center gap-3 text-xs font-mono-tabular">
                      {lastVsAttackOutcome.isRanked ? (
                        <>
                          <span className="font-extrabold text-white">
                            {lastVsAttackOutcome.newDivisionName} · ★{lastVsAttackOutcome.newStars}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-black ${
                              lastVsAttackOutcome.starsDelta > 0
                                ? 'bg-[#34f5a3]/20 text-[#34f5a3]'
                                : lastVsAttackOutcome.protectionReason
                                  ? 'bg-cyan-500/20 text-cyan-300'
                                  : lastVsAttackOutcome.starsDelta < 0
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            {lastVsAttackOutcome.starsDelta > 0
                              ? `+${lastVsAttackOutcome.starsDelta} ★${lastVsAttackOutcome.streakApplied ? ' (2x STREAK!)' : ''}`
                              : lastVsAttackOutcome.protectionReason === 'CHECKPOINT'
                                ? 'CHECKPOINT PROTECTED (0 ★ LOST)'
                                : lastVsAttackOutcome.protectionReason === 'DIVISION_FLOOR'
                                  ? 'FLOOR PROTECTED (NO RELEGATION)'
                                  : lastVsAttackOutcome.starsDelta < 0
                                    ? `${lastVsAttackOutcome.starsDelta} ★`
                                    : 'DRAW (0 ★)'}
                          </span>
                          {lastVsAttackOutcome.promoted && (
                            <span className="px-2 py-0.5 rounded bg-amber-400 text-[#120d02] font-black">
                              PROMOTED! +{lastVsAttackOutcome.promotionBonusGems.toLocaleString()}G
                            </span>
                          )}
                          <span className="text-slate-300">
                            Weekly Wins: <strong className="text-white">{lastVsAttackOutcome.weeklyWins}/7</strong>
                          </span>
                        </>
                      ) : (
                        <span className="text-slate-300">
                          UNRANKED EXHIBITION · Division Rank &amp; Stars Unchanged
                        </span>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white mt-1">
                  Practice Arena
                </h2>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-1.5 text-xs font-mono-tabular">
              {[
                ['Possession', `${homePossPct}%`, `${awayPossPct}%`],
                ['Shots (On Target)', `${hud.stats.homeShots} (${hud.stats.homeOnTarget})`, `${hud.stats.awayShots} (${hud.stats.awayOnTarget})`],
                ['Goalkeeper Saves', `${hud.stats.homeSaves}`, `${hud.stats.awaySaves}`],
                ['Passes Completed', `${hud.stats.homePasses}`, `${hud.stats.awayPasses}`],
                ['Top Shot Speed', `${hud.stats.topShotKmh} KM/H`, '—'],
              ].map(([label, left, right]) => (
                <div
                  key={label}
                  className="grid grid-cols-3 items-center py-2 px-3 bg-[#050B10]/90 border border-white/10"
                >
                  <span className="font-bold text-[#1DF59C] tabular-nums">{left}</span>
                  <span className="text-center text-slate-300 font-sans font-semibold">{label}</span>
                  <span className="text-right font-bold text-white tabular-nums">{right}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mt-5">
              {!hud.fullTime && (
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="min-h-[44px] py-2.5 px-4 fc-btn-primary text-lg flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  Resume
                </button>
              )}
              {!hud.fullTime && subCanMake && subState && (
                <button
                  type="button"
                  onClick={() => setSubDrawerOpen(true)}
                  className="min-h-[44px] py-2.5 px-4 bg-[#072030] text-[#38BDF8] border border-[#38BDF8]/50 hover:border-[#38BDF8] font-display text-lg font-black italic uppercase tracking-wide flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4 shrink-0" />
                  Subs ({subState.maxSubs - subState.subsUsed})
                </button>
              )}
              {(!hud.isFriendMatch || hud.fullTime) && !hud.friendPeerLeftMsg && (
                <button
                  type="button"
                  onClick={onRestartMatch}
                  className={`min-h-[44px] py-2.5 px-4 font-display text-lg font-black italic uppercase tracking-wide flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    hud.fullTime
                      ? 'sm:col-span-2 lg:col-span-2 fc-btn-primary'
                      : 'bg-[#0C1923] text-white border border-white/15 hover:border-[#1DF59C]/55'
                  }`}
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  {hud.fullTime ? 'Rematch' : 'Restart'}
                </button>
              )}
              <button
                type="button"
                onClick={onExitToMenu}
                className="min-h-[44px] py-2.5 px-4 bg-[#0C1923] text-white border border-white/15 hover:border-[#1DF59C]/55 font-display text-lg font-black italic uppercase tracking-wide flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Home className="w-4 h-4 shrink-0" />
                {hud.isFriendMatch ? 'Leave Match' : 'Main Menu'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
