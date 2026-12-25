import { CarDef, CarId, OpenWorldState } from './openWorldStore';

export type StoryNpcId =
  | 'maya'
  | 'carlos'
  | 'rico'
  | 'marcus'
  | 'sora'
  | 'elena'
  | 'mateo';

export interface StoryNpcDef {
  id: StoryNpcId;
  name: string;
  role: string;
  pos: { x: number; z: number; yaw: number };
  insideStadium?: boolean;
  accentHex: string;
  jerseyHex: string;
  pantsHex: string;
  skinHex: string;
  hairHex: string;
  headVariant: NonNullable<import('./types').PlayerProfile['appearance']['headVariant']>;
  greetingTag: string;
}

export interface DialogueChoice {
  id: string;
  label: string;
  tone: 'confident' | 'humble' | 'hustler';
  reply: string;
  cashDelta?: number;
  repDelta?: number;
  bondDelta?: number;
  advanceStory?: boolean;
  action?:
    | 'start_training'
    | 'launch_match'
    | 'open_cars'
    | 'open_drip'
    | 'open_furniture'
    | 'open_boats'
    | 'none';
}

export interface ActiveDialoguePayload {
  npcId: StoryNpcId;
  npcName: string;
  npcRole: string;
  accentHex: string;
  chapterLabel: string;
  text: string;
  choices: DialogueChoice[];
  isStoreGreeting?: boolean;
}

export interface StoryObjectiveHud {
  chapterLabel: string;
  title: string;
  objective: string;
  targetNpcId: StoryNpcId;
  targetX: number;
  targetZ: number;
  targetInsideStadium?: boolean;
  completedArcs: number;
}

export type TrainingDrillType = 'passing' | 'finishing' | 'skills';

export interface TrainingDrillDef {
  type: TrainingDrillType;
  title: string;
  coachOrder: string;
  targetCount: number;
  rewardCash: number;
  rewardRep: number;
}

export const TRAINING_DRILLS: TrainingDrillDef[] = [
  {
    type: 'passing',
    title: 'Team Passing Rondo',
    coachOrder: 'Sharp one-touch tempo! Complete 4 passes to your teammates with [X] or Pass.',
    targetCount: 4,
    rewardCash: 22000,
    rewardRep: 90,
  },
  {
    type: 'finishing',
    title: 'Both-Sides Finishing',
    coachOrder: 'Eyes up! Aim with the camera and bury 3 strikes into either goal with [F] or Shoot.',
    targetCount: 3,
    rewardCash: 28000,
    rewardRep: 110,
  },
  {
    type: 'skills',
    title: '1v1 Skills Circuit',
    coachOrder: 'Beat the press with flair! Pull off 3 skill moves [Q] while moving with the ball.',
    targetCount: 3,
    rewardCash: 24000,
    rewardRep: 95,
  },
];

// Walk-in Legends Arena pitch center (completely clear of exterior dome)
export const STADIUM_INTERIOR_CENTER = { x: 0, z: -340 };
export const STADIUM_INTERIOR_HALF_W = 28;
export const STADIUM_INTERIOR_HALF_L = 40;
export const STADIUM_EXIT_POS = { x: 0, z: -302.5 };
export const STADIUM_MATCH_ARCH_POS = { x: -24.5, z: -340 };

