import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpCircle,
  CheckCircle2,
  ChevronLeft,
  Gem,
  Gift,
  Sparkles,
  Ticket,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  getBoxNextCostGems,
  getPeleBoxRewardsWithOdds,
  OpenPeleBoxResult,
} from '../game/clubStore';
import { PLAYERS } from '../game/legends';
import { CardTier, ClubState } from '../game/types';
import { DraftVoucherCard, DraftVoucherIcon } from './DraftVoucherBadge';
import { PlayerCard } from './PlayerCard';

export interface BoxOpeningViewProps {
  club: ClubState;
  muted: boolean;
  onPullBox: () => OpenPeleBoxResult | null;
  onPlayRevealAudio?: (tier: CardTier) => void;
  onGoToClub: () => void;
  onOpenDraft: () => void;
  onBack: () => void;
}

type BoxStage = 'lobby' | 'opening' | 'reveal';

const BOX_COST_LADDER = [0, 2000, 5000, 10000, 20000, 40000];

export const BoxOpeningView: React.FC<BoxOpeningViewProps> = ({
  club,
  muted,
  onPullBox,
  onPlayRevealAudio,
  onGoToClub,
  onOpenDraft,
  onBack,
}) => {
  const [stage, setStage] = useState<BoxStage>('lobby');
  const [lastResult, setLastResult] = useState<OpenPeleBoxResult | null>(null);
  const [videoMuted, setVideoMuted] = useState(muted);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const pullsCount = club.boxState?.pullsCount ?? 0;
  const nextCost = getBoxNextCostGems(pullsCount);
  const rewardsWithOdds = getPeleBoxRewardsWithOdds(club);
  const remainingCount = rewardsWithOdds.filter((r) => !r.claimed).length;
  const peleCard = PLAYERS.pele_124 || PLAYERS.pele;
  const peleEntry = rewardsWithOdds.find((r) => r.id === 'box_pele_124');
  const peleClaimed = Boolean(peleEntry?.claimed);
  const peleGuaranteedNext = !peleClaimed && remainingCount === 1;

  useEffect(() => {
    setVideoMuted(muted);
  }, [muted]);

  useEffect(() => {
    if (stage !== 'opening') return;
    const v = videoRef.current;
    if (v) {
      v.currentTime = 0;
      v.muted = videoMuted;
      v.play().catch(() => {
        if (videoRef.current) {
          videoRef.current.muted = true;
          setVideoMuted(true);
          videoRef.current.play().catch(() => {});
        }
      });
    }
    const safetyTimer = window.setTimeout(() => {
      setStage((cur) => (cur === 'opening' ? 'reveal' : cur));
    }, 7100);
    return () => window.clearTimeout(safetyTimer);
  }, [stage]);

  useEffect(() => {
    if (stage === 'reveal' && lastResult && onPlayRevealAudio) {
      const tier: CardTier =
        lastResult.reward.kind === 'pele'
          ? 'icon'
          : lastResult.wonPlayer?.tier ?? 'hero';
      onPlayRevealAudio(tier);
    }
  }, [stage, lastResult]);

  const handleOpenBox = () => {
    setErrorMsg(null);
    if (remainingCount === 0) return;
    if (club.gems < nextCost) {
      setErrorMsg(`Need ${nextCost.toLocaleString()} Gems to open Try #${pullsCount + 1}.`);
      return;
    }
    const res = onPullBox();
    if (!res) return;
    setLastResult(res);
    setStage('opening');
  };

  const renderRewardIcon = (kind: string, isGrand?: boolean) => {
    if (kind === 'pele' || isGrand) return <Trophy className="w-5 h-5 text-[#FFE28A]" />;
    if (kind === 'vouchers') return <DraftVoucherIcon className="w-7 h-5" />;
    if (kind === 'rup') return <ArrowUpCircle className="w-5 h-5 text-[#10B981]" />;
    return <Sparkles className="w-5 h-5 text-[#38BDF8]" />;
  };

  const formatChance = (pct: number) => {
    if (pct <= 0) return '0%';
    if (pct >= 99.9) return '100%';
    if (pct < 0.05) return `${pct.toFixed(3)}%`;
    return `${pct.toFixed(1)}%`;
  };

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-auto flex flex-col overflow-hidden select-none"
      style={{ background: 'var(--app-bg)', color: 'var(--app-text)' }}
    >
      {/* Top Bar */}
      <header
        className="relative z-20 flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-3 border-b backdrop-blur-md shrink-0"
        style={{ background: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wide text-white leading-none">
                PELÉ 124 <span className="text-[#F5D27A]">FC BOX</span>
              </h1>
              <span className="px-2 py-0.5 rounded bg-[#F5D27A]/20 border border-[#F5D27A]/60 text-[#FFE28A] font-mono-tabular text-[10px] font-black uppercase tracking-widest">
                ELIMINATION POOL
              </span>
            </div>
            <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-slate-300 mt-0.5">
              Zero Duplicates · Guaranteed Pelé 124 If Last Reward Remaining
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="min-h-[38px] px-3 py-1 rounded-lg bg-[#052920] border border-[#10B981]/50 flex items-center gap-1.5">
            <DraftVoucherIcon className="w-6 h-4 shrink-0" />
            <span className="font-mono-tabular text-xs font-black text-[#6EE7B7] tabular-nums">
              {club.draftVouchers ?? 0}
            </span>
          </div>

          <div className="min-h-[38px] px-3 py-1 rounded-lg bg-[#1A1320] border border-rose-400/45 flex items-center gap-1.5">
            <Gem className="w-4 h-4 text-rose-400" />
            <span className="font-mono-tabular text-xs font-black text-white tabular-nums">
              {club.gems.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenDraft}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#10B981] hover:brightness-110 text-[#03140D] font-display text-sm font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Ticket className="w-4 h-4" />
            Drafts
          </button>

          <button
            type="button"
            onClick={onGoToClub}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-display text-sm font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4" />
            My Club
          </button>
        </div>
      </header>

      {/* ================================================================= */}
      {/* STAGE 1: BOX OPENING VIDEO ANIMATION                              */}
      {/* ================================================================= */}
      {stage === 'opening' && (
        <div className="relative flex-1 min-h-0 bg-black flex items-center justify-center overflow-hidden">
          <video
            ref={videoRef}
            src={
              lastResult?.reward.kind === 'pele' || lastResult?.reward.kind === 'player_pack'
                ? '/videos/fc-mobile-box-gold.mp4'
                : '/videos/fc-mobile-box.mp4'
            }
            autoPlay
            playsInline
            muted={videoMuted}
            onEnded={() => setStage('reveal')}
            onError={() => setStage('reveal')}
            className="w-full h-full object-cover"
          />

          <div className="absolute top-4 right-4 z-30 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !videoMuted;
                setVideoMuted(next);
                if (videoRef.current) videoRef.current.muted = next;
              }}
              aria-label={videoMuted ? 'Unmute Box Audio' : 'Mute Box Audio'}
              className="w-10 h-10 rounded-xl bg-black/75 border border-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              {videoMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                if (videoRef.current) videoRef.current.pause();
                setStage('reveal');
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-black/80 hover:bg-black border border-white/30 text-white font-display text-sm font-black uppercase tracking-wider cursor-pointer"
            >
              Reveal Reward →
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STAGE 2: LOBBY & STAGE 3: REVEAL + UPDATED REWARD BOARD           */}
      {/* ================================================================= */}
      {stage !== 'opening' && (
        <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT 5 COLS: Hero Reveal OR Pelé 124 Showcase + Pull Button */}
            <section className="lg:col-span-5 rounded-2xl border border-[#F5D27A]/55 bg-gradient-to-b from-[#1B1306] via-[#140F08] to-[#0A0E17] p-5 flex flex-col items-center text-center gap-4 shadow-2xl">
              {stage === 'reveal' && lastResult ? (
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="w-full flex flex-col items-center gap-3"
                >
                  <span className="px-3 py-1 rounded-md bg-[#F5D27A] text-[#1C1202] font-mono-tabular text-xs font-black uppercase tracking-widest shadow">
                    BOX OPENED · REWARD UNLOCKED!
                  </span>

                  <h2 className="font-display text-3xl sm:text-4xl font-black uppercase text-white leading-none">
                    {lastResult.reward.label}
                  </h2>

                  <div className="py-2 flex items-center justify-center">
                    {lastResult.wonPlayer ? (
                      <PlayerCard
                        player={lastResult.wonPlayer}
                        size="lg"
                        variant={lastResult.wonPlayer.cardVariant ?? 'legends'}
                        isNew={lastResult.isNewPlayer}
                        duplicateGems={lastResult.duplicateGems}
                      />
                    ) : lastResult.reward.kind === 'vouchers' ? (
                      <DraftVoucherCard quantity={lastResult.reward.amount} size="lg" />
                    ) : (
                      <div className="px-8 py-6 rounded-2xl bg-[#07261E] border-2 border-[#10B981] flex flex-col items-center gap-2 shadow-xl">
                        <ArrowUpCircle className="w-12 h-12 text-[#10B981]" />
                        <span className="font-display text-4xl font-black text-[#6EE7B7] tabular-nums">
                          +{(lastResult.reward.amount ?? 1200).toLocaleString()} RUP
                        </span>
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-slate-300 max-w-sm">
                    {lastResult.reward.subtitle}. Removed permanently from the box pool!
                  </p>
                </motion.div>
              ) : (
                <div className="w-full flex flex-col items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded bg-[#F5D27A]/20 border border-[#F5D27A]/60 text-[#FFE28A] font-mono-tabular text-[10px] font-black uppercase tracking-widest">
                      GRAND PRIZE · {peleClaimed ? 'CLAIMED!' : peleGuaranteedNext ? '100% GUARANTEED!' : '0.005% BASE ODDS'}
                    </span>
                  </div>

                  <PlayerCard
                    player={peleCard}
                    size="lg"
                    variant="legends"
                    inLineup={club.ownedIds.includes(peleCard.id)}
                  />

                  <p className="text-xs text-slate-300 max-w-sm leading-relaxed">
                    Open up to 6 times—claimed prizes are crossed out permanently so Pelé 124 is 100% guaranteed if he remains the final box.
                  </p>
                </div>
              )}

              {/* Escalating Price Ladder */}
              <div className="w-full pt-2 border-t border-white/10">
                <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-slate-400 mb-2">
                  Escalating Try Price ({pullsCount}/6 Opened)
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {BOX_COST_LADDER.map((c, idx) => {
                    const done = idx < pullsCount;
                    const current = idx === pullsCount;
                    return (
                      <div
                        key={idx}
                        className={`rounded-lg py-1.5 px-1 text-center font-mono-tabular text-[10px] font-black border tabular-nums ${
                          done
                            ? 'bg-[#10B981]/20 border-[#10B981]/45 text-[#6EE7B7] line-through'
                            : current
                            ? 'bg-[#F5D27A] border-white text-[#1C1202] shadow'
                            : 'bg-black/40 border-white/10 text-slate-400'
                        }`}
                      >
                        {c === 0 ? 'FREE' : `${c / 1000}K`}
                      </div>
                    );
                  })}
                </div>
              </div>

              {errorMsg && (
                <div className="w-full px-3 py-2 rounded-lg bg-rose-500/20 border border-rose-400/50 text-xs font-bold text-rose-200">
                  {errorMsg}
                </div>
              )}

              {/* Primary Pull CTA */}
              {remainingCount > 0 ? (
                <button
                  type="button"
                  onClick={handleOpenBox}
                  className="min-h-[52px] w-full px-6 py-3 rounded-xl bg-gradient-to-r from-[#FFF1B8] via-[#F5D27A] to-[#D99B26] hover:brightness-105 text-[#1C1202] font-display text-xl font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-[0_10px_30px_rgba(245,210,122,0.35)] whitespace-nowrap"
                >
                  <Gift className="w-5 h-5" />
                  {nextCost === 0 ? (
                    <span>OPEN BOX · FREE (TRY 1)</span>
                  ) : (
                    <span className="flex items-center gap-1.5 tabular-nums">
                      OPEN TRY #{pullsCount + 1} · {nextCost.toLocaleString()} GEMS
                    </span>
                  )}
                </button>
              ) : (
                <div className="w-full px-4 py-3 rounded-xl bg-[#10B981]/20 border border-[#10B981]/50 text-[#6EE7B7] font-display text-lg font-black uppercase">
                  ALL 6 BOX REWARDS CLAIMED!
                </div>
              )}
            </section>

            {/* RIGHT 7 COLS: Full Reward Pool + Live Non-Repeating Odds Checklist */}
            <section
              className="lg:col-span-7 rounded-2xl border p-5 flex flex-col gap-3.5 shadow-xl"
              style={{ background: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-display text-2xl font-black uppercase tracking-wide text-white leading-none">
                    ALL POSSIBLE BOX REWARDS ({remainingCount}/6 LEFT)
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    After every pull, claimed items are eliminated and cannot drop again.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-lg bg-black/45 border border-[#F5D27A]/40 font-mono-tabular text-xs font-black text-[#FFE28A] tabular-nums">
                  {peleGuaranteedNext
                    ? 'PELÉ 124 = 100% NEXT!'
                    : peleClaimed
                    ? 'PELÉ 124 CLAIMED'
                    : 'PELÉ ODDS: 0.005%'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {rewardsWithOdds.map((item) => {
                  const isJustWon = stage === 'reveal' && lastResult?.reward.id === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl p-3.5 border flex items-center justify-between gap-3 transition-all ${
                        isJustWon
                          ? 'bg-gradient-to-r from-[#2D2109] to-[#1A2A1A] border-[#F5D27A] ring-2 ring-[#F5D27A]/60'
                          : item.claimed
                          ? 'bg-black/35 border-white/10 opacity-60'
                          : item.isGrandPrize
                          ? 'bg-gradient-to-r from-[#291B07] to-[#17120A] border-[#F5D27A]/70 shadow-lg'
                          : 'bg-black/40 border-white/15'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                            item.claimed
                              ? 'bg-[#10B981]/20 border-[#10B981]/50 text-[#6EE7B7]'
                              : item.isGrandPrize
                              ? 'bg-[#F5D27A]/20 border-[#F5D27A]'
                              : 'bg-white/8 border-white/15'
                          }`}
                        >
                          {item.claimed ? (
                            <CheckCircle2 className="w-5 h-5 text-[#10B981]" />
                          ) : (
                            renderRewardIcon(item.kind, item.isGrandPrize)
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`font-display text-lg font-black uppercase leading-tight truncate ${
                                item.claimed
                                  ? 'line-through text-slate-400'
                                  : item.isGrandPrize
                                  ? 'text-[#FFE28A]'
                                  : 'text-white'
                              }`}
                            >
                              {item.label}
                            </span>
                            {isJustWon && (
                              <span className="px-1.5 py-0.5 rounded bg-[#F5D27A] text-[#1C1202] font-mono-tabular text-[9px] font-black uppercase">
                                WON!
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">{item.subtitle}</div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {item.claimed ? (
                          <span className="px-2 py-1 rounded bg-[#10B981]/20 border border-[#10B981]/45 text-[#6EE7B7] font-mono-tabular text-[10px] font-black uppercase">
                            CLAIMED
                          </span>
                        ) : (
                          <div className="flex flex-col items-end">
                            <span
                              className={`font-mono-tabular text-sm font-black tabular-nums ${
                                item.isGrandPrize ? 'text-[#FFE28A]' : 'text-[#10B981]'
                              }`}
                            >
                              {formatChance(item.liveChancePct)}
                            </span>
                            <span className="text-[9px] font-mono-tabular uppercase text-slate-400">
                              LIVE ODDS
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </main>
      )}
    </div>
  );
};
