export type DevicePerfTier = 'low' | 'medium' | 'high';

export interface DevicePerformanceProfile {
  tier: DevicePerfTier;
  isMobile: boolean;
  isSoftwareGl: boolean;
  maxPixelRatio: number;
  forcePixelRatio?: boolean;
  shadowsEnabled: boolean;
  shadowMapSize: 512 | 1024;
  crowdDensity: number;
  crowdUpdateHz: number;
  grassBladesEnabled: boolean;
  trailsEnabled: boolean;
  antialias: boolean;
  targetFps: 30;
}

const PROFILE_PRESETS: Record<DevicePerfTier, Omit<DevicePerformanceProfile, 'isMobile' | 'isSoftwareGl' | 'targetFps'>> = {
  high: {
    tier: 'high',
    maxPixelRatio: 1.35,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    crowdDensity: 1.0,
    crowdUpdateHz: 24,
    grassBladesEnabled: true,
    trailsEnabled: true,
    antialias: true,
  },
  medium: {
    tier: 'medium',
    maxPixelRatio: 1.0,
    shadowsEnabled: true,
    shadowMapSize: 512,
    crowdDensity: 0.58,
    crowdUpdateHz: 14,
    grassBladesEnabled: false,
    trailsEnabled: true,
    antialias: false,
  },
  low: {
    tier: 'low',
    maxPixelRatio: 0.85,
    shadowsEnabled: false,
    shadowMapSize: 512,
    crowdDensity: 0.32,
    crowdUpdateHz: 8,
    grassBladesEnabled: false,
    trailsEnabled: false,
    antialias: false,
  },
};

function probeGpuRenderer(): { gpuString: string; isSoftwareGl: boolean } {
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ||
      canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) {
      return { gpuString: 'none', isSoftwareGl: true };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpuString = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuString);
    return { gpuString, isSoftwareGl };
  } catch {
    return { gpuString: 'unknown', isSoftwareGl: false };
  }
}

function detectIsMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const maxTouch = navigator.maxTouchPoints ?? 0;
  return uaMobile || (coarse && maxTouch > 0 && Math.min(window.innerWidth, window.innerHeight) < 1024);
}