export const STORY_NPCS: StoryNpcDef[] = [
  {
    id: 'maya',
    name: 'Agent Maya',
    role: 'Career Agent',
    pos: { x: -29, z: 27, yaw: 2.35 },
    accentHex: '#10b981',
    jerseyHex: '#0f172a',
    pantsHex: '#1e293b',
    skinHex: '#c9936e',
    hairHex: '#1c1917',
    headVariant: 'head_youth_2',
    greetingTag: 'Contract & Story',
  },
  {
    id: 'carlos',
    name: 'Coach Carlos',
    role: 'Head Manager',
    pos: { x: STADIUM_INTERIOR_CENTER.x + 21, z: STADIUM_INTERIOR_CENTER.z + 6, yaw: -Math.PI * 0.5 },
    insideStadium: true,
    accentHex: '#f59e0b',
    jerseyHex: '#065f46',
    pantsHex: '#0f172a',
    skinHex: '#d4a37f',
    hairHex: '#475569',
    headVariant: 'head_maldini',
    greetingTag: 'Training & Tactics',
  },
  {
    id: 'rico',
    name: 'Rico',
    role: 'Cage King · Rival',
    pos: { x: 37.5, z: 18, yaw: -Math.PI * 0.5 },
    accentHex: '#f43f5e',
    jerseyHex: '#be123c',
    pantsHex: '#111827',
    skinHex: '#b97f5b',
    hairHex: '#09090b',
    headVariant: 'head_latino_1',
    greetingTag: 'Street Legend',
  },
  {
    id: 'marcus',
    name: 'Marcus Vance',
    role: 'Apex Motors Boss',
    pos: { x: 22.5, z: -18, yaw: -Math.PI * 0.5 },
    accentHex: '#f59e0b',
    jerseyHex: '#18181b',
    pantsHex: '#27272a',
    skinHex: '#8d5b3e',
    hairHex: '#0a0a0a',
    headVariant: 'head_afro_1',
    greetingTag: 'Dealership Lot',
  },
  {
    id: 'sora',
    name: 'Sora',
    role: 'Atelier Drip Director',
    pos: { x: 26.8, z: 26, yaw: -Math.PI * 0.5 },
    accentHex: '#fb7185',
    jerseyHex: '#f8fafc',
    pantsHex: '#334155',
    skinHex: '#e3bfa5',
    hairHex: '#0f172a',
    headVariant: 'head_youth_1',
    greetingTag: 'Style & Press',
  },
  {
    id: 'elena',
    name: 'Elena',
    role: 'Casa Living Designer',
    pos: { x: 26.8, z: 4, yaw: -Math.PI * 0.5 },
    accentHex: '#38bdf8',
    jerseyHex: '#1e3a5f',
    pantsHex: '#e2e8f0',
    skinHex: '#d7a98c',
    hairHex: '#451a03',
    headVariant: 'head_euro_1',
    greetingTag: 'Homes & Luxury',
  },
  {
    id: 'mateo',
    name: 'Captain Mateo',
    role: 'Marina Captain',
    pos: { x: 146, z: 48, yaw: -Math.PI * 0.5 },
    accentHex: '#06b6d4',
    jerseyHex: '#f8fafc',
    pantsHex: '#1e3a8a',
    skinHex: '#b88360',
    hairHex: '#334155',
    headVariant: 'head_latino_2',
    greetingTag: 'Harbor & Yachts',
  },
];

export const CAR_SALES_PITCHES: Record<CarId, { pitch: string; quirk: string }> = {
  ferrari_rosso: {
    pitch: "That's the Rosso 458 GT — pure naturally-aspirated V8 poetry. Lightweight, razor-sharp turn-in, and every kid in Palm Bay knows that exhaust note.",
    quirk: 'Iconic V8 · Free Starter Keys',
  },
  ferrari_nero: {
    pitch: 'Obsidian Nero 458 — matte-clear satin stealth finish, crimson stitched cabin, and remapped gears. Shows up silently to the stadium tunnel and owns the parking lot.',
    quirk: 'Stealth Spec · +17% Top Speed',
  },
  ferrari_vice: {
    pitch: 'Vice Turquoise 458 — custom coastal metallic flake built for Palm Bay sunsets. Tuned suspension lets you drift Ocean Blvd like butter.',
    quirk: 'Coastal Spec · Balanced Grip & Pace',
  },
  concept_hypercar: {
    pitch: "One-off Apex Concept X. Carbon monocoque, active aero, full sculpted cockpit — the fastest machine on the island. Sponsors literally fight over who films you arriving in this.",
    quirk: '1-of-1 Prototype · 194 km/h Top End',
  },
};

export function buildCarInspectionPitch(car: CarDef, owned: boolean): {
  title: string;
  bossNote: string;
  quirk: string;
  question: string;
} {
  const extra = CAR_SALES_PITCHES[car.id];
  return {
    title: car.name,
    bossNote: extra.pitch,
    quirk: extra.quirk,
    question: owned
      ? 'You already own the keys to this beast. Want me to pull it right out front for you?'
      : `Sticker is $${car.price.toLocaleString('en-US')}. Want to buy it right now and take the keys?`,
  };
}

interface StoryChapterSpec {
  id: number;
  title: string;
  objective: string;
  npcId: StoryNpcId;
  prompt: string;
  choices: DialogueChoice[];
}

