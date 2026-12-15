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
