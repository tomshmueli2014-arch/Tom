import {
  AIDifficulty,
  CameraMode,
  PlayerId,
  PracticeDrill,
  SquadSource,
  StadiumAtmosphere,
} from './types';

export type ResolutionScaleSetting = 'auto' | '720p' | '1080p' | '1440p' | '4k';
export type ShadowsQualitySetting = 'auto' | 'off' | 'medium' | 'high';
export type CrowdQualitySetting = 'auto' | 'off' | 'low' | 'medium' | 'high';
export type GrassBladesSetting = 'auto' | 'on' | 'off';
export type AppThemeId =
  | 'midnight_teal'
  | 'fc_royal'
  | 'ballondor_gold'
  | 'legends_crimson'
  | 'clean_slate';

export interface AppThemeOption {
  id: AppThemeId;
  name: string;
  subtitle: string;
  bgHex: string;
  surfaceHex: string;
  surfaceAltHex: string;
  accentHex: string;
  accentFgHex: string;
  secondaryHex: string;
  borderHex: string;
  textHex: string;
  mutedHex: string;
  glowRgba: string;
}

export const APP_THEMES: AppThemeOption[] = [
  {
    id: 'midnight_teal',
    name: 'Pitch Volt',
    subtitle: 'Signature Dark',
    bgHex: '#07090E',
    surfaceHex: '#0F1623',
    surfaceAltHex: '#152033',
    accentHex: '#C8FF29',
    accentFgHex: '#07090E',
    secondaryHex: '#00E072',
    borderHex: 'rgba(255,255,255,0.12)',
    textHex: '#F8FAFC',
    mutedHex: '#94A3B8',
    glowRgba: 'rgba(200,255,41,0.22)',
  },
  {
    id: 'fc_royal',
    name: 'FC Royal Blue',
    subtitle: 'Champions Night',
    bgHex: '#060B1A',
    surfaceHex: '#0D1730',
    surfaceAltHex: '#132247',
    accentHex: '#38BDF8',
    accentFgHex: '#041224',
    secondaryHex: '#60A5FA',
    borderHex: 'rgba(96,165,250,0.22)',
    textHex: '#F8FAFC',
    mutedHex: '#93C5FD',
    glowRgba: 'rgba(56,189,248,0.24)',
  },
  {
    id: 'ballondor_gold',
    name: "Ballon d'Or Gold",
    subtitle: 'Imperial Trophy',
    bgHex: '#0B0905',
    surfaceHex: '#18130B',
    surfaceAltHex: '#231C10',
    accentHex: '#F5D27A',
    accentFgHex: '#1A1102',
    secondaryHex: '#F59E0B',
    borderHex: 'rgba(245,210,122,0.26)',
    textHex: '#FFFDF7',
    mutedHex: '#D6C39A',
    glowRgba: 'rgba(245,210,122,0.24)',
  },
  {
    id: 'legends_crimson',
    name: 'Legends Obsidian',
    subtitle: 'Icons Gala',
    bgHex: '#0D060B',
    surfaceHex: '#190C14',
    surfaceAltHex: '#26131F',
    accentHex: '#FB7185',
    accentFgHex: '#1C050C',
    secondaryHex: '#F43F5E',
    borderHex: 'rgba(251,113,133,0.22)',
    textHex: '#FFF5F7',
    mutedHex: '#FDA4AF',
    glowRgba: 'rgba(244,63,94,0.22)',
  },
  {
    id: 'clean_slate',
    name: 'Emerald Turf',
    subtitle: 'Stadium Mint',
    bgHex: '#050E0B',
    surfaceHex: '#0B1D17',
    surfaceAltHex: '#122B22',
    accentHex: '#00E072',
    accentFgHex: '#03150B',
    secondaryHex: '#34D399',
    borderHex: 'rgba(52,211,153,0.24)',
    textHex: '#ECFDF5',
    mutedHex: '#A7F3D0',
    glowRgba: 'rgba(0,224,114,0.24)',
  },
];

export function getAppThemeOption(id: AppThemeId | undefined): AppThemeOption {
  return APP_THEMES.find((t) => t.id === id) || APP_THEMES[0];
}

export function applyAppTheme(themeId: AppThemeId | undefined): AppThemeOption {
  const opt = getAppThemeOption(themeId);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = opt.id;
    root.style.setProperty('--app-bg', opt.bgHex);
    root.style.setProperty('--app-surface', opt.surfaceHex);
    root.style.setProperty('--app-surface-alt', opt.surfaceAltHex);
    root.style.setProperty('--app-accent', opt.accentHex);
    root.style.setProperty('--app-accent-fg', opt.accentFgHex);
    root.style.setProperty('--app-secondary', opt.secondaryHex);
    root.style.setProperty('--app-border', opt.borderHex);
    root.style.setProperty('--app-text', opt.textHex);
    root.style.setProperty('--app-muted', opt.mutedHex);
    root.style.setProperty('--app-glow', opt.glowRgba);
  }
  return opt;
}

export interface UserSettings {
  cameraMode: CameraMode;
  difficulty: AIDifficulty;
  atmosphere: StadiumAtmosphere;
  matchDurationSec: number;
  practiceDrill: PracticeDrill;
  practicePlayerId: PlayerId;
  squadSource: SquadSource;
  muted: boolean;
  commentaryEnabled: boolean;
  touchControlsMode: 'auto' | 'on' | 'off';
  swipeCurveSensitivity: 'standard' | 'high';
  showControlsHint: boolean;
  resolutionScale: ResolutionScaleSetting;
  shadowsQuality: ShadowsQualitySetting;
  crowdQuality: CrowdQualitySetting;
  grassBladesQuality: GrassBladesSetting;
  theme: AppThemeId;
}