const CORE_CHAPTERS: StoryChapterSpec[] = [
  {
    id: 0,
    title: 'Fresh Off the Bus',
    objective: 'Talk to Agent Maya outside your loft',
    npcId: 'maya',
    prompt:
      "You made it to Palm Bay! The press thinks you're just another raw kid with hype. Coach Carlos expects you inside Legends Arena today — and the street scouts are watching. How are you opening your chapter here?",
    choices: [
      {
        id: 'ch0_conf',
        label: '“I’m here to own this city.”',
        tone: 'confident',
        reply: "Love that fire. I slipped a $10k signing perk into your account. Head north into Legends Arena and meet Coach Carlos!",
        cashDelta: 10000,
        repDelta: 40,
        bondDelta: 2,
        advanceStory: true,
      },
      {
        id: 'ch0_hum',
        label: '“I’ll let my boots do the talking.”',
        tone: 'humble',
        reply: "Smart and grounded. Coaches respect that. Walk into the Stadium tunnel whenever you're ready — Carlos runs live team drills inside.",
        cashDelta: 6000,
        repDelta: 60,
        bondDelta: 3,
        advanceStory: true,
      },
      {
        id: 'ch0_hust',
        label: '“Get me sponsors and a bigger stage.”',
        tone: 'hustler',
        reply: "Already thinking like a brand. Win respect on the pitch and I'll line up fashion, yacht, and supercar deals. Start at Legends Arena!",
        cashDelta: 14000,
        repDelta: 25,
        bondDelta: 1,
        advanceStory: true,
      },
    ],
  },
  {
    id: 1,
    title: 'Earn Your Stripes',
    objective: 'Enter Legends Arena & speak with Coach Carlos',
    npcId: 'carlos',
    prompt:
      "Welcome inside Legends Arena! No free minutes here — matches don't kick off until you're sharp. Your teammates are waiting on the grass. Want to jump into a live training session right now?",
    choices: [
      {
        id: 'ch1_train',
        label: '“Start the training session!”',
        tone: 'confident',
        reply: "That's my player! Follow the drill on the scoreboard — pass, aim with your camera, and finish both goals cleanly.",
        repDelta: 45,
        bondDelta: 3,
        advanceStory: true,
        action: 'start_training',
      },
      {
        id: 'ch1_later',
        label: '“Just let me warm up on the pitch.”',
        tone: 'humble',
        reply: "Take your time. Shoot on both goals and test your skills — tap me anytime to start a team drill.",
        repDelta: 25,
        bondDelta: 2,
        advanceStory: true,
      },
      {
        id: 'ch1_match',
        label: '“Put me straight into matchday!”',
        tone: 'hustler',
        reply: "Gutsy! The kickoff arch is glowing on the west touchline when you're ready. Don't forget to train for bonus cash!",
        repDelta: 35,
        bondDelta: 1,
        advanceStory: true,
      },
    ],
  },
  {
    id: 2,
    title: 'The Palm Bay Cage',
    objective: 'Meet Rico at Sunset 1v1 Arena',
    npcId: 'rico',
    prompt:
      "So you're the pro signing everyone keeps whispering about. Stadium grass is soft, kid. Down here at Sunset Arena, the walls bite back and crowds don't lie. Think you can hang?",
    choices: [
      {
        id: 'ch2_conf',
        label: '“Step onto the court and watch.”',
        tone: 'confident',
        reply: "Ha! I like you already. Walk into the ring when you want smoke — both goals are live, aim your camera and shoot!",
        cashDelta: 12000,
        repDelta: 75,
        bondDelta: 3,
        advanceStory: true,
      },
      {
        id: 'ch2_hum',
        label: '“Respect your game — teach me a trick.”',
        tone: 'humble',
        reply: "Real recognizes real. Tap Q with the ball to cycle Rainbow Flick, Roulette, Heel Burst, and Elastico. Go tear the league up.",
        cashDelta: 8000,
        repDelta: 90,
        bondDelta: 4,
        advanceStory: true,
      },
    ],
  },
  {
    id: 3,
    title: 'Keys to the City',
    objective: 'Visit Apex Motors lot & talk to Marcus',
    npcId: 'marcus',
    prompt:
      "Word travels fast — Maya said the rising star needs real metal in the driveway. Every ride parked on my lot is open to inspect. Click any car out here and I'll break down the specs for you.",
    choices: [
      {
        id: 'ch3_look',
        label: '“Show me what you’ve got on the lot.”',
        tone: 'confident',
        reply: "Take a lap around the bays and click any car you like. No pressure — when you're ready, the keys are yours.",
        cashDelta: 15000,
        repDelta: 45,
        bondDelta: 2,
        advanceStory: true,
      },
      {
        id: 'ch3_deal',
        label: '“Give me your best VIP discount tip.”',
        tone: 'hustler',
        reply: "Win a couple drills and street games — I just threw $20k onto your tab as a welcome rebate. Go click a ride!",
        cashDelta: 20000,
        repDelta: 30,
        bondDelta: 3,
        advanceStory: true,
      },
    ],
  },
  {
    id: 4,
    title: 'Lights, Drip, Press',
    objective: 'Meet Sora at Atelier Drip',
    npcId: 'sora',
    prompt:
      "Half of being an icon is the tunnel walk. Magazines want a cover shot before the derby — walk up to any piece in here to check it out and lock your signature look!",
    choices: [
      {
        id: 'ch4_bold',
        label: '“Make me unforgettable.”',
        tone: 'confident',
        reply: "Period. Cover shoot locked — here's your appearance fee. Walk the racks and pick whatever hits hardest!",
        cashDelta: 18000,
        repDelta: 80,
        bondDelta: 3,
        advanceStory: true,
        action: 'open_drip',
      },
      {
        id: 'ch4_classic',
        label: '“Keep it clean and timeless.”',
        tone: 'humble',
        reply: "Old money tunnel energy. Love it. Take the sponsor check and browse whenever you're ready.",
        cashDelta: 15000,
        repDelta: 65,
        bondDelta: 2,
        advanceStory: true,
      },
    ],
  },
  {
    id: 5,
    title: 'Harbor After Dark',
    objective: 'Find Captain Mateo at Marina Pier',
    npcId: 'mateo',
    prompt:
      "Every big match leaves noise in your head. Out past the pier, the turquoise water clears it fast. Take the speedboat, jet ski, or yacht anytime — press E beside any hull to take the helm.",
    choices: [
      {
        id: 'ch5_sail',
        label: '“Point me to the fastest boat.”',
        tone: 'confident',
        reply: "Red Speedboat is fueled right off the dock, Jet Ski's humming south of the pier. Tear across those waves!",
        cashDelta: 16000,
        repDelta: 60,
        bondDelta: 3,
        advanceStory: true,
      },
      {
        id: 'ch5_chill',
        label: '“Thanks Captain — needed the ocean air.”',
        tone: 'humble',
        reply: "Anytime, champ. The sea's wide open with zero ropes. Come back after every big win!",
        cashDelta: 12000,
        repDelta: 70,
        bondDelta: 4,
        advanceStory: true,
      },
    ],
  },
  {
    id: 6,
    title: 'Build the Empire',
    objective: 'Visit Elena at Casa Living Showroom',
    npcId: 'elena',
    prompt:
      "Trophies look better in a space worthy of them. Whether you're staying in the loft or eyeing Vista Bay Mansion on the coast, I've staged real pieces right on this floor.",
    choices: [
      {
        id: 'ch6_lux',
        label: '“I want penthouse perfection.”',
        tone: 'hustler',
        reply: "Now you're speaking my language. Here's a brand-ambassador bonus — check out the pieces on the showroom floor!",
        cashDelta: 22000,
        repDelta: 85,
        bondDelta: 3,
        advanceStory: true,
      },
      {
        id: 'ch6_cozy',
        label: '“Somewhere to unwind with the squad.”',
        tone: 'humble',
        reply: "Warm velvet, good music, ocean breeze. I love designing for real players. Explore the showroom anytime!",
        cashDelta: 16000,
        repDelta: 75,
        bondDelta: 3,
        advanceStory: true,
      },
    ],
  },
  {
    id: 7,
    title: 'First Derby Legend',
    objective: 'Report to Agent Maya for the next chapter',
    npcId: 'maya',
    prompt:
      "Look at how far you've come — the stadium knows your name, the streets whisper it, and every door in Palm Bay opens when you walk in. From here on out, your legacy never ends. Ready for Endless Legacy Seasons?",
    choices: [
      {
        id: 'ch7_go',
        label: '“Bring on every single season!”',
        tone: 'confident',
        reply: "Legend mentality! I just banked a $40,000 milestone bonus. New storylines, rivals, manager drills, and sponsors will keep flowing forever!",
        cashDelta: 40000,
        repDelta: 150,
        bondDelta: 4,
        advanceStory: true,
      },
      {
        id: 'ch7_team',
        label: '“Let’s win it all for the fans.”',
        tone: 'humble',
        reply: "Pure icon energy. Enjoy the $35,000 bonus and keep talking to Coach Carlos, Rico, Marcus, Sora, Elena, and Mateo as the story unfolds!",
        cashDelta: 35000,
        repDelta: 180,
        bondDelta: 5,
        advanceStory: true,
      },
    ],
  },
];

