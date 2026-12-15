import { CardTier } from './types';

export const WALKOUT_VIDEO_TIER_A = '/videos/ballondor-walkout-a.mp4'; // Pool A: Gold shine from book
export const WALKOUT_VIDEO_TIER_B = '/videos/ballondor-walkout-b.mp4'; // Pool B: Red shine from book
export const WALKOUT_VIDEO_TIER_C = '/videos/ballondor-walkout.mp4';   // Pool C: White shine from book
export const DEFAULT_WALKOUT_VIDEO_URL = WALKOUT_VIDEO_TIER_C;

export function getWalkoutVideoUrlForTier(tier: CardTier): string {
  if (tier === 'icon') return WALKOUT_VIDEO_TIER_A;
  if (tier === 'hero') return WALKOUT_VIDEO_TIER_B;
  return WALKOUT_VIDEO_TIER_C;
}
