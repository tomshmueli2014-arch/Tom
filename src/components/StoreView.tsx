import React, { useState } from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  ChevronLeft,
  Coins,
  Gem,
  Gift,
  ShoppingBag,
  Sparkles,
  Ticket,
  Users,
  Zap,
} from 'lucide-react';
import {
  getBoxNextCostGems,
  getSkillMoveDef,
  hydrateEquippedSkillMove,
  hydrateOwnedSkillMoves,
  SKILL_MOVES_CATALOG,
  SkillMoveDef,
  STORE_BUNDLE_OFFERS,
  STORE_PLAYER_OFFERS,
  StoreBundleOffer,
} from '../game/clubStore';
import { PLAYERS } from '../game/legends';
import { ClubState, PlayerId, SkillMoveId } from '../game/types';
import { DraftVoucherCard, DraftVoucherIcon } from './DraftVoucherBadge';
import { PlayerCard } from './PlayerCard';

type StoreTab = 'all' | 'skills' | 'vouchers' | 'rup' | 'players';

export interface StoreViewProps {
  club: ClubState;
  onBuyBundle: (offerId: string) => { offer: StoreBundleOffer } | null;
  onBuyPlayer: (playerId: PlayerId) => { costGems: number } | null;
  onBuySkillMove?: (skillId: SkillMoveId) => { skill: SkillMoveDef } | null;
  onOpenBox: () => void;
  onOpenDraft: () => void;
  onGoToClub: () => void;
  onBack: () => void;
}

