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
  const [needsSoundTap, setNeedsSoundTap] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  const finish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setFadingOut(true);
    window.setTimeout(() => {
      onCompleteRef.current();
    }, 220);
  };

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    vid.currentTime = 0;
    vid.muted = initiallyMuted;
    vid.play().catch(() => {
      // Browser autoplay policy blocked unmuted playback before user gesture:
      // fall back to muted autoplay and let the user unmute with one tap.
      if (!videoRef.current) return;
      videoRef.current.muted = true;
      setIsMuted(true);
      setNeedsSoundTap(true);
      videoRef.current.play().catch(() => {
        // If autoplay is completely blocked, advance cleanly after a short moment.
        window.setTimeout(finish, 2600);
      });
    });

    const safetyTimer = window.setTimeout(finish, 4200);
    return () => window.clearTimeout(safetyTimer);
  }, [initiallyMuted]);

  const handleToggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    const nextMuted = !isMuted;
    vid.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted) {
      setNeedsSoundTap(false);
      if (vid.paused) {
        vid.play().catch(() => {});
      }
    }
  };

  return (
    <div
      onClick={() => {
        if (needsSoundTap && videoRef.current) {
          videoRef.current.muted = false;
          setIsMuted(false);
          setNeedsSoundTap(false);
          if (videoRef.current.paused) {
            videoRef.current.play().catch(() => {});
          }
        }
      }}
      className={`fixed inset-0 z-[60] flex items-center justify-center bg-[#B5BDC8] select-none transition-opacity duration-250 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <video
        ref={videoRef}
        src="/videos/sl-sports-intro.mp4"
        autoPlay
        playsInline
        preload="auto"
        onEnded={finish}
        onError={finish}
        className="w-full h-full object-cover"
      />

      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggleSound}
          aria-label={isMuted ? 'Unmute Intro' : 'Mute Intro'}
          className="px-3 py-1.5 rounded-lg bg-black/65 hover:bg-black/80 border border-white/25 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg"
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          {needsSoundTap && <span>Tap for Sound</span>}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            finish();
          }}
          className="px-3.5 py-1.5 rounded-lg bg-black/65 hover:bg-black/80 border border-white/25 text-white text-xs font-bold uppercase tracking-wider cursor-pointer shadow-lg"
        >
          Skip →
        </button>
      </div>
    </div>
  );
};
