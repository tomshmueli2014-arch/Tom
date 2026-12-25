import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  Compass,
  GraduationCap,
  Play,
  Star,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  ACADEMY_MISSIONS,
  AcademyMission,
  AcademyTier,
  getTotalAcademyStars,
  loadAcademyProgress,
} from '../game/academyStore';
import { PracticeDrill } from '../game/types';

interface AcademyViewProps {
  onBack: () => void;
  onStartMission: (drill: PracticeDrill) => void;
}

const TIER_TABS: { id: 'all' | AcademyTier; label: string }[] = [
  { id: 'all', label: 'ALL MISSIONS' },
  { id: 'rookie', label: 'ROOKIE' },
  { id: 'tactical', label: 'TACTICAL' },
  { id: 'pro', label: 'PRO MASTER' },
];

export const AcademyView: React.FC<AcademyViewProps> = ({ onBack, onStartMission }) => {
  const [tierFilter, setTierFilter] = useState<'all' | AcademyTier>('all');
  const progress = useMemo(() => loadAcademyProgress(), []);
  const totalStars = getTotalAcademyStars(progress);
  const maxStars = ACADEMY_MISSIONS.length * 3;
  const completedCount = ACADEMY_MISSIONS.filter((m) => (progress.completed[m.id]?.stars ?? 0) > 0).length;

  const visibleMissions: AcademyMission[] =
    tierFilter === 'all'
      ? ACADEMY_MISSIONS
      : ACADEMY_MISSIONS.filter((m) => m.tier === tierFilter);

  return (
    <div className="fixed inset-0 z-20 flex flex-col overflow-hidden fc-shell-bg select-none">
      {/* Header */}
      <header className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-6 h-[3.8rem] fc-header-bar shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Play Modes"
            className="w-9 h-9 rounded-lg fc-panel flex items-center justify-center cursor-pointer transition-colors hover:border-[var(--app-accent)]"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--app-accent)] text-[var(--app-accent-fg)] flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-black italic uppercase tracking-wide leading-none truncate">
                SL 27 <span className="text-[var(--app-accent)]">ACADEMY</span>
              </h1>
              <p className="font-mono-tabular text-[10px] uppercase tracking-wider fc-muted-text truncate">
                Pro Mastery Training Centre
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0 font-mono-tabular text-xs font-bold">
          <div className="px-2.5 py-1.5 rounded-lg fc-panel flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span>
              {totalStars}/{maxStars}
            </span>
          </div>
          <div className="hidden sm:flex px-2.5 py-1.5 rounded-lg fc-panel items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-[var(--app-accent)]" />
            <span>
              {completedCount}/{ACADEMY_MISSIONS.length} DONE
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4">
        <div className="max-w-6xl mx-auto flex flex-col gap-4 pb-6">
          {/* Tier Filter Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-1.5">
              {TIER_TABS.map((tab) => {
                const active = tierFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTierFilter(tab.id)}
                    className={`px-3.5 py-2 rounded-lg font-display text-xs sm:text-sm font-black uppercase tracking-wider border cursor-pointer transition-all ${
                      active
                        ? 'bg-[var(--app-accent)] text-[var(--app-accent-fg)] border-transparent shadow-sm'
                        : 'fc-panel hover:border-[var(--app-accent)]/60'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-xs font-mono-tabular fc-muted-text">
              <Compass className="w-4 h-4 text-[var(--app-accent)]" />
              <span>Train passing, set pieces, finesse, power shots, skills &amp; counters</span>
            </div>
          </div>

          {/* Mission Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {visibleMissions.map((mission) => {
              const entry = progress.completed[mission.id];
              const stars = entry?.stars ?? 0;
              return (
                <article
                  key={mission.id}
                  className="group rounded-xl overflow-hidden fc-panel-elevated flex flex-col justify-between shadow-lg transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div>
                    {/* Visual Banner */}
                    <div className={`relative h-32 bg-gradient-to-br ${mission.accentClass} overflow-hidden`}>
                      <img
                        src={mission.image}
                        alt={mission.title}
                        referrerPolicy="no-referrer"
                        className="absolute right-0 bottom-0 h-full w-3/5 object-cover object-top opacity-90 group-hover:scale-105 transition-transform duration-200"
                        style={{
                          maskImage: 'linear-gradient(to left, black 55%, transparent 100%)',
                          WebkitMaskImage: 'linear-gradient(to left, black 55%, transparent 100%)',
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                      <div className="relative z-10 h-full p-3 flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded bg-black/55 text-white font-mono-tabular text-[10px] font-black uppercase tracking-wider">
                            {mission.tier}
                          </span>
                          <div className="flex items-center gap-0.5 bg-black/50 px-1.5 py-0.5 rounded">
                            {[1, 2, 3].map((idx) => (
                              <Star
                                key={idx}
                                className={`w-3.5 h-3.5 ${
                                  idx <= stars
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-white/35'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <div>
                          <h2 className="font-display text-xl font-black italic uppercase tracking-wide text-white leading-none drop-shadow">
                            {mission.title}
                          </h2>
                          <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-white/85 mt-0.5">
                            {mission.subtitle}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Body */}
                    <div className="p-3.5 flex flex-col gap-2.5">
                      <p className="text-xs leading-relaxed opacity-90">
                        {mission.objective}
                      </p>
                      <div className="rounded-lg p-2.5 fc-panel flex flex-col gap-1">
                        <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] font-black uppercase tracking-wider text-[var(--app-accent)]">
                          <Target className="w-3 h-3" />
                          <span>Pro Tip</span>
                        </div>
                        <p className="text-[11px] leading-snug fc-muted-text">
                          {mission.proTip}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] font-bold uppercase fc-muted-text">
                        <Zap className="w-3 h-3 shrink-0 text-amber-400" />
                        <span className="truncate">{mission.controls}</span>
                      </div>
                    </div>
                  </div>

                  {/* Launch CTA */}
                  <div className="px-3.5 pb-3.5 pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onStartMission(mission.drill)}
                      className="flex-1 min-h-[40px] rounded-lg bg-[var(--app-accent)] text-[var(--app-accent-fg)] font-display text-sm font-black italic uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-105 transition"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Start Drill
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
};
