import React, { useEffect, useState, useRef } from 'react';
import { AppLogo } from './AppLogo';

interface SplashScreenProps {
  onComplete: () => void;
  isDataReady?: boolean;
  durationMs?: number;
  completeHoldMs?: number;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onComplete,
  isDataReady = true,
  durationMs = 1200,
  completeHoldMs = 150,
}) => {
  const [isExiting, setIsExiting] = useState(false);
  const [progress, setProgress] = useState(0);
  const hasFinishedRef = useRef(false);
  const isDataReadyRef = useRef(isDataReady);
  const onCompleteRef = useRef(onComplete);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  isDataReadyRef.current = isDataReady;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    hasFinishedRef.current = false;
    setProgress(0);
    setIsExiting(false);

    let animId = 0;
    let lastTimestamp: number | null = null;
    let accumulatedMs = 0;
    let currentPct = 0;

    // Gentle forward-momentum easing so 0% -> 100% climbs steadily across the full 1200ms
    const easeProgress = (t: number): number => {
      const clamped = Math.max(0, Math.min(1, t));
      return 0.7 * clamped + 0.3 * (1 - (1 - clamped) * (1 - clamped));
    };

    const finishWithHold = () => {
      if (hasFinishedRef.current) return;
      hasFinishedRef.current = true;
      setProgress(100);

      // Keep 100% cleanly visible for 150ms before revealing the main Dictionary view
      holdTimerRef.current = setTimeout(() => {
        setIsExiting(true);
        exitTimerRef.current = setTimeout(() => {
          onCompleteRef.current();
        }, 180);
      }, completeHoldMs);
    };

    const frame = (timestamp: number) => {
      if (hasFinishedRef.current) return;

      if (lastTimestamp === null) {
        lastTimestamp = timestamp;
        animId = requestAnimationFrame(frame);
        return;
      }

      // Cap single-frame delta so transient main-thread spikes never jump from 0%/2% to 100%
      const rawDt = timestamp - lastTimestamp;
      lastTimestamp = timestamp;
      const dt = Math.min(Math.max(rawDt, 0), 40);

      accumulatedMs += dt;

      if (isDataReadyRef.current) {
        if (accumulatedMs < durationMs) {
          const normalized = accumulatedMs / durationMs;
          const easedPct = easeProgress(normalized) * 100;
          currentPct = Math.max(currentPct, easedPct);
          setProgress(currentPct);
        } else if (currentPct < 99.5) {
          // If data arrived slightly after durationMs while waiting at 96-99%, glide smoothly to 100%
          currentPct = Math.min(100, currentPct + dt * 0.06);
          setProgress(currentPct);
          if (currentPct >= 100) {
            finishWithHold();
            return;
          }
        } else {
          finishWithHold();
          return;
        }
      } else {
        // Data still loading: smoothly advance up to 96% over durationMs, then creep toward 99%
        const targetByTime = easeProgress(Math.min(1, accumulatedMs / durationMs)) * 96;
        if (currentPct < 96) {
          currentPct = Math.max(currentPct, targetByTime);
        } else if (currentPct < 99) {
          currentPct = Math.min(99, currentPct + dt * 0.0025);
        }
        setProgress(currentPct);
      }

      animId = requestAnimationFrame(frame);
    };

    animId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(animId);
      if (holdTimerRef.current) {
        clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, [durationMs, completeHoldMs]);

  return (
    <div
      role="dialog"
      aria-label="PrepLingo Açılış Ekranı"
      style={{ backgroundColor: '#ECFDF5', color: '#0F172A' }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#ECFDF5] text-[#0F172A] select-none transition-all duration-200 ease-out ${
        isExiting ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle Soft-Mint Ambient Glows (Solid HEX + CSS Blur, Zero oklch) */}
      <div
        className="absolute top-1/4 -left-24 w-80 h-80 rounded-full blur-3xl pointer-events-none opacity-60 animate-pulse"
        style={{ backgroundColor: '#D1FAE5' }}
      />
      <div
        className="absolute bottom-1/4 -right-24 w-80 h-80 rounded-full blur-3xl pointer-events-none opacity-60 animate-pulse"
        style={{ backgroundColor: '#A7F3D0' }}
      />

      {/* Main Branding Container */}
      <div className="preplingo-splash-fade relative z-10 flex flex-col items-center text-center px-6 max-w-md mx-auto">
        {/* Prominent Vector SVG Logo with Gentle Float & Pulse */}
        <div className="mb-6 relative">
          <div className="preplingo-splash-float">
            <AppLogo size={108} animate={false} />
          </div>
          <div
            className="absolute -inset-3 rounded-full blur-lg pointer-events-none -z-10 opacity-75 animate-pulse"
            style={{ backgroundColor: '#A7F3D0' }}
          />
        </div>

        {/* Title: "PrepLingo" */}
        <h1 className="font-['Outfit'] font-extrabold text-4xl sm:text-5xl tracking-tight text-[#0F172A]">
          PrepLingo
        </h1>

        {/* Clean, Readable Subtitle Card Directly Under Title */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderColor: '#A7F3D0',
            boxShadow: '0 8px 24px -6px rgba(16, 185, 129, 0.14)',
          }}
          className="mt-4 px-5 py-3 rounded-2xl bg-[#ffffff] border border-[#a7f3d0] flex items-start gap-2.5 text-center"
        >
          <p className="text-xs sm:text-sm font-semibold text-[#475569] leading-relaxed">
            Üniversite Hazırlık, YDS/IELTS/TOEFL ve Tüm İngilizce Öğrenenler İçin Sözlük &amp; Çalışma Platformu
          </p>
        </div>

        {/* Smooth 0% to 100% Frame-Locked Loading Progress Bar (~1200ms) */}
        <div className="mt-8 w-56 space-y-2">
          <div
            style={{ backgroundColor: '#D1FAE5', borderColor: '#A7F3D0' }}
            className="w-full bg-[#d1fae5] h-2 rounded-full overflow-hidden p-0.5 border border-[#a7f3d0]"
          >
            <div
              style={{ width: `${progress.toFixed(2)}%`, backgroundColor: '#16A34A' }}
              className="bg-[#16a34a] h-full rounded-full"
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#475569] font-mono px-0.5">
            <span>Hazırlanıyor...</span>
            <span className="text-[#16a34a] font-bold tabular-nums">%{Math.round(progress)}</span>
          </div>
        </div>
      </div>
      {/* Bottom Developer Credit */}
      <div className="absolute bottom-6 left-0 right-0 px-6 text-center z-10">
        <p
          style={{ color: '#334155' }}
          className="text-xs sm:text-sm font-bold italic text-[#334155] tracking-tight leading-snug"
        >
          Developed by Tuncer CAN - Instructor of English / Düzce University
        </p>
      </div>
    </div>
  );
};