const STORAGE_KEY = 'sl27_user_settings_v1';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  cameraMode: 'broadcast',
  difficulty: 'pro',
  atmosphere: 'night',
  matchDurationSec: 180,
  practiceDrill: 'freekick',
  practicePlayerId: 'messi',
  squadSource: 'legends',
  muted: false,
  commentaryEnabled: true,
  touchControlsMode: 'on',
  swipeCurveSensitivity: 'standard',
  showControlsHint: true,
  resolutionScale: 'auto',
  shadowsQuality: 'auto',
  crowdQuality: 'auto',
  grassBladesQuality: 'auto',
  theme: 'midnight_teal',
};

export function loadUserSettings(): UserSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_USER_SETTINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_USER_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      cameraMode:
        parsed.cameraMode === 'broadcast' ||
        parsed.cameraMode === 'stadium' ||
        parsed.cameraMode === 'pro' ||
        parsed.cameraMode === 'dynamic'
          ? parsed.cameraMode
          : DEFAULT_USER_SETTINGS.cameraMode,
      difficulty:
        parsed.difficulty === 'beginner' ||
        parsed.difficulty === 'amateur' ||
        parsed.difficulty === 'pro' ||
        parsed.difficulty === 'worldclass'
          ? parsed.difficulty
          : DEFAULT_USER_SETTINGS.difficulty,
      atmosphere:
        parsed.atmosphere === 'midday' ||
        parsed.atmosphere === 'sunset' ||
        parsed.atmosphere === 'night'
          ? parsed.atmosphere
          : DEFAULT_USER_SETTINGS.atmosphere,
      matchDurationSec:
        parsed.matchDurationSec === 120 ||
        parsed.matchDurationSec === 180 ||
        parsed.matchDurationSec === 300
          ? parsed.matchDurationSec
          : DEFAULT_USER_SETTINGS.matchDurationSec,
      practiceDrill:
        parsed.practiceDrill === 'freekick' ||
        parsed.practiceDrill === 'penalty' ||
        parsed.practiceDrill === 'dribbling' ||
        parsed.practiceDrill === 'passing' ||
        parsed.practiceDrill === 'freeplay' ||
        parsed.practiceDrill === 'finesse'
          ? parsed.practiceDrill
          : DEFAULT_USER_SETTINGS.practiceDrill,
      practicePlayerId:
        typeof parsed.practicePlayerId === 'string' && parsed.practicePlayerId.trim().length > 0
          ? parsed.practicePlayerId
          : DEFAULT_USER_SETTINGS.practicePlayerId,
      squadSource:
        parsed.squadSource === 'legends' || parsed.squadSource === 'club'
          ? parsed.squadSource
          : DEFAULT_USER_SETTINGS.squadSource,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_USER_SETTINGS.muted,
      commentaryEnabled:
        typeof parsed.commentaryEnabled === 'boolean'
          ? parsed.commentaryEnabled
          : DEFAULT_USER_SETTINGS.commentaryEnabled,
      touchControlsMode:
        parsed.touchControlsMode === 'auto' ||
        parsed.touchControlsMode === 'on' ||
        parsed.touchControlsMode === 'off'
          ? parsed.touchControlsMode
          : DEFAULT_USER_SETTINGS.touchControlsMode,
      swipeCurveSensitivity:
        parsed.swipeCurveSensitivity === 'standard' || parsed.swipeCurveSensitivity === 'high'
          ? parsed.swipeCurveSensitivity
          : DEFAULT_USER_SETTINGS.swipeCurveSensitivity,
      showControlsHint:
        typeof parsed.showControlsHint === 'boolean'
          ? parsed.showControlsHint
          : DEFAULT_USER_SETTINGS.showControlsHint,
      resolutionScale:
        parsed.resolutionScale === 'auto' ||
        parsed.resolutionScale === '720p' ||
        parsed.resolutionScale === '1080p' ||
        parsed.resolutionScale === '1440p' ||
        parsed.resolutionScale === '4k'
          ? parsed.resolutionScale
          : DEFAULT_USER_SETTINGS.resolutionScale,
      shadowsQuality:
        parsed.shadowsQuality === 'auto' ||
        parsed.shadowsQuality === 'off' ||
        parsed.shadowsQuality === 'medium' ||
        parsed.shadowsQuality === 'high'
          ? parsed.shadowsQuality
          : DEFAULT_USER_SETTINGS.shadowsQuality,
      crowdQuality:
        parsed.crowdQuality === 'auto' ||
        parsed.crowdQuality === 'off' ||
        parsed.crowdQuality === 'low' ||
        parsed.crowdQuality === 'medium' ||
        parsed.crowdQuality === 'high'
          ? parsed.crowdQuality
          : DEFAULT_USER_SETTINGS.crowdQuality,
      grassBladesQuality:
        parsed.grassBladesQuality === 'auto' ||
        parsed.grassBladesQuality === 'on' ||
        parsed.grassBladesQuality === 'off'
          ? parsed.grassBladesQuality
          : DEFAULT_USER_SETTINGS.grassBladesQuality,
      theme:
        parsed.theme === 'midnight_teal' ||
        parsed.theme === 'fc_royal' ||
        parsed.theme === 'ballondor_gold' ||
        parsed.theme === 'legends_crimson' ||
        parsed.theme === 'clean_slate'
          ? parsed.theme
          : DEFAULT_USER_SETTINGS.theme,
    };
  } catch {
    return { ...DEFAULT_USER_SETTINGS };
  }
}

export function saveUserSettings(settings: UserSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}