// Never-ending dynamic Season Story arcs after Chapter 8!
const ENDLESS_ARCS: Array<Omit<StoryChapterSpec, 'id'>> = [
  {
    title: 'Secret Tactical Drill',
    objective: 'Meet Coach Carlos inside Legends Arena',
    npcId: 'carlos',
    prompt:
      "Scouts from the title contenders are leaking film of our last match. I cooked up a surprise session — nail it with the squad and we catch them completely flat-footed.",
    choices: [
      {
        id: 'end_t1',
        label: '“Run the drill right now, Boss.”',
        tone: 'confident',
        reply: "Sharp focus! Passing, finishing both sides, and flair under pressure. Let's work!",
        cashDelta: 18000,
        repDelta: 90,
        bondDelta: 2,
        advanceStory: true,
        action: 'start_training',
      },
      {
        id: 'end_t2',
        label: '“I’ll study the angles on my own.”',
        tone: 'humble',
        reply: "Every great #10 sees the geometry first. The pitch is yours.",
        cashDelta: 15000,
        repDelta: 75,
        bondDelta: 1,
        advanceStory: true,
      },
    ],
  },
  {
    title: 'Midnight Rematch Buzz',
    objective: 'Check in with Rico at Sunset 1v1 Arena',
    npcId: 'rico',
    prompt:
      "The whole neighborhood's betting clips of your skills went viral overnight. One more showdown under the sunset palms — crowds triple when you step on the concrete.",
    choices: [
      {
        id: 'end_r1',
        label: '“Tell them I never dodge a rematch.”',
        tone: 'confident',
        reply: "Big aura! Step in the arena whenever you want smoke — take this street pot bonus!",
        cashDelta: 26000,
        repDelta: 120,
        bondDelta: 3,
        advanceStory: true,
      },
      {
        id: 'end_r2',
        label: '“Let’s put on a charity show for the kids.”',
        tone: 'humble',
        reply: "Yo, respect through the roof. The whole block's cheering for you now.",
        cashDelta: 22000,
        repDelta: 150,
        bondDelta: 4,
        advanceStory: true,
      },
    ],
  },
  {
    title: 'Collector’s Lot Drop',
    objective: 'Meet Marcus at Apex Motors parking lot',
    npcId: 'marcus',
    prompt:
      "A billionaire client just tipped me off about your next match bonus. My lot's washed, waxed, and glowing under the floodlights — click any hood to hear the story.",
    choices: [
      {
        id: 'end_m1',
        label: '“Put me down for a VIP bonus check.”',
        tone: 'hustler',
        reply: "Always negotiating — love it! Dropped $30k from our Apex ambassador fund. Go look around!",
        cashDelta: 30000,
        repDelta: 80,
        bondDelta: 2,
        advanceStory: true,
      },
      {
        id: 'end_m2',
        label: '“I’ll inspect the lineup right now.”',
        tone: 'humble',
        reply: "Respect the craft! Click any ride on the lot and I'll walk you through it.",
        cashDelta: 20000,
        repDelta: 95,
        bondDelta: 3,
        advanceStory: true,
      },
    ],
  },
  {
    title: 'Global Cover Shoot',
    objective: 'Talk to Sora at Atelier Drip',
    npcId: 'sora',
    prompt:
      "Milan and Tokyo just asked for a Palm Bay exclusive drop. One quick approval from our cover star and your name prints on billboards worldwide.",
    choices: [
      {
        id: 'end_s1',
        label: '“Sign it — go global!”',
        tone: 'confident',
        reply: "Icon status locked! Wired $32,000 straight into your career account.",
        cashDelta: 32000,
        repDelta: 130,
        bondDelta: 3,
        advanceStory: true,
      },
      {
        id: 'end_s2',
        label: '“Donate half to youth street kits.”',
        tone: 'humble',
        reply: "You're genuinely built different. Fans everywhere adore that move.",
        cashDelta: 24000,
        repDelta: 170,
        bondDelta: 4,
        advanceStory: true,
      },
    ],
  },
  {
    title: 'Oceanfront Regatta',
    objective: 'Meet Captain Mateo at Marina Pier',
    npcId: 'mateo',
    prompt:
      "Clear turquoise horizon, zero traffic, warm trade wind. The harbor crew wants to celebrate your latest win with a speedboat sprint out past the Ferris wheel!",
    choices: [
      {
        id: 'end_mt1',
        label: '“Fire up the engines!”',
        tone: 'confident',
        reply: "That's the spirit! Here's $25,000 harbor prize money — grab any boat off the dock.",
        cashDelta: 25000,
        repDelta: 110,
        bondDelta: 3,
        advanceStory: true,
      },
      {
        id: 'end_mt2',
        label: '“I’ll cruise the yacht and recover.”',
        tone: 'humble',
        reply: "Legs fresh, head clear. Smart athlete move — see you at the top!",
        cashDelta: 20000,
        repDelta: 120,
        bondDelta: 3,
        advanceStory: true,
      },
    ],
  },
  {
    title: 'Mega Contract Whisper',
    objective: 'Check in with Agent Maya outside home',
    npcId: 'maya',
    prompt:
      "Three giant clubs and a global streaming doc just rang my phone asking for you. Every match, drill, car, and coastal escape writes the next episode!",
    choices: [
      {
        id: 'end_my1',
        label: '“Tell them I’m just getting started.”',
        tone: 'confident',
        reply: "Chills. Wired a $38,000 loyalty bonus — keep making history across Palm Bay!",
        cashDelta: 38000,
        repDelta: 160,
        bondDelta: 4,
        advanceStory: true,
      },
      {
        id: 'end_my2',
        label: '“Keep the doc focused on the grind.”',
        tone: 'humble',
        reply: "Authenticity sells more than hype. Huge respect — let's keep rolling!",
        cashDelta: 30000,
        repDelta: 185,
        bondDelta: 4,
        advanceStory: true,
      },
    ],
  },
];

