import React, { useMemo, useState } from 'react';
import { Check, Eye, RotateCw, User, UserCheck, X } from 'lucide-react';
import {
  buildCareerPlayerProfile,
  CareerPlayerConfig,
  CareerPosition,
  CareerState,
  HeadVariant,
} from '../game/careerStore';
import { ClubCrest, NationFlag } from './ClubFlags';
import { PlayerPreview3D, PreviewCameraView } from './PlayerPreview3D';

interface PlayerCreatorModalProps {
  career: CareerState;
  mode: 'create' | 'edit';
  onSave: (
    config: Omit<
      CareerPlayerConfig,
      'id' | 'ovr' | 'stats' | 'skillMoves' | 'weakFoot' | 'preferredFoot' | 'heightLabel'
    >,
  ) => void;
  onClose?: () => void;
}

const POSITIONS: { id: CareerPosition; label: string }[] = [
  { id: 'ST', label: 'ST · Striker' },
  { id: 'RW', label: 'RW · Right Wing' },
  { id: 'LW', label: 'LW · Left Wing' },
  { id: 'CAM', label: 'CAM · Attacking Mid' },
  { id: 'CM', label: 'CM · Central Mid' },
  { id: 'CB', label: 'CB · Center Back' },
  { id: 'GK', label: 'GK · Goalkeeper' },
];

const COUNTRIES = [
  'Spain',
  'Argentina',
  'Brazil',
  'Portugal',
  'France',
  'England',
  'Germany',
  'Netherlands',
  'Italy',
  'Norway',
  'Belgium',
  'Croatia',
  'Uruguay',
  'Colombia',
  'Morocco',
  'Japan',
  'South Korea',
  'USA',
  'Canada',
  'Mexico',
  'Nigeria',
  'Senegal',
  'Egypt',
  'Poland',
  'Sweden',
  'Denmark',
  'Switzerland',
  'Turkey',
  'Ukraine',
  'Austria',
];

const SKIN_TONES = [
  { hex: '#fde0c8', label: 'Fair' },
  { hex: '#f1c29d', label: 'Light' },
  { hex: '#e6b89c', label: 'Warm' },
  { hex: '#c88c62', label: 'Olive' },
  { hex: '#9e643f', label: 'Tan' },
  { hex: '#714329', label: 'Deep' },
  { hex: '#4b2a19', label: 'Dark' },
];

const HEAD_MODEL_OPTIONS: { id: HeadVariant; label: string; desc: string }[] = [
  { id: 'head_yamal', label: 'Lamine Yamal', desc: 'Wonderkid 3D head & braids' },
  { id: 'head_messi', label: 'Lionel Messi', desc: '3D head & swept dark hair' },
  { id: 'head_ronaldo', label: 'C. Ronaldo', desc: '3D head & athletic fade' },
  { id: 'head_mbappe', label: 'Kylian Mbappé', desc: 'French superstar 3D head' },
  { id: 'head_bellingham', label: 'J. Bellingham', desc: 'Midfield star 3D head' },
  { id: 'head_pedri', label: 'Pedri', desc: 'Barça maestro 3D head' },
  { id: 'head_vinicius', label: 'Vinícius Jr.', desc: 'Brazilian winger 3D head' },
  { id: 'head_haaland', label: 'Erling Haaland', desc: 'Nordic striker 3D head' },
  { id: 'head_palmer', label: 'Cole Palmer', desc: 'Playmaker 3D head' },
  { id: 'head_saka', label: 'Bukayo Saka', desc: 'Right winger 3D head' },
  { id: 'head_youth_1', label: 'La Masia Prospect', desc: 'Youth 3D head & short dark hair' },
  { id: 'head_youth_2', label: 'Academy Curls', desc: 'Deep-tone 3D head & curls' },
  { id: 'head_euro_1', label: 'Euro Curly', desc: '3D head & dark wavy curls' },
  { id: 'head_euro_2', label: 'Euro Athletic', desc: '3D head & textured brown fade' },
  { id: 'head_euro_3', label: 'Galactico Beard', desc: '3D head & wavy hair + beard' },
  { id: 'head_latino_1', label: 'Blonde Crop', desc: '3D head & light textured hair' },
  { id: 'head_latino_2', label: 'Iberian Classic', desc: '3D head & short brown hair' },
  { id: 'head_afro_1', label: 'Afro Fade', desc: 'Deep-tone 3D head & short fade' },
  { id: 'head_afro_3', label: 'Afro-Latino Beard', desc: '3D head & dark curls + beard' },
  { id: 'head_mena_1', label: 'Mediterranean', desc: '3D head & thick dark wavy hair' },
  { id: 'head_custom', label: 'Custom Buzz Cut', desc: 'Skin & eye customizable 3D head' },
];