export const StoreView: React.FC<StoreViewProps> = ({
  club,
  onBuyBundle,
  onBuyPlayer,
  onBuySkillMove,
  onOpenBox,
  onOpenDraft,
  onGoToClub,
  onBack,
}) => {
  const [tab, setTab] = useState<StoreTab>('all');
  const [toast, setToast] = useState<string | null>(null);

  const vouchers = club.draftVouchers ?? 0;
  const rup = club.rankUpPoints ?? 0;
  const ownedSkills = hydrateOwnedSkillMoves(club.ownedSkillMoves);
  const equippedSkillId = hydrateEquippedSkillMove(club.equippedSkillMove, ownedSkills);
  const boxNextCost = getBoxNextCostGems(club.boxState?.pullsCount ?? 0);
  const boxRemaining = Math.max(0, 6 - (club.boxState?.claimedRewardIds?.length ?? 0));

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3000);
  };

  const handleBuyBundle = (offer: StoreBundleOffer) => {
    const res = onBuyBundle(offer.id);
    if (!res) {
      showToast(`Need ${offer.costGems.toLocaleString()} Gems for ${offer.title}.`);
      return;
    }
    showToast(`Purchased ${offer.title}!`);
  };

  const handleBuyPlayer = (playerId: PlayerId, costGems: number, playerName: string) => {
    const res = onBuyPlayer(playerId);
    if (!res) {
      showToast(`Need ${costGems.toLocaleString()} Gems to sign ${playerName}.`);
      return;
    }
    showToast(`Signed ${playerName} to your Club!`);
  };

  const handleBuySkill = (skill: SkillMoveDef) => {
    if (!onBuySkillMove) return;
    const res = onBuySkillMove(skill.id);
    if (!res) {
      showToast(`Need ${skill.costGems.toLocaleString()} Gems for ${skill.name}.`);
      return;
    }
    showToast(`Unlocked & Equipped ${skill.name}!`);
  };

  const voucherOffers = STORE_BUNDLE_OFFERS.filter((o) => o.category === 'voucher');
  const rupOffers = STORE_BUNDLE_OFFERS.filter((o) => o.category === 'rup');

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-auto flex flex-col overflow-hidden select-none fc-shell-bg text-white"
    >
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 fc-diagonal-slash" />

      {/* Top Bar */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-2.5 fc-header-bar shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[38px] px-3 py-1.5 bg-[#0C1923] hover:bg-[#132939] border border-white/15 hover:border-[#1DF59C]/55 font-display text-xs font-black italic uppercase tracking-wider text-white flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Home
          </button>

          <div className="flex items-center gap-2.5">
            <div className="w-10 h-8 fc-crest-clip bg-gradient-to-br from-[#F5D27A] to-[#D97706] text-[#1C1202] flex items-center justify-center shadow-lg shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-black italic uppercase tracking-wide leading-none">
                FC <span className="text-[#F5D27A]">STORE</span>
              </h1>
              <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-300/90 mt-0.5">
                Draft Vouchers · Rank Up Points · Direct Signings
              </p>
            </div>
          </div>
        </div>

        {/* Currencies & Shortcuts */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="min-h-[36px] px-2.5 py-1 bg-[#081A18] border border-[#1DF59C]/45 flex items-center gap-1.5 whitespace-nowrap">
            <DraftVoucherIcon className="w-5 h-3.5 shrink-0" />
            <span className="font-mono-tabular text-xs font-black text-[#1DF59C] tabular-nums">
              {vouchers}
            </span>
            <span className="hidden sm:inline font-mono-tabular text-[10px] font-bold uppercase text-emerald-200/80">
              VOUCHERS
            </span>
          </div>

          <div className="min-h-[36px] px-2.5 py-1 bg-[#081A18] border border-[#10B981]/40 flex items-center gap-1.5 whitespace-nowrap">
            <ArrowUpCircle className="w-4 h-4 text-[#1DF59C] shrink-0" />
            <span className="font-mono-tabular text-xs font-black text-white tabular-nums">
              {rup.toLocaleString()}
            </span>
            <span className="hidden sm:inline font-mono-tabular text-[10px] font-bold text-[#1DF59C] uppercase">
              RUP
            </span>
          </div>

          <div className="min-h-[36px] px-2.5 py-1 bg-[#16101B] border border-rose-400/45 flex items-center gap-1.5 whitespace-nowrap">
            <Gem className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span className="font-mono-tabular text-xs font-black text-white tabular-nums">
              {club.gems.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenDraft}
            className="min-h-[36px] px-3.5 py-1 bg-gradient-to-r from-[#F5D27A] to-[#EAB308] hover:brightness-105 text-[#1B1203] font-display text-sm font-black italic uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Ticket className="w-4 h-4 shrink-0" />
            Use Drafts
          </button>

          <button
            type="button"
            onClick={onGoToClub}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-display text-sm font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Users className="w-4 h-4" />
            My Club
          </button>
        </div>
      </header>

      {/* Purchase Feedback Banner */}
      {toast && (
        <div className="mx-4 sm:mx-6 mt-2.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#14B8A6] text-[#03140D] font-mono-tabular text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shrink-0">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main Scrollable Content */}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col gap-5 pb-8">
          {/* Featured Pelé 124 Box Promo + Category Tabs */}
          <section className="rounded-2xl border border-[#F5D27A]/55 bg-gradient-to-r from-[#1E1406] via-[#2D1D0A] to-[#0B1C1E] p-4 sm:p-5 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="shrink-0 hidden sm:block">
                <PlayerCard
                  player={PLAYERS.pele_124 || PLAYERS.pele}
                  size="sm"
                  variant="legends"
                />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#F5D27A]/20 border border-[#F5D27A]/60 text-[#FFE28A] font-mono-tabular text-[10px] font-black uppercase tracking-widest">
                  <Gift className="w-3.5 h-3.5" />
                  EXCLUSIVE BOX EVENT · NON-REPEATING POOL
                </div>
                <h2 className="font-display text-2xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1 leading-none">
                  PELÉ <span className="text-[#F5D27A]">124 OVR</span> MYSTERY BOX
                </h2>
                <p className="text-xs sm:text-sm text-slate-200 mt-1.5 max-w-xl">
                  Every spin eliminates that reward permanently—win 5/20/25 Draft Vouchers, 1,200 Rank Up Points, a 120–124 Player Pack, or <strong className="text-[#FFE28A]">Pelé 124 ICON</strong> (100% guaranteed as the final reward).
                </p>
              </div>
            </div>

            <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0 w-full md:w-auto">
              <button
                type="button"
                onClick={onOpenBox}
                className="min-h-[48px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#FFF1B8] via-[#F5D27A] to-[#D99B26] hover:brightness-105 text-[#1C1202] font-display text-lg font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-[0_8px_24px_rgba(245,210,122,0.35)] whitespace-nowrap shrink-0"
              >
                <Gift className="w-5 h-5" />
                <span>
                  {boxRemaining === 0
                    ? 'View Box'
                    : boxNextCost === 0
                    ? 'Open First Box FREE'
                    : `Open Box · ${boxNextCost.toLocaleString()} Gems`}
                </span>
              </button>
              <span className="text-[11px] font-mono-tabular text-[#FFE28A] text-center sm:text-right tabular-nums">
                {boxRemaining}/6 Unclaimed Rewards Remaining
              </span>
            </div>
          </section>

          {/* Category Filter Bar */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', 'All Store Offers'],
                ['skills', 'Skill Moves'],
                ['vouchers', 'Draft Vouchers'],
                ['rup', 'Rank Up Points'],
                ['players', 'Star Players'],
              ] as [StoreTab, string][]
            ).map(([id, label]) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`min-h-[40px] px-4 py-1.5 rounded-xl font-display text-sm font-black uppercase tracking-wider cursor-pointer transition-all whitespace-nowrap shrink-0 border ${
                    active
                      ? 'border-transparent shadow-md'
                      : 'bg-white/6 border-white/12 text-slate-200 hover:bg-white/12'
                  }`}
                  style={
                    active
                      ? { background: 'var(--app-accent)', color: 'var(--app-accent-fg)' }
                      : undefined
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* SECTION 0: SKILL MOVE STORE (3 Store Options + 3 Free Base Skills) */}
          {(tab === 'all' || tab === 'skills') && (
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 pb-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#C8FF29]" />
                  <h2 className="font-display text-2xl font-black uppercase tracking-wide text-white">
                    Skill Move Store
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono-tabular text-slate-300">
                    Equipped: <strong className="text-[#C8FF29]">{getSkillMoveDef(equippedSkillId).name}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={onGoToClub}
                    className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-mono-tabular font-bold uppercase text-white cursor-pointer"
                  >
                    Equip in My Club
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {SKILL_MOVES_CATALOG.filter((s) => !s.isFree).map((skill) => {
                  const owned = ownedSkills.includes(skill.id);
                  const isEquipped = equippedSkillId === skill.id;
                  const canAfford = club.gems >= skill.costGems;
                  return (
                    <div
                      key={skill.id}
                      className="rounded-2xl border border-[#C8FF29]/35 bg-gradient-to-b from-[#0E1E14] to-[#081018] p-4 flex flex-col justify-between gap-3 shadow-xl"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xl font-black uppercase text-white">
                          {skill.name}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#C8FF29]/20 border border-[#C8FF29]/45 text-[#C8FF29] font-mono-tabular text-[10px] font-black uppercase whitespace-nowrap">
                          {isEquipped ? 'EQUIPPED' : owned ? 'OWNED' : skill.badge || 'PRO SKILL'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        {skill.description}
                      </p>

                      <div className="text-[11px] font-mono-tabular text-[#1DF59C] uppercase tracking-wider">
                        {skill.gestureHint}
                      </div>

                      {owned ? (
                        <button
                          type="button"
                          onClick={onGoToClub}
                          className="min-h-[42px] w-full px-4 py-2 rounded-xl bg-[#10B981]/20 border border-[#10B981]/50 text-[#6EE7B7] font-display text-sm font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#10B981]/30"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{isEquipped ? 'Equipped in Club' : 'Owned · Equip in Club'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleBuySkill(skill)}
                          className={`min-h-[44px] w-full px-4 py-2 rounded-xl font-display text-base font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
                            canAfford
                              ? 'bg-gradient-to-r from-[#C8FF29] to-[#1DF59C] hover:brightness-105 text-[#03140D] shadow-lg'
                              : 'bg-white/10 text-slate-300 hover:bg-white/15 border border-white/15'
                          }`}
                        >
                          <Gem className="w-4 h-4 text-rose-600" />
                          <span className="tabular-nums">{skill.costGems.toLocaleString()} GEMS</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl border border-white/10 bg-white/4 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span>
                  <strong className="text-[#1DF59C] uppercase font-mono-tabular">Included Free:</strong>{' '}
                  Stepover Feint, Rainbow Flick (Swipe ↑ Skill), and Directional Cut (Swipe ←/→ Skill).
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  Switch equipped skill anytime in My Club → Skill Moves
                </span>
              </div>
            </section>
          )}

          {/* SECTION 1: DRAFT VOUCHERS */}
          {(tab === 'all' || tab === 'vouchers') && (
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-white/12 pb-2">
                <div className="flex items-center gap-2">
                  <Ticket className="w-5 h-5 text-[#10B981]" />
                  <h2 className="font-display text-2xl font-black uppercase tracking-wide text-white">
                    Draft Vouchers (1:1 Pass)
                  </h2>
                </div>
                <span className="text-xs font-mono-tabular text-emerald-300">
                  Use vouchers to launch Drafts instantly without spending Gems
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {voucherOffers.map((offer) => {
                  const canAfford = club.gems >= offer.costGems;
                  return (
                    <div
                      key={offer.id}
                      className="rounded-2xl border border-[#10B981]/40 bg-gradient-to-b from-[#07261E] to-[#08131A] p-4 flex flex-col justify-between gap-3 shadow-xl"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xl font-black uppercase text-white">
                          {offer.title}
                        </span>
                        {offer.badge && (
                          <span className="px-2 py-0.5 rounded bg-[#F5D27A] text-[#1C1202] font-mono-tabular text-[10px] font-black uppercase whitespace-nowrap">
                            {offer.badge}
                          </span>
                        )}
                      </div>

                      <div className="py-2 flex items-center justify-center">
                        <DraftVoucherCard quantity={offer.amount} size="md" />
                      </div>

                      <p className="text-xs text-slate-300 leading-snug text-center">
                        {offer.subtitle}
                      </p>

                      <button
                        type="button"
                        onClick={() => handleBuyBundle(offer)}
                        className={`min-h-[44px] w-full px-4 py-2 rounded-xl font-display text-base font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
                          canAfford
                            ? 'bg-[#10B981] hover:brightness-110 text-[#03140D] shadow-lg'
                            : 'bg-white/10 text-slate-300 hover:bg-white/15 border border-white/15'
                        }`}
                      >
                        <Gem className="w-4 h-4 text-rose-600" />
                        <span className="tabular-nums">{offer.costGems.toLocaleString()} GEMS</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* SECTION 2: RANK UP POINTS */}
          {(tab === 'all' || tab === 'rup') && (
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-white/12 pb-2">
                <div className="flex items-center gap-2">
                  <ArrowUpCircle className="w-5 h-5 text-[#38BDF8]" />
                  <h2 className="font-display text-2xl font-black uppercase tracking-wide text-white">
                    Rank Up Points Bundles
                  </h2>
                </div>
                <span className="text-xs font-mono-tabular text-sky-300">
                  Boost any player up to +5 OVR in My Club
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {rupOffers.map((offer) => {
                  const canAfford = club.gems >= offer.costGems;
                  return (
                    <div
                      key={offer.id}
                      className="rounded-2xl border border-[#38BDF8]/35 bg-gradient-to-b from-[#0C1D2D] to-[#081018] p-4 flex flex-col justify-between gap-3 shadow-xl"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xl font-black uppercase text-white">
                          {offer.title}
                        </span>
                        {offer.badge && (
                          <span className="px-2 py-0.5 rounded bg-[#38BDF8] text-[#041421] font-mono-tabular text-[10px] font-black uppercase whitespace-nowrap">
                            {offer.badge}
                          </span>
                        )}
                      </div>

                      <div className="py-3 flex flex-col items-center justify-center gap-1 rounded-xl bg-black/30 border border-white/10">
                        <Zap className="w-8 h-8 text-[#10B981]" />
                        <span className="font-display text-3xl font-black text-[#6EE7B7] tabular-nums">
                          +{offer.amount.toLocaleString()} RUP
                        </span>
                      </div>

                      <p className="text-xs text-slate-300 leading-snug text-center">
                        {offer.subtitle}
                      </p>

                      <button
                        type="button"
                        onClick={() => handleBuyBundle(offer)}
                        className={`min-h-[44px] w-full px-4 py-2 rounded-xl font-display text-base font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
                          canAfford
                            ? 'bg-gradient-to-r from-[#38BDF8] to-[#0EA5E9] hover:brightness-110 text-[#041320] shadow-lg'
                            : 'bg-white/10 text-slate-300 hover:bg-white/15 border border-white/15'
                        }`}
                      >
                        <Gem className="w-4 h-4 text-rose-500" />
                        <span className="tabular-nums">{offer.costGems.toLocaleString()} GEMS</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* SECTION 3: DIRECT PLAYER SIGNINGS */}
          {(tab === 'all' || tab === 'players') && (
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-white/12 pb-2">
                <div className="flex items-center gap-2">
                  <Coins className="w-5 h-5 text-[#F5D27A]" />
                  <h2 className="font-display text-2xl font-black uppercase tracking-wide text-white">
                    Direct Player Store
                  </h2>
                </div>
                <span className="text-xs font-mono-tabular text-amber-200">
                  Instant Club Transfer with Gems · Reasonable Event Prices
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {STORE_PLAYER_OFFERS.map((offer) => {
                  const player = PLAYERS[offer.playerId];
                  if (!player) return null;
                  const owned = club.ownedIds.includes(player.id);
                  const canAfford = club.gems >= offer.costGems;
                  return (
                    <div
                      key={offer.playerId}
                      className="rounded-2xl border border-white/12 bg-black/35 p-3 flex flex-col items-center justify-between gap-2.5 shadow-lg"
                    >
                      <div className="w-full flex items-center justify-between gap-1 text-[10px] font-mono-tabular font-black">
                        <span className="px-2 py-0.5 rounded bg-white/10 text-amber-200 uppercase truncate">
                          {offer.badge || player.position}
                        </span>
                        {owned && (
                          <span className="text-[#10B981] flex items-center gap-0.5 shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            OWNED
                          </span>
                        )}
                      </div>

                      <PlayerCard
                        player={player}
                        size="sm"
                        variant={player.cardVariant ?? 'default'}
                        inLineup={owned}
                      />

                      <button
                        type="button"
                        disabled={owned}
                        onClick={() => handleBuyPlayer(player.id, offer.costGems, player.name)}
                        className={`min-h-[40px] w-full px-3 py-1.5 rounded-xl font-display text-sm font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                          owned
                            ? 'bg-[#10B981]/20 border border-[#10B981]/45 text-[#6EE7B7] cursor-default'
                            : canAfford
                            ? 'bg-gradient-to-r from-[#FFF1B8] via-[#F5D27A] to-[#D99B26] hover:brightness-105 text-[#1C1202] cursor-pointer shadow'
                            : 'bg-white/10 text-slate-300 border border-white/15 cursor-pointer hover:bg-white/15'
                        }`}
                      >
                        {owned ? (
                          <span>In Club</span>
                        ) : (
                          <>
                            <Gem className="w-3.5 h-3.5 text-rose-600" />
                            <span className="tabular-nums">{offer.costGems.toLocaleString()}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
};
