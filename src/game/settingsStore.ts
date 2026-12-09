import {
  AIDifficulty,
  CameraMode,
  PracticeDrill,
  SquadSource,
  StadiumAtmosphere,
} from './types';

export interface UserSettings {
  cameraMode: CameraMode;
  difficulty: AIDifficulty;
  atmosphere: StadiumAtmosphere;
  matchDurationSec: number;
  practiceDrill: PracticeDrill;
  squadSource: SquadSource;
  muted: boolean;
  commentaryEnabled: boolean;
  touchControlsMode: 'auto' | 'on' | 'off';
  swipeCurveSensitivity: 'standard' | 'high';
  showControlsHint: boolean;
}

const STORAGE_KEY = 'sl27_user_settings_v1';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  cameraMode: 'broadcast',
  difficulty: 'pro',
  atmosphere: 'night',
  matchDurationSec: 180,
  practiceDrill: 'freekick',
  squadSource: 'legends',
  muted: false,
  commentaryEnabled: true,
  touchControlsMode: 'on',
  swipeCurveSensitivity: 'standard',
  showControlsHint: true,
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