const EYE_COLORS = [
  { hex: '#3b2416', label: 'Brown' },
  { hex: '#1d4ed8', label: 'Blue' },
  { hex: '#15803d', label: 'Green' },
  { hex: '#6b4f24', label: 'Hazel' },
  { hex: '#334155', label: 'Slate' },
];

const CELEBRATIONS: { id: CareerPlayerConfig['celebration']; label: string }[] = [
  { id: 'sky_point', label: 'Point to Sky' },
  { id: 'siuuu', label: 'Siuuu Spin' },
  { id: 'fist_pump', label: 'Fist Pump' },
];

export const PlayerCreatorModal: React.FC<PlayerCreatorModalProps> = ({
  career,
  mode,
  onSave,
  onClose,
}) => {
  const [name, setName] = useState(career.player.name);
  const [shirtName, setShirtName] = useState(career.player.shirtName);
  const [number, setNumber] = useState(career.player.number);
  const [position, setPosition] = useState<CareerPosition>(career.player.position);
  const [nationality, setNationality] = useState(career.player.nationality);
  const [skinHex, setSkinHex] = useState(career.player.skinHex);
  const [headVariant, setHeadVariant] = useState<HeadVariant>(
    career.player.headVariant || (career.calendarDaysElapsed <= 20 ? 'head_youth_1' : 'head_custom'),
  );
  const [hairHex] = useState(career.player.hairHex);
  const [eyeHex, setEyeHex] = useState(career.player.eyeHex);
  const [facePhotoId] = useState<string>(career.player.facePhotoId || 'yamal');
  const [celebration, setCelebration] = useState<CareerPlayerConfig['celebration']>(
    career.player.celebration,
  );
  const [cameraView, setCameraView] = useState<PreviewCameraView>('full');

  const previewProfile = useMemo(() => {
    const draftCareer: CareerState = {
      ...career,
      player: {
        ...career.player,
        name: name.trim() || 'Academy Star',
        shirtName: (shirtName.trim() || name.trim() || 'PLAYER').toUpperCase().slice(0, 14),
        number: Math.min(99, Math.max(1, Number(number) || 10)),
        position,
        nationality,
        skinHex,
        headVariant,
        hairVariant: 'embedded',
        hairHex,
        eyeHex,
        hasBeard: false,
        facePhotoId,
        celebration,
      },
    };
    return buildCareerPlayerProfile(draftCareer);
  }, [
    career,
    name,
    shirtName,
    number,
    position,
    nationality,
    skinHex,
    headVariant,
    hairHex,
    eyeHex,
    facePhotoId,
    celebration,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || 'Leo Silva';
    const cleanShirt = (shirtName.trim() || cleanName.split(' ').pop() || cleanName)
      .toUpperCase()
      .slice(0, 14);
    onSave({
      name: cleanName,
      shirtName: cleanShirt,
      number: Math.min(99, Math.max(1, Number(number) || 10)),
      position,
      nationality,
      skinHex,
      headVariant,
      hairVariant: 'embedded',
      hairHex,
      eyeHex,
      hasBeard: false,
      facePhotoId,
      celebration,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl max-h-[94vh] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <ClubCrest clubName={previewProfile.clubName} size="md" className="w-9 h-9" />
            <div className="min-w-0">
              <div className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-emerald-700">
                {mode === 'create'
                  ? 'FC 27 PLAYER CAREER · FIRST-TEAM PRO INTAKE'
                  : 'CAREER APPEARANCE & KIT CUSTOMIZER'}
              </div>
              <h2 className="font-display text-2xl font-black uppercase tracking-wide text-slate-900 leading-tight truncate">
                {mode === 'create' ? 'Create Your Pro Wonderkid' : 'Customize Player'}
              </h2>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Player Creator"
              className="w-10 h-10 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto"
        >
          {/* Left 3D Model Studio */}
          <div className="lg:col-span-5 bg-gradient-to-b from-slate-50 via-white to-slate-100 border-b lg:border-b-0 lg:border-r border-slate-200 p-4 flex flex-col justify-between min-h-[360px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono-tabular font-bold text-slate-600">
                <NationFlag nationality={nationality} size="sm" />
                <span>{nationality}</span>
                <span>·</span>
                <span>AGE {career.age}</span>
                <span>·</span>
                <span className="text-emerald-700">{position}</span>
              </div>
              <div className="flex items-center gap-1 bg-slate-200/75 p-1 rounded-lg">
                {(
                  [
                    { id: 'full', label: 'Full', icon: User },
                    { id: 'face', label: 'Face', icon: Eye },
                    { id: 'back', label: 'Back #', icon: RotateCw },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = cameraView === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCameraView(tab.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors ${
                        active
                          ? 'bg-slate-900 text-white shadow-sm'
                          : 'text-slate-700 hover:bg-white/70'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative flex-1 min-h-[270px] sm:min-h-[340px] my-2 rounded-xl overflow-hidden bg-[radial-gradient(circle_at_50%_38%,rgba(16,185,129,0.12),transparent_65%)] border border-slate-200/80">
              <PlayerPreview3D profile={previewProfile} cameraView={cameraView} className="w-full h-full" />
              <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-mono-tabular text-slate-500">
                <span>Drag model to rotate 360°</span>
                <span className="font-bold text-slate-900">
                  #{previewProfile.number} {previewProfile.shirtName}
                </span>
              </div>
            </div>

            <div className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-bold text-slate-900">{previewProfile.clubName}</div>
                <div className="text-slate-500">
                  Ages +1 year every 20 California calendar days
                </div>
              </div>
              <div className="text-right font-mono-tabular">
                <div className="text-[10px] uppercase text-slate-400">Starting OVR</div>
                <div className="text-lg font-black text-emerald-700 tabular-nums">
                  {previewProfile.ovr}
                </div>
              </div>
            </div>
          </div>

          {/* Right Customization Controls */}
          <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col gap-4 overflow-y-auto">
            {/* Identity & Kit Number */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Player Full Name
                </label>
                <input
                  type="text"
                  maxLength={24}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Leo Silva"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="sm:col-span-5">
                <label className="block text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Jersey Back Name (Bold Black)
                </label>
                <input
                  type="text"
                  maxLength={14}
                  required
                  value={shirtName}
                  onChange={(e) => setShirtName(e.target.value.toUpperCase())}
                  placeholder="SILVA"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm font-black uppercase tracking-wider text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Kit #
                </label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  required
                  value={number}
                  onChange={(e) => setNumber(Math.min(99, Math.max(1, Number(e.target.value) || 1)))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm font-mono-tabular font-black text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            {/* Pitch Position & Origin Country */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Pitch Position
                </label>
                <select
                  value={position}
                  onChange={(e) => setPosition(e.target.value as CareerPosition)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:border-emerald-600"
                >
                  {POSITIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Origin / Country
                </label>
                <div className="flex items-center gap-2 px-3 py-1.5 min-h-[40px] rounded-lg bg-slate-50 border border-slate-300 focus-within:border-emerald-600">
                  <NationFlag nationality={nationality} size="sm" />
                  <select
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    className="w-full bg-transparent text-sm font-semibold text-slate-900 focus:outline-none"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Real 3D Head Model Selection */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-slate-500">
                  Real 3D Head Model ({HEAD_MODEL_OPTIONS.length} Real 3D Models)
                </div>
                <button
                  type="button"
                  onClick={() => setCameraView('face')}
                  className="text-[11px] font-bold text-emerald-700 hover:text-emerald-600 cursor-pointer"
                >
                  Zoom to Head
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-56 overflow-y-auto pr-1">
                {HEAD_MODEL_OPTIONS.map((h) => {
                  const active = headVariant === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setHeadVariant(h.id)}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col justify-between ${
                        active
                          ? 'bg-emerald-50/90 border-emerald-600 text-emerald-950 ring-2 ring-emerald-500/25 shadow-sm'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-black tracking-tight">{h.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                      </div>
                      <span className="text-[10px] text-slate-500 leading-tight">{h.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Skin Color */}
            <div>
              <div className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Skin Color
              </div>
              <div className="flex flex-wrap gap-2">
                {SKIN_TONES.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    onClick={() => setSkinHex(s.hex)}
                    title={s.label}
                    className={`min-h-[38px] px-2.5 rounded-lg border flex items-center gap-2 text-xs font-semibold cursor-pointer ${
                      skinHex === s.hex
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/30'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-sm border border-black/15"
                      style={{ backgroundColor: s.hex }}
                    />
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Eye Color & Goal Celebration */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div className="sm:col-span-5">
                <div className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Eye Color (Custom Head)
                </div>
                <div className="flex flex-wrap gap-2">
                  {EYE_COLORS.map((e) => (
                    <button
                      key={e.hex}
                      type="button"
                      onClick={() => setEyeHex(e.hex)}
                      title={e.label}
                      className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                        eyeHex === e.hex
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: e.hex }}
                      />
                      <span>{e.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-7">
                <div className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Goal Celebration
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {CELEBRATIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCelebration(c.id)}
                      className={`py-2 px-2 rounded-lg border text-xs font-bold cursor-pointer ${
                        celebration === c.id
                          ? 'bg-amber-500 text-slate-950 border-amber-500'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Submit Bar */}
            <div className="pt-2 mt-auto border-t border-slate-200 flex items-center justify-end gap-3">
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-bold cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-display text-lg font-black uppercase tracking-wide flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <UserCheck className="w-5 h-5" />
                {mode === 'create' ? `Sign ${previewProfile.clubName} Contract` : 'Save Player Look'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
