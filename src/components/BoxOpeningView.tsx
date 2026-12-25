import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpCircle,
  Check,
  ChevronLeft,
  Clock,
  Hexagon,
  Home,
  Info,
  ShoppingCart,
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

const REWARD_DISPLAY_ORDER = [
  'box_pele_124',
  'box_pack_120_124',
  'box_vouchers_25',
  'box_vouchers_20',
  'box_vouchers_5',
  'box_rup_1200',
] as const;

const GOLD_REWARD_IDS = new Set<string>([
  'box_pele_124',
  'box_pack_120_124',
  'box_vouchers_25',
]);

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
  const [activeVideoKind, setActiveVideoKind] = useState<'gold' | 'standard'>('standard');
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const goldVideoRef = useRef<HTMLVideoElement | null>(null);
  const stdVideoRef = useRef<HTMLVideoElement | null>(null);
  const revealTimerRef = useRef<number | null>(null);

  const pullsCount = club.boxState?.pullsCount ?? 0;
  const nextCost = getBoxNextCostGems(pullsCount);
  const rewardsWithOdds = getPeleBoxRewardsWithOdds(club);
  const rewardMap = new Map(rewardsWithOdds.map((r) => [r.id, r]));
  const orderedRewards = REWARD_DISPLAY_ORDER.map((id) => rewardMap.get(id)).filter(
    (item): item is NonNullable<typeof item> => Boolean(item),
  );
  const remainingCount = rewardsWithOdds.filter((r) => !r.claimed).length;
  const peleCard = {
    ...(PLAYERS.pele_124 || PLAYERS.pele),
    photoUrl: '/players/pele_fullbody.jpg',
  };

  const getActiveVideo = (kind: 'gold' | 'standard' = activeVideoKind): HTMLVideoElement | null =>
    kind === 'gold' ? goldVideoRef.current : stdVideoRef.current;

  const stopAllVideos = () => {
    [goldVideoRef.current, stdVideoRef.current].forEach((el) => {
      if (!el) return;
      try {
        el.pause();
      } catch {
        // ignore media pause errors
      }
    });
  };

  const clearRevealTimer = () => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  };

  const goToReveal = () => {
    clearRevealTimer();
    stopAllVideos();
    setVideoPlaying(false);
    setStage((cur) => (cur === 'opening' ? 'reveal' : cur));
  };

  useEffect(() => {
    setVideoMuted(muted);
  }, [muted]);

  useEffect(() => {
    const onHidden = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        stopAllVideos();
      }
    };
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', stopAllVideos);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', stopAllVideos);
      clearRevealTimer();
      stopAllVideos();
    };
  }, []);

  useEffect(() => {
    if (stage !== 'opening') return;
    clearRevealTimer();
    // Generous safety timeout so slow buffering never traps the player, while letting full 6.4s clip finish
    revealTimerRef.current = window.setTimeout(() => {
      goToReveal();
    }, 9500);
    return () => {
      clearRevealTimer();
    };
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

    const kind: 'gold' | 'standard' =
      res.reward.kind === 'pele' || res.reward.kind === 'player_pack' ? 'gold' : 'standard';

    setLastResult(res);
    setActiveVideoKind(kind);
    setVideoError(false);
    setVideoPlaying(false);
    setStage('opening');

    // Start playback synchronously inside the click gesture so Safari/Chrome never block it
    stopAllVideos();
    const targetVideo = getActiveVideo(kind);
    if (!targetVideo) {
      setVideoError(true);
      clearRevealTimer();
      revealTimerRef.current = window.setTimeout(() => goToReveal(), 1800);
      return;
    }

    try {
      if (targetVideo.readyState >= 1) {
        targetVideo.currentTime = 0;
      } else {
        targetVideo.load();
      }
      targetVideo.muted = videoMuted;
      targetVideo.defaultMuted = videoMuted;
      targetVideo.volume = 1.0;

      const p = targetVideo.play();
      if (p !== undefined) {
        p.catch(() => {
          // Retry muted immediately if browser autoplay policy rejected unmuted audio
          targetVideo.muted = true;
          targetVideo.defaultMuted = true;
          setVideoMuted(true);
          targetVideo.play().catch(() => {
            setVideoError(true);
            clearRevealTimer();
            revealTimerRef.current = window.setTimeout(() => goToReveal(), 1800);
          });
        });
      }
    } catch {
      setVideoError(true);
      clearRevealTimer();
      revealTimerRef.current = window.setTimeout(() => goToReveal(), 1800);
    }
  };

  const renderRewardArt = (rewardId: string, isPeleGuaranteedNext: boolean) => {
    if (rewardId === 'box_pele_124') {
      return (
        <div className="relative h-full flex items-center justify-center scale-[0.86] sm:scale-[0.94]">
          <PlayerCard
            player={peleCard}
            size="sm"
            variant="legends"
          />
          {isPeleGuaranteedNext && (
            <span className="absolute -top-1 -left-2 z-20 px-1.5 py-0.5 rounded bg-emerald-600 text-white font-mono-tabular text-[9px] font-black uppercase shadow">
              100%
            </span>
          )}
        </div>
      );
    }

    if (rewardId === 'box_pack_120_124') {
      return (
        <img
          src="/icons/fc/pack.png"
          alt="120–124 Player Pack"
          referrerPolicy="no-referrer"
          className="w-16 h-20 sm:w-20 sm:h-24 object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)]"
        />
      );
    }

    if (
      rewardId === 'box_vouchers_25' ||
      rewardId === 'box_vouchers_20' ||
      rewardId === 'box_vouchers_5'
    ) {
      return <DraftVoucherIcon className="w-16 h-12 sm:w-20 sm:h-14 drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)]" />;
    }

    return (
      <img
        src="/icons/fc/shards.png"
        alt="Rank Up Points"
        referrerPolicy="no-referrer"
        className="w-20 h-16 sm:w-24 sm:h-18 object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)]"
      />
    );
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-auto flex flex-col overflow-hidden select-none bg-[#F5F1E6] text-[#1A1307]">
      {/* PRELOADED VIDEO OPENING STAGE (stays mounted so frame 1 is buffered before clicking Open) */}
      <div
        className={
          stage === 'opening'
            ? 'fixed inset-0 z-40 bg-[#0B0802] flex items-center justify-center overflow-hidden'
            : 'fixed -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none overflow-hidden'
        }
        aria-hidden={stage !== 'opening'}
      >
        {/* Golden animated loading / fallback stage so users never stare at a black screen */}
        {stage === 'opening' && (!videoPlaying || videoError) && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_45%,#5C3F0E_0%,#1F1505_52%,#070502_100%)] text-center p-6">
            <motion.div
              animate={{ scale: [0.95, 1.08, 0.95], rotate: [0, 6, -6, 0] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
              className="w-24 h-24 rounded-2xl border-2 border-[#FDE047] bg-gradient-to-br from-[#FDE68A] via-[#D97706] to-[#451A03] flex items-center justify-center shadow-[0_0_60px_rgba(250,204,21,0.6)]"
            >
              <img
                src="/icons/fc/pack.png"
                alt=""
                referrerPolicy="no-referrer"
                className="w-16 h-16 object-contain drop-shadow"
              />
            </motion.div>
            <div className="mt-5 font-display text-2xl sm:text-3xl font-black uppercase tracking-wider text-[#FDE68A]">
              {videoError ? 'Opening Legends Box!' : 'Loading Box Reveal...'}
            </div>
            <div className="mt-1 font-mono-tabular text-xs uppercase tracking-widest text-amber-200/75">
              {videoError ? 'Preparing your reward' : 'Syncing HD animation'}
            </div>
          </div>
        )}

        <video
          ref={goldVideoRef}
          src="/videos/fc-mobile-box-gold.mp4"
          preload="auto"
          playsInline
          muted={videoMuted}
          onPlaying={() => {
            if (activeVideoKind === 'gold') {
              setVideoPlaying(true);
              setVideoError(false);
            }
          }}
          onEnded={() => {
            if (activeVideoKind === 'gold') goToReveal();
          }}
          onError={() => {
            if (stage === 'opening' && activeVideoKind === 'gold') {
              setVideoError(true);
              clearRevealTimer();
              revealTimerRef.current = window.setTimeout(() => goToReveal(), 1600);
            }
          }}
          className={`absolute inset-0 z-20 w-full h-full object-cover transition-opacity duration-200 ${
            stage === 'opening' && activeVideoKind === 'gold' && videoPlaying && !videoError
              ? 'opacity-100'
              : 'opacity-0 pointer-events-none'
          }`}
        />

        <video
          ref={stdVideoRef}
          src="/videos/fc-mobile-box.mp4"
          preload="auto"
          playsInline
          muted={videoMuted}
          onPlaying={() => {
            if (activeVideoKind === 'standard') {
              setVideoPlaying(true);
              setVideoError(false);
            }
          }}
          onEnded={() => {
            if (activeVideoKind === 'standard') goToReveal();
          }}
          onError={() => {
            if (stage === 'opening' && activeVideoKind === 'standard') {
              setVideoError(true);
              clearRevealTimer();
              revealTimerRef.current = window.setTimeout(() => goToReveal(), 1600);
            }
          }}
          className={`absolute inset-0 z-20 w-full h-full object-cover transition-opacity duration-200 ${
            stage === 'opening' && activeVideoKind === 'standard' && videoPlaying && !videoError
              ? 'opacity-100'
              : 'opacity-0 pointer-events-none'
          }`}
        />

        {stage === 'opening' && (
          <div className="absolute top-4 right-4 z-30 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !videoMuted;
                setVideoMuted(next);
                const el = getActiveVideo();
                if (el) {
                  el.muted = next;
                  el.defaultMuted = next;
                  if (!next && el.paused) {
                    el.play().catch(() => {});
                  }
                }
              }}
              className="w-10 h-10 rounded-xl bg-black/75 border border-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              {videoMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={goToReveal}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-black/80 hover:bg-black border border-white/30 text-white font-display text-sm font-black uppercase tracking-wider cursor-pointer"
            >
              Reveal Reward →
            </button>
          </div>
        )}
      </div>

      {/* LEGENDS BOX LOBBY & REVEAL */}
      {stage !== 'opening' && (
        <div className="relative flex-1 min-h-0 w-full flex overflow-hidden">
          {/* LEFT DIAGONAL LEGENDS GOLD & OBSIDIAN HERO PANEL */}
          <aside
            className="hidden md:flex relative w-[35%] max-w-[27rem] shrink-0 flex-col justify-between overflow-hidden z-10"
            style={{
              background:
                'linear-gradient(155deg, #0D0903 0%, #2B1D05 44%, #6D4C11 76%, #C69228 100%)',
              clipPath: 'polygon(0% 0%, 100% 0%, 75% 100%, 0% 100%)',
            }}
          >
            {/* Subtle Legends Crest Watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 top-14 font-display text-[6.5rem] font-black italic uppercase tracking-tighter leading-none text-[#FDE68A]/10 rotate-[-12deg] select-none whitespace-nowrap"
            >
              LEGENDS
            </div>

            {/* Top Left Back + Legends Box Title */}
            <div className="relative z-20 flex items-center gap-3 px-5 pt-4">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back"
                className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 border border-[#F5D27A]/40 text-white flex items-center justify-center cursor-pointer transition shrink-0"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div>
                <h1 className="font-display text-2xl lg:text-3xl font-black uppercase tracking-wide text-white leading-none drop-shadow">
                  Legends Box
                </h1>
                <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-[#FDE68A]">
                  124 OVR Icon Edition
                </span>
              </div>
            </div>

            {/* Hero Pelé Full-Body Image (NOT the card portrait) */}
            <div className="relative z-10 flex-1 min-h-0 flex items-end justify-center pr-8">
              <img
                src="/players/pele_fullbody.jpg"
                alt="Pelé Legends"
                referrerPolicy="no-referrer"
                className="w-[100%] h-[98%] object-cover object-[center_12%] drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)]"
                style={{
                  maskImage:
                    'radial-gradient(ellipse 84% 92% at 48% 42%, black 56%, transparent 98%), linear-gradient(to bottom, black 78%, transparent 100%)',
                  WebkitMaskImage:
                    'radial-gradient(ellipse 84% 92% at 48% 42%, black 56%, transparent 98%), linear-gradient(to bottom, black 78%, transparent 100%)',
                  maskComposite: 'intersect',
                  WebkitMaskComposite: 'source-in',
                }}
              />
            </div>

            {/* Frosted Obsidian-Gold Bottom Name & Timer Strip */}
            <div className="relative z-20 pb-5 pl-6 pr-16 flex flex-col items-start">
              <div className="w-full max-w-[14.5rem] rounded-lg bg-[#1A1204]/78 backdrop-blur-md border border-[#F5D27A]/50 px-4 py-2 text-center shadow-xl">
                <div className="font-display text-2xl font-black uppercase tracking-wider text-white leading-none">
                  PELÉ
                </div>
                <div className="font-mono-tabular text-xs font-extrabold text-[#FDE68A] mt-0.5">
                  124 OVR · ST · LEGENDS
                </div>
              </div>
              <div className="mt-2 ml-3 flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold text-[#FEF3C7]/90">
                <Clock className="w-3.5 h-3.5" />
                <span>Elimination Pool · 6 Rewards</span>
              </div>
            </div>
          </aside>

          {/* RIGHT CLEAN BOARD — ONLY THE 6 REAL OBTAINABLE REWARDS */}
          <main className="relative flex-1 min-w-0 flex flex-col justify-between px-3 sm:px-6 lg:px-8 py-3 overflow-y-auto">
            {/* Subtle Golden Crest Watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 right-12 w-72 h-72 rounded-[3rem] border-[26px] border-[#E7D5AE]/45 rotate-12 opacity-70"
            />

            {/* TOP HEADER / RESOURCE PILLS */}
            <header className="relative z-20 flex items-center justify-between gap-2 pb-2.5 shrink-0">
              <div className="flex md:hidden items-center gap-2">
                <button
                  type="button"
                  onClick={onBack}
                  className="w-8 h-8 rounded-full bg-[#2B1D05] text-[#FDE68A] flex items-center justify-center"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-display text-xl font-black uppercase text-[#2B1D05]">
                  Legends Box
                </span>
              </div>
              <div className="hidden md:block">
                <span className="font-mono-tabular text-[11px] font-extrabold uppercase tracking-widest text-[#785316]">
                  Available Rewards ({remainingCount}/6 Remaining)
                </span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 font-mono-tabular text-xs font-bold">
                <div className="px-2.5 py-1 rounded-full bg-white/90 border border-[#D4AF37]/40 shadow-sm flex items-center gap-1.5 text-slate-800">
                  <img
                    src="/icons/fc/shards.png"
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 object-contain"
                  />
                  <span className="tabular-nums">{(club.rankUpPoints ?? 0).toLocaleString()}</span>
                </div>
                <div className="px-2.5 py-1 rounded-full bg-white/90 border border-[#D4AF37]/40 shadow-sm flex items-center gap-1.5 text-slate-800">
                  <img
                    src="/icons/fc/gems.png"
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 object-contain"
                  />
                  <span className="tabular-nums">{club.gems.toLocaleString()}</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenDraft}
                  className="px-2.5 py-1 rounded-full bg-white/90 hover:bg-white border border-[#D4AF37]/40 shadow-sm flex items-center gap-1.5 text-slate-800 cursor-pointer"
                >
                  <Hexagon className="w-3.5 h-3.5 text-emerald-600 fill-emerald-500/20" />
                  <span className="tabular-nums">{club.draftVouchers ?? 0}</span>
                </button>
                <button
                  type="button"
                  onClick={onGoToClub}
                  aria-label="My Club"
                  className="w-8 h-8 rounded-full bg-white/85 hover:bg-white border border-[#D4AF37]/40 shadow-sm flex items-center justify-center text-slate-700 cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Home"
                  className="w-8 h-8 rounded-full bg-white/85 hover:bg-white border border-[#D4AF37]/40 shadow-sm flex items-center justify-center text-slate-700 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* REWARD REVEAL MODAL BANNER */}
            {stage === 'reveal' && lastResult && (
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className="relative z-30 mb-3 rounded-2xl bg-gradient-to-r from-[#140F06] via-[#2C1E06] to-[#140F06] border-2 border-[#FACC15] p-4 flex flex-wrap items-center justify-between gap-4 text-white shadow-2xl"
              >
                <div className="flex items-center gap-3">
                  {lastResult.wonPlayer ? (
                    <PlayerCard
                      player={lastResult.wonPlayer}
                      size="sm"
                      variant={lastResult.wonPlayer.cardVariant ?? 'legends'}
                      isNew={lastResult.isNewPlayer}
                    />
                  ) : lastResult.reward.kind === 'vouchers' ? (
                    <DraftVoucherCard quantity={lastResult.reward.amount} size="sm" />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-emerald-500/20 border border-emerald-400 flex items-center justify-center">
                      <ArrowUpCircle className="w-8 h-8 text-emerald-300" />
                    </div>
                  )}
                  <div>
                    <div className="text-[10px] font-mono-tabular font-black uppercase tracking-widest text-[#FDE047]">
                      Reward Claimed!
                    </div>
                    <div className="font-display text-2xl sm:text-3xl font-black uppercase leading-none">
                      {lastResult.reward.label}
                    </div>
                    <div className="text-xs text-amber-100/80 mt-0.5">{lastResult.reward.subtitle}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStage('lobby')}
                  className="px-4 py-2 rounded-full bg-[#FACC15] hover:bg-[#FDE047] text-[#1C1202] font-display text-sm font-black uppercase tracking-wider cursor-pointer"
                >
                  Continue
                </button>
              </motion.div>
            )}

            {/* 3×2 REAL REWARDS GRID — NO FAKE FILLER ITEMS */}
            <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center py-1">
              <div className="w-full max-w-[46rem] grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                {orderedRewards.map((item) => {
                  const isGold = GOLD_REWARD_IDS.has(item.id);
                  const isPele = item.id === 'box_pele_124';
                  const peleGuaranteedNext = isPele && !item.claimed && remainingCount === 1;
                  const oddsLabel = item.claimed
                    ? 'CLAIMED'
                    : `${item.liveChancePct < 0.05 ? item.liveChancePct.toFixed(3) : item.liveChancePct.toFixed(1)}%`;

                  return (
                    <div
                      key={item.id}
                      title={`${item.label} — ${item.subtitle}`}
                      className={`relative aspect-[1.05/1] rounded-2xl p-2.5 flex flex-col items-center justify-between overflow-hidden shadow-[0_12px_26px_rgba(28,18,2,0.22)] transition-transform ${
                        item.claimed ? 'opacity-45 grayscale-[0.55]' : 'hover:scale-[1.02]'
                      }`}
                      style={{
                        background: isGold
                          ? 'linear-gradient(155deg, #FEF3C7 0%, #F5D27A 42%, #C98A1A 100%)'
                          : 'linear-gradient(155deg, #2C2111 0%, #1B140A 58%, #0E0B06 100%)',
                        border: isGold
                          ? '2px solid rgba(254,243,199,0.95)'
                          : '1.5px solid rgba(245,210,122,0.45)',
                      }}
                    >
                      {/* Odds Badge */}
                      <div className="relative z-20 w-full flex items-center justify-between">
                        <span
                          className={`px-2 py-0.5 rounded-full font-mono-tabular text-[9px] font-black uppercase tracking-wider ${
                            item.claimed
                              ? 'bg-emerald-600 text-white'
                              : isGold
                              ? 'bg-[#2B1D05]/85 text-[#FDE68A]'
                              : 'bg-[#F5D27A]/18 text-[#FDE68A] border border-[#F5D27A]/35'
                          }`}
                        >
                          {oddsLabel}
                        </span>
                        {item.claimed && (
                          <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                            <Check className="w-3 h-3 stroke-[3.5]" />
                          </span>
                        )}
                      </div>

                      {/* Real Reward Visual */}
                      <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center w-full overflow-hidden">
                        {renderRewardArt(item.id, peleGuaranteedNext)}
                      </div>

                      {/* Reward Label */}
                      <div
                        className={`relative z-10 text-center w-full leading-tight ${
                          isGold ? 'text-[#241502]' : 'text-white'
                        }`}
                      >
                        <div className="font-display text-xs sm:text-sm font-black uppercase tracking-wide truncate">
                          {item.shortLabel}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {errorMsg && (
              <div className="relative z-20 mt-2 px-3 py-1.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-700 text-xs font-bold text-center">
                {errorMsg}
              </div>
            )}

            {/* BOTTOM DARK ROUNDED ACTION BAR */}
            <footer className="relative z-20 mt-3 w-full max-w-[46rem] mx-auto rounded-xl bg-[#120D05] text-white border border-[#F5D27A]/30 px-4 sm:px-5 py-2.5 flex items-center justify-between gap-4 shadow-2xl shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Info className="w-5 h-5 text-[#F5D27A] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold leading-tight truncate">
                    Each reward can only be claimed once.
                  </div>
                  <div className="font-mono-tabular text-[10px] text-amber-200/75">
                    {remainingCount}/6 rewards remaining · Pull {pullsCount}/6
                  </div>
                </div>
              </div>

              <div className="relative shrink-0">
                {remainingCount > 0 && nextCost === 0 && (
                  <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-md bg-[#FDE047] text-[#1C1202] font-mono-tabular text-[10px] font-black uppercase shadow whitespace-nowrap">
                    FREE
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#FDE047] rotate-45"
                    />
                  </div>
                )}

                {remainingCount > 0 ? (
                  <button
                    type="button"
                    onClick={handleOpenBox}
                    className="min-h-[42px] min-w-[9.5rem] px-6 py-2 rounded-full bg-gradient-to-r from-[#FACC15] via-[#FDE047] to-[#D97706] hover:brightness-105 text-[#1C1202] font-display text-lg font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-[0_6px_20px_rgba(250,204,21,0.45)] transition"
                  >
                    {nextCost === 0 ? (
                      <>
                        <Hexagon className="w-4 h-4 fill-[#059669] text-[#059669]" />
                        <span>0</span>
                      </>
                    ) : (
                      <>
                        <img
                          src="/icons/fc/gems.png"
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 object-contain"
                        />
                        <span className="tabular-nums">{nextCost.toLocaleString()}</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div className="px-5 py-2 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-display text-sm font-black uppercase">
                    ALL CLAIMED
                  </div>
                )}
              </div>
            </footer>
          </main>
        </div>
      )}
    </div>
  );
};
