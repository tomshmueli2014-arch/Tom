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
    maxPixelRatio: 2.0,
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
    maxPixelRatio: 1.75,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    crowdDensity: 0.72,
    crowdUpdateHz: 18,
    grassBladesEnabled: true,
    trailsEnabled: true,
    antialias: true,
  },
  low: {
    tier: 'low',
    maxPixelRatio: 1.35,
    shadowsEnabled: false,
    shadowMapSize: 512,
    crowdDensity: 0.38,
    crowdUpdateHz: 10,
    grassBladesEnabled: false,
    trailsEnabled: true,
    antialias: true,
  },
};

let cachedGpuProbe: { gpuString: string; isSoftwareGl: boolean } | null = null;

function probeGpuRenderer(): { gpuString: string; isSoftwareGl: boolean } {
  if (cachedGpuProbe) return cachedGpuProbe;
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ||
      canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) {
      cachedGpuProbe = { gpuString: 'none', isSoftwareGl: true };
      return cachedGpuProbe;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpuString = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuString);
    cachedGpuProbe = { gpuString, isSoftwareGl };
    return cachedGpuProbe;
  } catch {
    cachedGpuProbe = { gpuString: 'unknown', isSoftwareGl: false };
    return cachedGpuProbe;
  }
}

function detectIsMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
  const isIpadDesktopMode =
    (/Macintosh/i.test(ua) || navigator.platform === 'MacIntel') && (navigator.maxTouchPoints ?? 0) > 1;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const maxTouch = navigator.maxTouchPoints ?? 0;
  return (
    uaMobile ||
    isIpadDesktopMode ||
    (coarse && maxTouch > 0 && Math.min(window.innerWidth, window.innerHeight) <= 1366)
  );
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
  const tier: DevicePerfTier = isSoftwareGl ? 'low' : 'high';
  const preset = PROFILE_PRESETS[tier];
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  return {
    ...preset,
    maxPixelRatio: Math.min(dpr, preset.maxPixelRatio),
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
    /RTX|GTX 1[06]|GTX 2|GTX 3|GTX 4|Radeon RX|Apple M[1-9]|Apple GPU|Adreno \(TM\) [678]\d{2}|Immortalis|G715/i.test(
      gpuString,
    );

  let tier: DevicePerfTier = 'high';

  if (isSoftwareGl || isWeakGpu || cores <= 2 || memGb <= 2) {
    tier = 'low';
  } else if (!isStrongGpu && (sampledFps < 30 || cores <= 4)) {
    tier = 'medium';
  } else {
    tier = 'high';
  }

  const preset = PROFILE_PRESETS[tier];
  const cappedDpr =
    tier === 'high'
      ? Math.min(preset.maxPixelRatio, Math.max(1.5, dpr))
      : tier === 'medium'
      ? Math.min(preset.maxPixelRatio, Math.max(1.35, dpr))
      : Math.min(preset.maxPixelRatio, Math.max(1.2, dpr));

  return {
    ...preset,
    maxPixelRatio: cappedDpr,
    shadowsEnabled: tier !== 'low',
    grassBladesEnabled: tier !== 'low',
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
      shadowsEnabled: true,
      grassBladesEnabled: true,
      maxPixelRatio: Math.max(1.5, Math.min(window.devicePixelRatio || 1, 1.75)),
    };
  }
  if (current.tier === 'medium') {
    return {
      ...current,
      ...PROFILE_PRESETS.low,
      maxPixelRatio: Math.max(1.35, Math.min(window.devicePixelRatio || 1, 1.5)),
      shadowsEnabled: false,
      grassBladesEnabled: false,
      trailsEnabled: true,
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
    maxPixelRatio = 1.0;
    forcePixelRatio = true;
  } else if (opts.resolutionScale === '1080p') {
    maxPixelRatio = 1.5;
    forcePixelRatio = true;
  } else if (opts.resolutionScale === '1440p') {
    maxPixelRatio = 2.0;
    forcePixelRatio = true;
  } else if (opts.resolutionScale === '4k') {
    maxPixelRatio = 2.5;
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