export function getStoryObjective(state: OpenWorldState): StoryObjectiveHud {
  const chapter = Math.max(0, state.storyChapter || 0);
  const spec =
    chapter < CORE_CHAPTERS.length
      ? CORE_CHAPTERS[chapter]
      : ENDLESS_ARCS[(chapter - CORE_CHAPTERS.length) % ENDLESS_ARCS.length];
  const npc = STORY_NPCS.find((n) => n.id === spec.npcId) || STORY_NPCS[0];
  const season = chapter < CORE_CHAPTERS.length ? 1 : 2 + Math.floor((chapter - CORE_CHAPTERS.length) / ENDLESS_ARCS.length);
  return {
    chapterLabel: chapter < CORE_CHAPTERS.length ? `Chapter ${chapter + 1}` : `Season ${season} · Arc ${chapter + 1}`,
    title: spec.title,
    objective: spec.objective,
    targetNpcId: npc.id,
    targetX: npc.pos.x,
    targetZ: npc.pos.z,
    targetInsideStadium: npc.insideStadium,
    completedArcs: chapter,
  };
}

export function buildNpcDialogue(npcId: StoryNpcId, state: OpenWorldState, isStoreGreeting = false): ActiveDialoguePayload {
  const npc = STORY_NPCS.find((n) => n.id === npcId) || STORY_NPCS[0];
  const chapter = Math.max(0, state.storyChapter || 0);
  const spec =
    chapter < CORE_CHAPTERS.length
      ? CORE_CHAPTERS[chapter]
      : ENDLESS_ARCS[(chapter - CORE_CHAPTERS.length) % ENDLESS_ARCS.length];
  const season = chapter < CORE_CHAPTERS.length ? 1 : 2 + Math.floor((chapter - CORE_CHAPTERS.length) / ENDLESS_ARCS.length);
  const chapterLabel =
    chapter < CORE_CHAPTERS.length ? `Chapter ${chapter + 1} · ${spec.title}` : `Season ${season} · ${spec.title}`;

  // If this NPC is the active story quest giver, play their story scene!
  if (spec.npcId === npcId && !isStoreGreeting) {
    return {
      npcId: npc.id,
      npcName: npc.name,
      npcRole: npc.role,
      accentHex: npc.accentHex,
      chapterLabel,
      text: spec.prompt,
      choices: spec.choices,
    };
  }

  // Otherwise give rich live contextual store/stadium/free-roam banter!
  if (npcId === 'marcus') {
    return {
      npcId: 'marcus',
      npcName: npc.name,
      npcRole: npc.role,
      accentHex: npc.accentHex,
      chapterLabel: isStoreGreeting ? 'Apex Motors Lot' : chapterLabel,
      text: "Welcome to the Apex Motors lot, superstar! Click ANY car parked in the bays — I'll break down the specs and hand you the keys if you want to buy it.",
      isStoreGreeting,
      choices: [
        {
          id: 'marcus_browse',
          label: '“I’ll walk the lot and click a car.”',
          tone: 'confident',
          reply: "That's the way to buy metal — up close. Tap any car right in 3D!",
        },
        {
          id: 'marcus_catalog',
          label: '“Show me the full price sheet.”',
          tone: 'hustler',
          reply: "Right here on my tablet. Every spec and delivery slot ready!",
          action: 'open_cars',
        },
      ],
    };
  }

  if (npcId === 'carlos') {
    return {
      npcId: 'carlos',
      npcName: npc.name,
      npcRole: npc.role,
      accentHex: npc.accentHex,
      chapterLabel: 'Legends Arena · Training Pitch',
      text: "Squad's stretched and ready! Want me to call a team training drill, or are you feeling sharp enough to kick off the official match?",
      choices: [
        {
          id: 'carlos_drill',
          label: '“Call a team training drill!”',
          tone: 'confident',
          reply: "Line up! Follow the live objective — teammates are moving for your passes.",
          action: 'start_training',
        },
        {
          id: 'carlos_match',
          label: '“Start the official match.”',
          tone: 'hustler',
          reply: "Big lights on! Walk to the locker tunnel arch — good luck out there!",
          action: 'launch_match',
        },
        {
          id: 'carlos_free',
          label: '“I’ll keep shooting on my own.”',
          tone: 'humble',
          reply: "Both goals are open — aim with the camera and rip it!",
        },
      ],
    };
  }

  if (npcId === 'sora') {
    return {
      npcId: 'sora',
      npcName: npc.name,
      npcRole: npc.role,
      accentHex: npc.accentHex,
      chapterLabel: isStoreGreeting ? 'Atelier Drip Boutique' : chapterLabel,
      text: "Hey icon! Walk straight up to any jersey on the pedestals to inspect it up close, or ask me for the full lookbook.",
      isStoreGreeting,
      choices: [
        { id: 'sora_walk', label: '“I’ll browse the floor.”', tone: 'humble', reply: "Take your time — press E on anything that catches your eye!" },
        { id: 'sora_cat', label: '“Open the lookbook.”', tone: 'confident', reply: "Here's the entire season collection!", action: 'open_drip' },
      ],
    };
  }

  if (npcId === 'elena') {
    return {
      npcId: 'elena',
      npcName: npc.name,
      npcRole: npc.role,
      accentHex: npc.accentHex,
      chapterLabel: isStoreGreeting ? 'Casa Living Showroom' : chapterLabel,
      text: "Welcome inside Casa Living! Walk right up to any display piece on the marble floor — every item you buy gets delivered straight into your home.",
      isStoreGreeting,
      choices: [
        { id: 'elena_walk', label: '“I’ll look around in 3D.”', tone: 'humble', reply: "Enjoy! Press E next to any pedestal to place it home." },
        { id: 'elena_cat', label: '“Show me the decor list.”', tone: 'hustler', reply: "Everything's in stock and ready for white-glove delivery!", action: 'open_furniture' },
      ],
    };
  }

  if (npcId === 'mateo') {
    return {
      npcId: 'mateo',
      npcName: npc.name,
      npcRole: npc.role,
      accentHex: npc.accentHex,
      chapterLabel: 'Palm Bay Marina',
      text: "Calm turquoise swells today! Swim right off the sand or walk beside the speedboat, jet ski, motor yacht, or sailboat and press E to sail out.",
      choices: [
        { id: 'mateo_ok', label: '“I’m heading for the waves.”', tone: 'confident', reply: "Have a blast out there — hold Shift for turbo!" },
      ],
    };
  }

  return {
    npcId: npc.id,
    npcName: npc.name,
    npcRole: npc.role,
    accentHex: npc.accentHex,
    chapterLabel,
    text: `Good seeing you, legend! Current story goal: ${spec.objective}. Keep building your bond across Palm Bay — your career never stops growing.`,
    choices: [
      { id: 'gen_ok', label: '“On my way.”', tone: 'confident', reply: "Go shine out there!" },
    ],
  };
}
