import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  Coins,
  Gem,
  Home,
  Search,
  ShoppingCart,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  canSellClubPlayer,
  getBuyShardsForOvr,
  getSellShardsForOvr,
} from '../game/clubStore';
import { PACK_POOL_IDS, PLAYERS } from '../game/legends';
import { ClubState, PlayerId, PlayerProfile } from '../game/types';
import { PlayerCard } from './PlayerCard';

interface StarSigningsViewProps {
  club: ClubState;
  onSellPlayer: (playerId: PlayerId) => { shardsEarned: number } | null;
  onBuyPlayer: (playerId: PlayerId) => { cost: number } | null;
  onOpenDraft: () => void;
  onGoToClub: () => void;
  onBack: () => void;
}

type SigningsTab = 'players' | 'my_players';
type SortMode = 'ovr_desc' | 'ovr_asc' | 'shards_desc' | 'shards_asc';
type TierFilter = 'all' | 'a_tier' | 'b_tier' | 'gold' | 'c_tier';

export const StarSigningsView: React.FC<StarSigningsViewProps> = ({
  club,
  onSellPlayer,
  onBuyPlayer,
  onOpenDraft,
  onGoToClub,
  onBack,
}) => {
  const [tab, setTab] = useState<SigningsTab>('players');
  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('ovr_desc');
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [onlyAffordableOrSellable, setOnlyAffordableOrSellable] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'earn' | 'spend' } | null>(null);

  const ownedSet = useMemo(() => new Set(club.ownedIds), [club.ownedIds]);
  const lineupSet = useMemo(
    () =>
      new Set([
        club.activeLineup.forward,
        club.activeLineup.winger,
        club.activeLineup.midfielder,
        club.activeLineup.goalkeeper,
      ]),
    [club.activeLineup],
  );

  const showToast = (text: string, tone: 'earn' | 'spend') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 2600);
  };

  const baseList = useMemo(() => {
    const sourceIds = tab === 'players' ? PACK_POOL_IDS : club.ownedIds;
    const seen = new Set<string>();
    const players: PlayerProfile[] = [];
    for (const id of sourceIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      const p = PLAYERS[id];
      if (p) players.push(p);
    }
    return players;
  }, [tab, club.ownedIds]);

  const filteredPlayers = useMemo(() => {
    const q = (searchQuery || searchDraft).trim().toLowerCase();
    const list = baseList.filter((p) => {
      if (tierFilter === 'a_tier' && p.ovr < 122) return false;
      if (tierFilter === 'b_tier' && (p.ovr < 119 || p.ovr >= 122)) return false;
      if (tierFilter === 'gold' && (p.ovr < 116 || p.ovr >= 119)) return false;
      if (tierFilter === 'c_tier' && p.ovr >= 116) return false;

      if (onlyAffordableOrSellable) {
        if (tab === 'players') {
          if (ownedSet.has(p.id) || club.shards < getBuyShardsForOvr(p.ovr)) return false;
        } else {
          if (!canSellClubPlayer(club, p.id).allowed) return false;
        }
      }

      if (q) {
        const hay = `${p.name} ${p.shirtName} ${p.clubName} ${p.nationality} ${p.position} ${p.ovr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const getVal = (p: PlayerProfile) =>
      tab === 'players' ? getBuyShardsForOvr(p.ovr) : getSellShardsForOvr(p.ovr);

    return list.sort((a, b) => {
      if (sortMode === 'ovr_asc') return a.ovr - b.ovr || getVal(a) - getVal(b);
      if (sortMode === 'shards_desc') return getVal(b) - getVal(a) || b.ovr - a.ovr;
      if (sortMode === 'shards_asc') return getVal(a) - getVal(b) || a.ovr - b.ovr;
      return b.ovr - a.ovr || getVal(b) - getVal(a);
    });
  }, [
    baseList,
    searchQuery,
    searchDraft,
    tierFilter,
    onlyAffordableOrSellable,
    tab,
    ownedSet,
    club,
    sortMode,
  ]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchDraft);
  };

  const handleSell = (player: PlayerProfile) => {
    const res = onSellPlayer(player.id);
    if (!res) return;
    showToast(
      `Sold ${player.shirtName} (${player.ovr} OVR) for +${res.shardsEarned.toLocaleString()} Shards`,
      'earn',
    );
  };

  const handleBuy = (player: PlayerProfile) => {
    const res = onBuyPlayer(player.id);
    if (!res) return;
    showToast(
      `Signed ${player.shirtName} (${player.ovr} OVR) for ${res.cost.toLocaleString()} Shards!`,
      'spend',
    );
  };

  return (
    <div className="pointer-events-auto flex-1 min-h-0 flex flex-col bg-[#080C12] text-white overflow-hidden select-none">
      {/* Subtle Radial Teal/Emerald Stadium Gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(circle_at_15%_30%,rgba(6,182,212,0.16),transparent_45%),radial-gradient(circle_at_85%_20%,rgba(0,224,114,0.12),transparent_45%),linear-gradient(180deg,#090E16_0%,#06090E_100%)]"
      />

      {/* TOP HEADER BAR matching Star Signings Reference */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0A1019]/95 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Home"
            className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wide text-white leading-none">
              STAR SIGNINGS
            </h1>
            <p className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#38BDF8] mt-0.5">
              Release Players for Shards · Sign 122–124 OVR Icons &amp; Promos
            </p>
          </div>
        </div>

        {/* Currency & Quick Nav Pills matching screenshot top-right */}
        <div className="flex items-center gap-2">
          {toast && (
            <div
              className={`hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-lg ${
                toast.tone === 'earn'
                  ? 'bg-[#00E072] text-[#05120B]'
                  : 'bg-[#38BDF8] text-[#04121D]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {toast.text}
            </div>
          )}

          {/* Shards Pill (Cyan Token matching reference screenshot) */}
          <div
            title="Star Shards Balance"
            className="min-h-[34px] px-3 py-1 rounded-full bg-[#0E1E2B] border border-[#22D3EE]/60 flex items-center gap-1.5"
          >
            <span className="w-5 h-5 rounded-full bg-gradient-to-br from-[#22D3EE] to-[#0284C7] flex items-center justify-center text-[#03141E]">
              <Coins className="w-3 h-3" />
            </span>
            <span className="font-mono-tabular text-xs font-black text-[#67E8F9] tabular-nums">
              {club.shards.toLocaleString()}
            </span>
            <span className="text-[10px] font-mono-tabular uppercase text-cyan-200/80 hidden sm:inline">
              SHARDS
            </span>
          </div>

          {/* Gems Pill */}
          <button
            type="button"
            onClick={onOpenDraft}
            title="Go to Drafts"
            className="min-h-[34px] px-2.5 py-1 rounded-full bg-[#181C24] border border-white/12 hover:border-[#EF4444] flex items-center gap-1.5 cursor-pointer"
          >
            <Gem className="w-3.5 h-3.5 text-[#EF4444]" />
            <span className="font-mono-tabular text-xs font-extrabold text-white tabular-nums">
              {club.gems.toLocaleString()}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenDraft}
            title="Legends Draft"
            className="w-9 h-9 rounded-lg bg-[#141D2B] hover:bg-white/15 border border-white/12 flex items-center justify-center text-white cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4 text-[#FF4D8D]" />
          </button>

          <button
            type="button"
            onClick={onGoToClub}
            title="My Club"
            className="w-9 h-9 rounded-lg bg-[#141D2B] hover:bg-white/15 border border-white/12 flex items-center justify-center text-white cursor-pointer"
          >
            <Users className="w-4 h-4 text-[#00E072]" />
          </button>

          <button
            type="button"
            onClick={onBack}
            title="Home"
            className="w-9 h-9 rounded-lg bg-[#141D2B] hover:bg-white/15 border border-white/12 flex items-center justify-center text-white cursor-pointer"
          >
            <Home className="w-4 h-4 text-slate-200" />
          </button>
        </div>
      </header>

      {/* Mobile Toast */}
      {toast && (
        <div
          className={`md:hidden mx-4 mt-2 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider text-center ${
            toast.tone === 'earn'
              ? 'bg-[#00E072] text-[#05120B]'
              : 'bg-[#38BDF8] text-[#04121D]'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* MAIN BODY: Left Contract/Search Sidebar + Right 4-Column Player Grid */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 gap-4 px-4 sm:px-6 py-3 overflow-hidden">
        {/* LEFT CONTRACT & SEARCH SIDEBAR matching Reference Image */}
        <aside className="lg:col-span-3 flex flex-col gap-3 shrink-0">
          <div className="relative rounded-2xl border border-[#00E072]/35 bg-gradient-to-br from-[#0F2320] via-[#0B171D] to-[#080E14] p-4 overflow-hidden flex flex-col justify-between shadow-xl">
            {/* Geometric Contract Pattern */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20 bg-[radial-gradient(#00E072_1px,transparent_1px)] [background-size:14px_14px]"
            />

            {/* Styled Contract Sheet Accent */}
            <div className="relative z-10 flex items-start justify-between gap-2">
              <div className="px-2 py-0.5 rounded bg-[#00E072]/15 border border-[#00E072]/40 text-[10px] font-mono-tabular font-bold uppercase tracking-widest text-[#00E072]">
                SL 27 CONTRACT
              </div>
              <ArrowLeftRight className="w-4 h-4 text-[#22D3EE]" />
            </div>

            <div className="relative z-10 my-3">
              <div className="text-[11px] font-mono-tabular uppercase tracking-widest text-slate-300 font-bold">
                {tab === 'players' ? 'ALL PLAYERS' : 'MY PLAYERS'}
              </div>
              <div className="font-display text-5xl font-black text-white leading-none tabular-nums mt-0.5">
                {filteredPlayers.length.toLocaleString()}
              </div>
              <p className="text-[11px] text-slate-300 mt-1.5">
                {tab === 'players'
                  ? '124 OVR = 30,000 Shards · 122–123 OVR = 27,000 Shards'
                  : 'Sell: 124→6K · 122→3K · 121→1.8K · 119→1.2K · 118→750 · 116→350 · 114→150'}
              </p>
            </div>

            {/* Search Input + Bright Blue SEARCH Button matching screenshot */}
            <form onSubmit={handleSearchSubmit} className="relative z-10 flex flex-col gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchDraft}
                  onChange={(e) => {
                    setSearchDraft(e.target.value);
                    setSearchQuery(e.target.value);
                  }}
                  placeholder="Player, club, OVR..."
                  className="w-full min-h-[38px] pl-8 pr-3 rounded-lg bg-[#091119]/90 border border-white/15 focus:border-[#0EA5E9] outline-none text-xs text-white placeholder:text-slate-400"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[40px] rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:brightness-110 text-white font-display text-lg font-extrabold uppercase tracking-wider shadow-[0_4px_18px_rgba(14,165,233,0.4)] cursor-pointer"
              >
                SEARCH
              </button>
            </form>
          </div>

          {/* Tier Quick Filters */}
          <div className="rounded-xl bg-[#0D131D] border border-white/10 p-3 flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All Tiers'],
                ['a_tier', '122–124 (Pool A)'],
                ['b_tier', '119–121 (Pool B)'],
                ['gold', '116–118 (High C)'],
                ['c_tier', '114–115 (Base C)'],
              ] as [TierFilter, string][]
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTierFilter(val)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wide cursor-pointer transition-colors ${
                  tierFilter === val
                    ? 'bg-[#22D3EE] text-[#04141C]'
                    : 'bg-[#141C29] text-slate-300 hover:text-white border border-white/8'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </aside>

        {/* RIGHT PLAYER CATALOG GRID */}
        <section className="lg:col-span-9 flex-1 min-h-0 flex flex-col rounded-2xl bg-[#0B1018]/90 border border-white/10 overflow-hidden">
          {/* Sort & Filter Bar matching OVR ↓ + Checkbox in screenshot */}
          <div className="px-4 py-2.5 border-b border-white/10 bg-[#0D141F] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label="Sort players"
                className="min-h-[36px] px-3 rounded-lg bg-[#141D2D] border border-white/15 text-xs font-bold uppercase tracking-wider text-white cursor-pointer outline-none"
              >
                <option value="ovr_desc">OVR ↓</option>
                <option value="ovr_asc">OVR ↑</option>
                <option value="shards_desc">SHARDS ↓</option>
                <option value="shards_asc">SHARDS ↑</option>
              </select>

              <label className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyAffordableOrSellable}
                  onChange={(e) => setOnlyAffordableOrSellable(e.target.checked)}
                  className="w-4 h-4 accent-[#22D3EE] rounded cursor-pointer"
                />
                <span>
                  {tab === 'players' ? 'Affordable Only' : 'Sellable Only'}
                </span>
              </label>
            </div>

            <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-slate-400">
              {tab === 'players'
                ? 'Tap SIGN to add to your club'
                : 'Tap SELL to release for Star Shards'}
            </div>
          </div>

          {/* Scrollable 4-Column Card Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4">
            {filteredPlayers.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <p className="font-display text-2xl font-bold uppercase text-white">
                  No Players Found
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {tab === 'my_players'
                    ? 'Open Drafts to collect more players you can sell for Shards!'
                    : 'Clear search or tier filters to browse all signings.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {filteredPlayers.map((player) => {
                  const isOwned = ownedSet.has(player.id);
                  const inXI = lineupSet.has(player.id);
                  const buyCost = getBuyShardsForOvr(player.ovr);
                  const sellValue = getSellShardsForOvr(player.ovr);
                  const sellCheck = canSellClubPlayer(club, player.id);

                  return (
                    <div
                      key={player.id}
                      className="rounded-xl bg-[#101723] border border-white/10 p-2.5 flex flex-col gap-2 hover:border-[#22D3EE]/45 transition-colors"
                    >
                      <PlayerCard
                        player={player}
                        size="sm"
                        inLineup={inXI}
                      />

                      {tab === 'players' ? (
                        <div className="flex flex-col gap-1.5 pt-1">
                          <div className="flex items-center justify-center gap-1.5 text-sm font-mono-tabular font-black text-[#67E8F9] tabular-nums">
                            <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#22D3EE] to-[#0284C7] flex items-center justify-center text-[#03141E]">
                              <Coins className="w-2.5 h-2.5" />
                            </span>
                            <span>{buyCost.toLocaleString()}</span>
                          </div>

                          {isOwned ? (
                            <div className="min-h-[34px] rounded-lg bg-[#00E072]/15 border border-[#00E072]/45 text-[#00E072] font-display text-sm font-extrabold uppercase tracking-wider flex items-center justify-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              IN CLUB
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={club.shards < buyCost}
                              onClick={() => handleBuy(player)}
                              className={`min-h-[34px] rounded-lg font-display text-sm font-extrabold uppercase tracking-wider flex items-center justify-center gap-1 transition-all ${
                                club.shards >= buyCost
                                  ? 'bg-gradient-to-r from-[#22D3EE] to-[#00E072] text-[#04141C] hover:brightness-110 cursor-pointer shadow-md'
                                  : 'bg-white/6 text-slate-400 border border-white/10 cursor-not-allowed'
                              }`}
                            >
                              {club.shards >= buyCost
                                ? `SIGN · ${buyCost.toLocaleString()}`
                                : `NEED ${(buyCost - club.shards).toLocaleString()}`}
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1.5 pt-1">
                          <div className="flex items-center justify-center gap-1.5 text-sm font-mono-tabular font-black text-[#FDE047] tabular-nums">
                            <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#22D3EE] to-[#0284C7] flex items-center justify-center text-[#03141E]">
                              <Coins className="w-2.5 h-2.5" />
                            </span>
                            <span>+{sellValue.toLocaleString()} SHARDS</span>
                          </div>

                          <button
                            type="button"
                            disabled={!sellCheck.allowed}
                            onClick={() => handleSell(player)}
                            title={sellCheck.reason || `Sell for +${sellValue} Shards`}
                            className={`min-h-[34px] rounded-lg font-display text-sm font-extrabold uppercase tracking-wider flex items-center justify-center gap-1 transition-all ${
                              sellCheck.allowed
                                ? 'bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1C1202] hover:brightness-105 cursor-pointer shadow-md'
                                : 'bg-white/6 text-slate-400 border border-white/10 cursor-not-allowed'
                            }`}
                          >
                            {sellCheck.allowed
                              ? `SELL · +${sellValue.toLocaleString()}`
                              : player.position === 'GK'
                              ? 'LAST GK LOCKED'
                              : 'MIN 3 OUTFIELD'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* BOTTOM 2-TAB BAR matching Star Signings Reference (PLAYERS | MY PLAYERS) */}
      <footer className="relative grid grid-cols-2 border-t border-white/12 bg-[#0D131C]/98 shrink-0">
        <button
          type="button"
          onClick={() => setTab('players')}
          className={`relative min-h-[54px] flex items-center justify-center font-display text-base sm:text-lg font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
            tab === 'players'
              ? 'text-white bg-gradient-to-t from-[#00E072]/20 via-[#0E2427]/60 to-transparent'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          {tab === 'players' && (
            <span className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#00E072] via-[#C8FF29] to-[#22D3EE]" />
          )}
          PLAYERS
        </button>

        <button
          type="button"
          onClick={() => setTab('my_players')}
          className={`relative min-h-[54px] flex items-center justify-center gap-2 font-display text-base sm:text-lg font-extrabold uppercase tracking-wider border-l border-white/10 transition-colors cursor-pointer ${
            tab === 'my_players'
              ? 'text-white bg-gradient-to-t from-[#00E072]/20 via-[#0E2427]/60 to-transparent'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          {tab === 'my_players' && (
            <span className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#22D3EE] via-[#C8FF29] to-[#00E072]" />
          )}
          <span>MY PLAYERS</span>
          <span className="px-2 py-0.5 rounded-full bg-white/10 font-mono-tabular text-[11px] font-bold">
            {club.ownedIds.length}
          </span>
        </button>
      </footer>
    </div>
  );
};
