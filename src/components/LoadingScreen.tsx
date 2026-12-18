import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Zap } from 'lucide-react';
import {
  detectDevicePerformanceProfile,
  DevicePerformanceProfile,
  getDefaultPerformanceProfile,
} from '../game/devicePerformance';

interface LoadingScreenProps {
  onComplete: (profile: DevicePerformanceProfile) => void;
}

const LOADING_STEPS = [
  { at: 0, text: 'CONNECTING TO SL 27 SERVERS...' },
  { at: 28, text: 'CALIBRATING GRAPHICS FOR THIS DEVICE...' },
  { at: 64, text: 'SYNCING LA LIGA EVENT & STADIUM PHYSICS...' },
  { at: 94, text: 'ENTERING STADIUM HUB...' },
];

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState(LOADING_STEPS[0].text);
  const [fadingOut, setFadingOut] = useState(false);

  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const startMs = performance.now();
    const TOTAL_MS = 350;
    let completed = false;
    let cancelled = false;
    let fadeTimer: number | null = null;
    let detectedProfile: DevicePerformanceProfile = getDefaultPerformanceProfile();

    detectDevicePerformanceProfile()
      .then((profile) => {
        if (!cancelled) detectedProfile = profile;
      })
      .catch(() => {
        // retain sensible default profile
      });

    const tick = () => {
      if (completed) return;
      const elapsed = performance.now() - startMs;
      const pct = Math.min(100, Math.round((elapsed / TOTAL_MS) * 100));
      setProgress(pct);

      const stepObj = [...LOADING_STEPS].reverse().find((s) => pct >= s.at);
      if (stepObj) setStatusText(stepObj.text);

      if (pct >= 100) {
        completed = true;
        window.clearInterval(interval);
        setFadingOut(true);
        fadeTimer = window.setTimeout(() => {
          onCompleteRef.current(detectedProfile);
        }, 120);
      }
    };

    const interval = window.setInterval(tick, 40);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      if (fadeTimer !== null) window.clearTimeout(fadeTimer);
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#040B11] select-none pointer-events-none transition-opacity duration-300 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <img
        src="/assets/aistudio/20261124_092644_6a1418df.jpg"
        alt="SL 27 Stadium Splash"
        className="absolute inset-0 w-full h-full object-cover object-center brightness-[0.82] contrast-[1.08]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(29,245,156,0.16),transparent_60%),linear-gradient(180deg,rgba(4,10,16,0.72)_0%,rgba(4,10,16,0.28)_48%,rgba(4,10,16,0.94)_100%)]"
      />

      {/* Top Header Branding */}
      <header className="relative z-10 flex items-center justify-between p-4 sm:p-6 lg:p-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-[#1DF59C] to-[#059669] [clip-path:polygon(50%_0%,96%_18%,88%_82%,50%_100%,12%_82%,4%_18%)] flex items-center justify-center shadow-[0_0_24px_rgba(29,245,156,0.45)]">
            <span className="font-display text-lg font-black italic text-[#03120B]">FC</span>
          </div>
          <div>
            <div className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wider text-white leading-none">
              SL <span className="text-[#1DF59C]">27</span>
            </div>
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.26em] text-teal-300/90 mt-0.5">
              SOCCER LEGENDS · SEASON 26
            </div>
          </div>
        </div>

        <div className="px-3 py-1.5 rounded bg-[#071520]/85 border border-[#1DF59C]/35 text-[11px] font-mono-tabular uppercase tracking-wider text-[#1DF59C] flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '3s' }} />
          <span>INITIALIZING ARENA</span>
        </div>
      </header>

      {/* Bottom FC Mobile Loading Progress */}
      <footer className="relative z-10 p-5 sm:p-7 max-w-3xl w-full mx-auto">
        <div className="flex items-end justify-between gap-4 mb-2">
          <span className="font-display text-base sm:text-lg font-extrabold uppercase tracking-widest text-slate-100 drop-shadow">
            {statusText}
          </span>
          <span className="font-mono-tabular text-2xl sm:text-3xl font-black text-[#1DF59C] tabular-nums">
            {progress}%
          </span>
        </div>

        <div className="relative w-full h-2.5 rounded-full bg-white/15 overflow-hidden border border-white/15">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#0EA5E9] via-[#1DF59C] to-[#C8FF29] transition-all duration-75 shadow-[0_0_16px_rgba(29,245,156,0.85)]"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[10px] font-mono-tabular uppercase tracking-wider text-slate-300/80">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <Zap className="w-3 h-3 text-[#1DF59C] shrink-0" />
            <span>TOUCH · CONTROLLER · KEYBOARD · 60 FPS</span>
          </div>
          <span className="whitespace-nowrap">DIVISION RIVALS · KICK OFF · CAREER</span>
        </div>
      </footer>
    </div>
  );
};