function measureMainThreadRefreshFps(sampleMs = 170): Promise<number> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof requestAnimationFrame === 'undefined') {
      resolve(60);
      return;
    }
    const start = performance.now();
    let frames = 0;
    const step = (now: number) => {
      frames += 1;
      const elapsed = now - start;
      if (elapsed >= sampleMs || frames >= 16) {
        const fps = elapsed > 10 ? (frames * 1000) / elapsed : 60;
        resolve(fps);
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

export function getDefaultPerformanceProfile(): DevicePerformanceProfile {
  const isMobile = detectIsMobileDevice();
  const { isSoftwareGl } = probeGpuRenderer();
  const tier: DevicePerfTier = isSoftwareGl ? 'low' : isMobile ? 'medium' : 'high';
  const preset = PROFILE_PRESETS[tier];
  return {
    ...preset,
    maxPixelRatio: isMobile && tier === 'high' ? 1.15 : preset.maxPixelRatio,
    isMobile,
    isSoftwareGl,
    targetFps: 30,
  };
}

export async function detectDevicePerformanceProfile(): Promise<DevicePerformanceProfile> {
  const isMobile = detectIsMobileDevice();
  const { gpuString, isSoftwareGl } = probeGpuRenderer();
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const memGb =
    typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4)
      : 4;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const sampledFps = await measureMainThreadRefreshFps(170);

  const isWeakGpu =
    /Mali-4|Mali-T|Adreno \(TM\) [2345]\d{2}|PowerVR|VideoCore|HD Graphics [2345]\d{2}|UHD Graphics 600|Radeon R[234]/i.test(
      gpuString,
    );
  const isStrongGpu =
    /RTX|GTX 1[06]|GTX 2|GTX 3|GTX 4|Radeon RX|Apple M[1-9]|Apple GPU|Adreno \(TM\) 7[3456]|Immortalis|G715/i.test(
      gpuString,
    );

  let tier: DevicePerfTier = 'medium';

  if (
    isSoftwareGl ||
    isWeakGpu ||
    cores <= 2 ||
    memGb <= 2 ||
    sampledFps < 34 ||
    (isMobile && cores <= 4 && memGb <= 3)
  ) {
    tier = 'low';
  } else if (
    (isStrongGpu && sampledFps >= 48 && memGb >= 4) ||
    (!isMobile && cores >= 6 && memGb >= 8 && sampledFps >= 52)
  ) {
    tier = 'high';
  } else {
    tier = 'medium';
  }

  const preset = PROFILE_PRESETS[tier];
  const cappedDpr =
    tier === 'high'
      ? Math.min(isMobile ? 1.15 : 1.35, Math.max(1, dpr))
      : tier === 'medium'
      ? Math.min(1.0, Math.max(0.9, dpr))
      : 0.85;

  return {
    ...preset,
    maxPixelRatio: cappedDpr,
    shadowsEnabled: tier === 'low' ? false : !(isMobile && tier === 'medium'),
    grassBladesEnabled: tier === 'high' && !isMobile,
    isMobile,
    isSoftwareGl,
    targetFps: 30,
  };
}

export function getDowngradedProfile(
  current: DevicePerformanceProfile,
): DevicePerformanceProfile | null {
  if (current.tier === 'high') {
    return {
      ...current,
      ...PROFILE_PRESETS.medium,
      shadowsEnabled: !current.isMobile,
      grassBladesEnabled: false,
      maxPixelRatio: 1.0,
    };
  }
  if (current.tier === 'medium') {
    return {
      ...current,
      ...PROFILE_PRESETS.low,
      maxPixelRatio: 0.8,
      shadowsEnabled: false,
      grassBladesEnabled: false,
      trailsEnabled: false,
    };
  }
  if (current.maxPixelRatio > 0.7 || current.crowdDensity > 0.22 || current.shadowsEnabled) {
    return {
      ...current,
      tier: 'low',
      maxPixelRatio: 0.68,
      shadowsEnabled: false,
      grassBladesEnabled: false,
      trailsEnabled: false,
      crowdDensity: 0.22,
      crowdUpdateHz: 6,
    };
  }
  return null;
}

export function resolveEffectivePerformanceProfile(
  base: DevicePerformanceProfile,
  opts: {
    resolutionScale: 'auto' | '720p' | '1080p' | '1440p' | '4k';
    shadowsQuality: 'auto' | 'off' | 'medium' | 'high';
    crowdQuality: 'auto' | 'off' | 'low' | 'medium' | 'high';
    grassBladesQuality: 'auto' | 'on' | 'off';
  },
): DevicePerformanceProfile {
  let maxPixelRatio = base.maxPixelRatio;
  let forcePixelRatio = false;
  if (opts.resolutionScale === '720p') {
    maxPixelRatio = 0.72;
    forcePixelRatio = true;
  } else if (opts.resolutionScale === '1080p') {
    maxPixelRatio = 1.0;
    forcePixelRatio = true;
  } else if (opts.resolutionScale === '1440p') {
    maxPixelRatio = 1.4;
    forcePixelRatio = true;
  } else if (opts.resolutionScale === '4k') {
    maxPixelRatio = 2.0;
    forcePixelRatio = true;
  }

  let shadowsEnabled = base.shadowsEnabled;
  let shadowMapSize = base.shadowMapSize;
  if (opts.shadowsQuality === 'off') {
    shadowsEnabled = false;
  } else if (opts.shadowsQuality === 'medium') {
    shadowsEnabled = true;
    shadowMapSize = 512;
  } else if (opts.shadowsQuality === 'high') {
    shadowsEnabled = true;
    shadowMapSize = 1024;
  }

  let crowdDensity = base.crowdDensity;
  let crowdUpdateHz = base.crowdUpdateHz;
  if (opts.crowdQuality === 'off') {
    crowdDensity = 0;
  } else if (opts.crowdQuality === 'low') {
    crowdDensity = 0.32;
    crowdUpdateHz = 8;
  } else if (opts.crowdQuality === 'medium') {
    crowdDensity = 0.62;
    crowdUpdateHz = 14;
  } else if (opts.crowdQuality === 'high') {
    crowdDensity = 1.0;
    crowdUpdateHz = 24;
  }

  let grassBladesEnabled = base.grassBladesEnabled;
  if (opts.grassBladesQuality === 'on') {
    grassBladesEnabled = true;
  } else if (opts.grassBladesQuality === 'off') {
    grassBladesEnabled = false;
  }

  return {
    ...base,
    maxPixelRatio,
    forcePixelRatio,
    shadowsEnabled,
    shadowMapSize,
    crowdDensity,
    crowdUpdateHz,
    grassBladesEnabled,
  };
}

