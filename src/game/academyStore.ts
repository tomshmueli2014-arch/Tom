import { PracticeDrill } from './types';

export type AcademyTier = 'rookie' | 'tactical' | 'pro';

export interface AcademyMission {
  id: string;
  tier: AcademyTier;
  drill: PracticeDrill;
  title: string;
  subtitle: string;
  objective: string;
  proTip: string;
  controls: string;
  rewardGems: number;
  image: string;
  accentClass: string;
  starTargets: [number, number, number];
}

export interface AcademyProgressState {
  completed: Record<string, { stars: 0 | 1 | 2 | 3; bestScore: number }>;
  claimedRewards: string[];
}

const ACADEMY_STORAGE_KEY = 'sl27_academy_progress_v1';

export const ACADEMY_MISSIONS: AcademyMission[] = [
  {
    id: 'acad_passing',
    tier: 'rookie',
    drill: 'passing',
    title: 'Passing Mastery',
    subtitle: 'Tiki-Taka & Driven Balls',
    objective: 'Hit ground and lofted passing zones cleanly before time expires.',
    proTip: 'Release quickly for crisp one-touch rhythm. Use lofted balls only when zones call for air.',
    controls: 'J / Pass: Ground · K / Loft: Air · Stick/WASD: Aim',
    rewardGems: 150,
    image: '/players/pedri.jpg',
    accentClass: 'from-emerald-500 to-teal-600',
    starTargets: [400, 900, 1500],
  },
  {
    id: 'acad_penalty',
    tier: 'rookie',
    drill: 'penalty',
    title: 'Penalty Sniper',
    subtitle: 'Attacking & Saving Duels',
    objective: 'Win the penalty shootout by placing shots into corners and guessing keeper dives.',
    proTip: 'Aim high into the upper corners with moderate pace — low central shots are easy saves.',
    controls: 'Swipe to Shoot · Swipe Left/Right to Dive',
    rewardGems: 180,
    image: '/players/kane.jpg',
    accentClass: 'from-sky-500 to-indigo-600',
    starTargets: [300, 700, 1200],
  },
  {
    id: 'acad_dribbling',
    tier: 'rookie',
    drill: 'dribbling',
    title: 'Dribble & Beat',
    subtitle: 'Close Control Weave',
    objective: 'Weave through every gate without clipping cones, then slot the finish.',
    proTip: 'Ease off Sprint just before sharp turns so the ball hugs your boots through tight gates.',
    controls: 'Stick/WASD: Steer · Release Sprint on Turns · Shoot at Finish',
    rewardGems: 180,
    image: '/players/messi.jpg',
    accentClass: 'from-lime-500 to-emerald-600',
    starTargets: [500, 1000, 1600],
  },
  {
    id: 'acad_freekick',
    tier: 'tactical',
    drill: 'freekick',
    title: 'Free Kick Curve',
    subtitle: 'Magnus Whip & Dip',
    objective: 'Bend dead balls around the wall to strike high-value corner targets.',
    proTip: 'Start your swipe straight and arc sharply left or right — the steeper the curve, the wider the whip.',
    controls: 'Draw a Curved Swipe Around the Wall',
    rewardGems: 220,
    image: '/players/beckham.jpg',
    accentClass: 'from-amber-500 to-orange-600',
    starTargets: [450, 950, 1600],
  },
  {
    id: 'acad_finesse',
    tier: 'tactical',
    drill: 'finesse',
    title: 'Finesse Curler',
    subtitle: 'Far-Post Top Bins',
    objective: 'Cut inside from the right channel and bend finesse shots past the keeper into the top corner.',
    proTip: 'Open your body slightly toward the far post, hold Finesse to 65–78%, and let spin beat the dive.',
    controls: 'Hold E / Right-Click / Finesse Button toward Far Post',
    rewardGems: 220,
    image: '/players/salah.jpg',
    accentClass: 'from-yellow-500 to-amber-600',
    starTargets: [300, 700, 1200],
  },
  {
    id: 'acad_power_shot',
    tier: 'tactical',
    drill: 'power_shot',
    title: 'Power Shot Rocket',
    subtitle: 'Unstoppable Thunderbolt',
    objective: 'Line up from outside the area and blast pure-power rockets past the goalkeeper.',
    proTip: 'Take one setup touch forward, plant cleanly facing goal, and unleash Power Shot for max exit velocity.',
    controls: 'Power Shot Button / Hold Space 85%+ · Aim Corner',
    rewardGems: 250,
    image: '/players/ronaldo.jpg',
    accentClass: 'from-rose-500 to-red-600',
    starTargets: [300, 700, 1200],
  },
  {
    id: 'acad_skills',
    tier: 'pro',
    drill: 'skills',
    title: 'Skill Moves Lab',
    subtitle: 'Rainbow Flick, Roulette & More',
    objective: 'Practice Rainbow Flick, Roulette, Stepover, Elastico, and Heel Chop against live defenders.',
    proTip: 'Trigger your skill move right before defender tackle range — the ball stays tethered while you glide past.',
    controls: 'F / Skill Button · Equip Any Move in Club',
    rewardGems: 280,
    image: '/players/neymar.jpg',
    accentClass: 'from-violet-500 to-fuchsia-600',
    starTargets: [350, 750, 1300],
  },
  {
    id: 'acad_counter',
    tier: 'pro',
    drill: 'counter',
    title: 'Fast Counter Attack',
    subtitle: '3v2 High-Speed Break',
    objective: 'Explode forward on a 3v2 transition before recovering defenders close the lane.',
    proTip: 'Sprint straight at the center back to commit them, then slide a crisp Through Pass (L) to the free runner.',
    controls: 'Shift: Sprint · L: Through Pass · J: Pass · Space/E: Finish',
    rewardGems: 320,
    image: '/players/mbappe.jpg',
    accentClass: 'from-cyan-500 to-blue-600',
    starTargets: [300, 700, 1200],
  },
];

export function getAcademyMissionByDrill(drill: PracticeDrill): AcademyMission | undefined {
  return ACADEMY_MISSIONS.find((m) => m.drill === drill);
}

export function loadAcademyProgress(): AcademyProgressState {
  if (typeof window === 'undefined') {
    return { completed: {}, claimedRewards: [] };
  }
  try {
    const raw = window.localStorage.getItem(ACADEMY_STORAGE_KEY);
    if (!raw) return { completed: {}, claimedRewards: [] };
    const parsed = JSON.parse(raw) as Partial<AcademyProgressState>;
    return {
      completed: parsed.completed && typeof parsed.completed === 'object' ? parsed.completed : {},
      claimedRewards: Array.isArray(parsed.claimedRewards) ? parsed.claimedRewards : [],
    };
  } catch {
    return { completed: {}, claimedRewards: [] };
  }
}

export function saveAcademyProgress(state: AcademyProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACADEMY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function recordAcademyResult(
  drill: PracticeDrill,
  score: number,
  stars: 0 | 1 | 2 | 3,
): AcademyProgressState {
  const mission = getAcademyMissionByDrill(drill);
  const current = loadAcademyProgress();
  if (!mission) return current;
  const prev = current.completed[mission.id];
  const nextStars = Math.max(prev?.stars ?? 0, stars) as 0 | 1 | 2 | 3;
  const nextScore = Math.max(prev?.bestScore ?? 0, score);
  current.completed[mission.id] = { stars: nextStars, bestScore: nextScore };
  saveAcademyProgress(current);
  return current;
}

export function getTotalAcademyStars(state: AcademyProgressState): number {
  return ACADEMY_MISSIONS.reduce((acc, m) => acc + (state.completed[m.id]?.stars ?? 0), 0);
}
