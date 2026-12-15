import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

interface IntroSplashScreenProps {
  initiallyMuted?: boolean;
  onComplete: () => void;
}

export const IntroSplashScreen: React.FC<IntroSplashScreenProps> = ({
  initiallyMuted = false,
  onComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [isMuted, setIsMuted] = useState(initiallyMuted);
  const [fadingOut, setFadingOut] = useState(false);

  const finish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setFadingOut(true);
    window.setTimeout(() => {
      onCompleteRef.current();
    }, 240);
  };

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    let cancelled = false;
    let cleanupListeners: (() => void) | null = null;

    const unlockUnmuted = () => {
      const el = videoRef.current;
      if (!el) return;
      el.muted = false;
      el.defaultMuted = false;
      el.volume = 1.0;
      setIsMuted(false);
      if (el.paused) {
        el.play().catch(() => {});
      }
      if (cleanupListeners) {
        cleanupListeners();
        cleanupListeners = null;
      }
    };

    const attemptPlay = () => {
      const el = videoRef.current;
      if (!el || cancelled) return;

      el.muted = initiallyMuted;
      el.defaultMuted = initiallyMuted;
      el.volume = 1.0;

      const playPromise = el.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            if (!cancelled) {
              setIsMuted(el.muted);
            }
          })
          .catch((err: unknown) => {
            if (cancelled) return;
            const name = err instanceof DOMException ? err.name : '';
            if (name === 'AbortError') {
              return;
            }
            // Browser autoplay policy blocked unmuted audio before user interaction.
            // Start video automatically right away (muted) without blocking the screen,
            // and unlock sound on the first valid activation event (click/touchend/mouseup/keydown).
            const cur = videoRef.current;
            if (!cur) return;
            cur.muted = true;
            setIsMuted(true);
            cur.play().catch(() => {
              window.setTimeout(finish, 4800);
            });

            const onGesture = () => unlockUnmuted();
            cleanupListeners = () => {
              window.removeEventListener('click', onGesture, true);
              window.removeEventListener('touchend', onGesture, true);
              window.removeEventListener('mouseup', onGesture, true);
              window.removeEventListener('keydown', onGesture, true);
            };
            window.addEventListener('click', onGesture, { once: true, capture: true });
            window.addEventListener('touchend', onGesture, { once: true, capture: true });
            window.addEventListener('mouseup', onGesture, { once: true, capture: true });
            window.addEventListener('keydown', onGesture, { once: true, capture: true });
          });
      }
    };

    attemptPlay();

    const safetyTimer = window.setTimeout(finish, 5800);
    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
      if (cleanupListeners) {
        cleanupListeners();
      }
    };
  }, [initiallyMuted]);

  const handleToggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    const nextMuted = !isMuted;
    vid.muted = nextMuted;
    vid.defaultMuted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted) {
      vid.volume = 1.0;
      if (vid.paused) {
        vid.play().catch(() => {});
      }
    }
  };

  return (
    <div
      onClick={() => {
        if (isMuted && videoRef.current) {
          videoRef.current.muted = false;
          videoRef.current.defaultMuted = false;
          videoRef.current.volume = 1.0;
          setIsMuted(false);
        }
      }}
      className={`fixed inset-0 z-[60] flex items-center justify-center bg-[#041454] select-none transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <video
        ref={videoRef}
        src="/videos/sl-sports-intro.mp4"
        playsInline
        preload="auto"
        onEnded={finish}
        onError={finish}
        className="w-full h-full object-cover"
      />

      {/* Non-blocking corner prompt if browser autoplay policy muted initial playback */}
      {isMuted && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="px-4 py-2 rounded-full bg-black/70 border border-sky-300/50 text-sky-100 text-xs font-bold uppercase tracking-wider shadow-lg backdrop-blur-sm animate-pulse">
            🔊 Tap anywhere to unmute
          </div>
        </div>
      )}

      {/* Top action bar: Sound toggle & Skip */}
      <div className="absolute top-4 right-4 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggleSound}
          aria-label={isMuted ? 'Unmute Intro' : 'Mute Intro'}
          className="px-3.5 py-1.5 rounded-lg bg-black/65 hover:bg-black/85 border border-sky-300/40 hover:border-sky-300 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg backdrop-blur-sm transition-colors"
        >
          {isMuted ? (
            <>
              <VolumeX className="w-4 h-4 text-red-400" />
              <span className="text-red-300">Muted</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-sky-300" />
              <span className="text-sky-200">Sound On</span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            finish();
          }}
          className="px-4 py-1.5 rounded-lg bg-black/65 hover:bg-black/85 border border-white/25 hover:border-white/50 text-white text-xs font-bold uppercase tracking-wider cursor-pointer shadow-lg backdrop-blur-sm transition-colors"
        >
          Skip →
        </button>
      </div>
    </div>
  );
};
