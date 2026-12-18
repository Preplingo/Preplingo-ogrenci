import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Compass,
  Share,
  PlusSquare,
  CheckCircle2,
  Smartphone,
} from 'lucide-react';
import { registerBackOverlayHandler, notifyOverlayOpened } from '../utils/backButtonGuard';

const STORAGE_KEY_IOS_PROMPT_DISMISSED = 'preplingo_ios_install_prompt_dismissed_v1';
const SESSION_KEY_IOS_PROMPT_CLOSED = 'preplingo_ios_install_prompt_closed_session_v1';

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

interface WindowWithCapacitor extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
  };
}

interface IOSInstallPromptSheetProps {
  showSplash: boolean;
  isBlockedByOtherModal?: boolean;
  darkMode?: boolean;
}

function getIOSEnvironment(): {
  eligible: boolean;
  isInAppBrowser: boolean;
} {
  if (typeof window === 'undefined') {
    return { eligible: false, isInAppBrowser: false };
  }

  const ua = window.navigator.userAgent || '';

  // Never show on Android devices
  if (/Android/i.test(ua)) {
    return { eligible: false, isInAppBrowser: false };
  }

  // Only show on iPhone / iPad (including iPadOS reporting MacIntel with touch)
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);

  if (!isIOS) {
    return { eligible: false, isInAppBrowser: false };
  }

  // Never show if already added to Home Screen (standalone PWA) or running inside Capacitor
  const isCapacitorNative = Boolean(
    (window as WindowWithCapacitor).Capacitor?.isNativePlatform?.()
  );
  const standaloneMedia =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = (window.navigator as NavigatorWithStandalone).standalone === true;

  if (isCapacitorNative || standaloneMedia || iosStandalone) {
    return { eligible: false, isInAppBrowser: false };
  }

  // Respect "Bir daha gösterme" permanent dismissal & current-session close
  try {
    if (localStorage.getItem(STORAGE_KEY_IOS_PROMPT_DISMISSED) === 'true') {
      return { eligible: false, isInAppBrowser: false };
    }
    if (sessionStorage.getItem(SESSION_KEY_IOS_PROMPT_CLOSED) === 'true') {
      return { eligible: false, isInAppBrowser: false };
    }
  } catch {
    // ignore storage access errors
  }

  const isInAppBrowser = /WhatsApp|Instagram/i.test(ua);
  return { eligible: true, isInAppBrowser };
}

export const IOSInstallPromptSheet: React.FC<IOSInstallPromptSheetProps> = ({
  showSplash,
  isBlockedByOtherModal = false,
  darkMode,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);
  const hasTriggeredRef = useRef(false);
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  const isDark =
    darkMode ??
    (typeof document !== 'undefined' && document.documentElement.classList.contains('dark'));

  // Show 1 second after Splash Screen completes (and after any startup modal clears)
  useEffect(() => {
    if (showSplash || isBlockedByOtherModal || hasTriggeredRef.current) return;

    const env = getIOSEnvironment();
    if (!env.eligible) {
      hasTriggeredRef.current = true;
      return;
    }

    const timer = setTimeout(() => {
      const latestEnv = getIOSEnvironment();
      if (!latestEnv.eligible) return;
      hasTriggeredRef.current = true;
      setIsInAppBrowser(latestEnv.isInAppBrowser);
      setIsOpen(true);
    }, 1000);

    return () => clearTimeout(timer);
  }, [showSplash, isBlockedByOtherModal]);

  // Register with the single centralized Back Button Safety Valve
  useEffect(() => {
    return registerBackOverlayHandler('ios-auto-install-sheet', 85, () => {
      if (isOpenRef.current) {
        handleCloseForSession();
        return true;
      }
      return false;
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    notifyOverlayOpened();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCloseForSession();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleCloseForSession = () => {
    setIsOpen(false);
    try {
      sessionStorage.setItem(SESSION_KEY_IOS_PROMPT_CLOSED, 'true');
    } catch {
      // ignore
    }
  };

  const handleDismissForever = () => {
    setIsOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY_IOS_PROMPT_DISMISSED, 'true');
      sessionStorage.setItem(SESSION_KEY_IOS_PROMPT_CLOSED, 'true');
    } catch {
      // ignore
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-smart-install-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-[#020617]/65 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={handleCloseForSession}
    >
      <div
        className={`relative w-full max-w-md max-h-[88vh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl border space-y-4 animate-in slide-in-from-bottom-6 duration-300 ${
          isDark
            ? 'bg-[#1e293b] border-[#334155] text-[#f8fafc]'
            : 'bg-[#ffffff] border-[#e2e8f0] text-[#0f172a]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Bottom-sheet top handle indicator */}
        <div className="flex justify-center -mt-1 mb-1">
          <div
            className={`w-10 h-1 rounded-full ${
              isDark ? 'bg-[#475569]' : 'bg-[#cbd5e1]'
            }`}
          />
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={handleCloseForSession}
          className={`absolute top-3.5 right-3.5 min-h-[44px] min-w-[44px] p-2 flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
            isDark
              ? 'text-[#cbd5e1] hover:text-[#ffffff] hover:bg-[#0f172a]'
              : 'text-[#475569] hover:text-[#0f172a] hover:bg-[#f1f5f9]'
          }`}
          aria-label="Kapat"
          title="Kapat"
        >
          <X width={20} height={20} stroke="currentColor" fill="none" className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 pr-10">
          <div
            className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
              isInAppBrowser
                ? isDark
                  ? 'bg-[#451a03] border-[#f59e0b] text-[#fbbf24]'
                  : 'bg-[#fffbeb] border-[#f59e0b] text-[#d97706]'
                : isDark
                ? 'bg-[#064e3b] border-[#059669] text-[#34d399]'
                : 'bg-[#ecfdf5] border-[#a7f3d0] text-[#16a34a]'
            }`}
          >
            {isInAppBrowser ? (
              <Compass
                width={22}
                height={22}
                stroke="currentColor"
                fill="none"
                className="w-5 h-5"
              />
            ) : (
              <Smartphone
                width={22}
                height={22}
                stroke="currentColor"
                fill="none"
                className="w-5 h-5"
              />
            )}
          </div>
          <div className="min-w-0">
            <h3
              id="ios-smart-install-title"
              className={`font-bold font-['Outfit'] text-base sm:text-lg leading-snug ${
                isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
              }`}
            >
              {isInAppBrowser
                ? "Safari'de Aç ve Uygulama Kur"
                : "PrepLingo'yu Ana Ekrana Ekle"}
            </h3>
            <p
              className={`text-xs mt-0.5 ${
                isDark ? 'text-[#cbd5e1]' : 'text-[#475569]'
              }`}
            >
              {isInAppBrowser
                ? 'Uygulama içi tarayıcı algılandı'
                : 'Tam ekran ve çevrimdışı kullanım rehberi'}
            </p>
          </div>
        </div>

        {/* Conditional Body: WhatsApp/Instagram In-App Warning vs Safari Direct 3-Step Guide */}
        {isInAppBrowser ? (
          <div className="space-y-3">
            <div
              className={`flex items-start gap-3 p-4 rounded-2xl border-2 text-xs sm:text-sm leading-relaxed font-semibold ${
                isDark
                  ? 'bg-[#451a03] border-[#f59e0b] text-[#fef3c7]'
                  : 'bg-[#fffbeb] border-[#f59e0b] text-[#78350f]'
              }`}
            >
              <Compass
                width={20}
                height={20}
                stroke="currentColor"
                fill="none"
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  isDark ? 'text-[#fbbf24]' : 'text-[#d97706]'
                }`}
              />
              <p>
                Şu an WhatsApp tarayıcısındasınız. PrepLingo&apos;yu telefonunuza uygulama olarak eklemek için ekranın sağ alt (veya üst) köşesindeki Safari simgesine dokunup sayfayı Safari&apos;de açın.
              </p>
            </div>

            <div
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl border text-[11px] font-semibold ${
                isDark
                  ? 'bg-[#0f172a] border-[#334155] text-[#cbd5e1]'
                  : 'bg-[#f8fafc] border-[#e2e8f0] text-[#475569]'
              }`}
            >
              <Compass
                width={15}
                height={15}
                stroke="currentColor"
                fill="none"
                className={isDark ? 'text-[#34d399]' : 'text-[#16a34a]'}
              />
              <span>Safari Simgesi</span>
              <span aria-hidden="true">→</span>
              <span>Safari&apos;de Aç</span>
              <span aria-hidden="true">→</span>
              <span>Ana Ekrana Ekle</span>
            </div>
          </div>
        ) : (
          <ol className="space-y-2.5">
            <li
              className={`flex items-start gap-3 p-3.5 rounded-2xl border ${
                isDark
                  ? 'bg-[#0f172a] border-[#334155] text-[#e2e8f0]'
                  : 'bg-[#f8fafc] border-[#e2e8f0] text-[#334155]'
              }`}
            >
              <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
                <span
                  className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center border ${
                    isDark
                      ? 'bg-[#064e3b] text-[#6ee7b7] border-[#059669]'
                      : 'bg-[#ecfdf5] text-[#047857] border-[#a7f3d0]'
                  }`}
                >
                  1
                </span>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  className={`w-4 h-4 ${isDark ? 'text-[#34d399]' : 'text-[#16a34a]'}`}
                  aria-hidden="true"
                >
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="18" x2="13" y2="18" />
                </svg>
                <Share
                  width={15}
                  height={15}
                  stroke="currentColor"
                  fill="none"
                  className={`w-3.5 h-3.5 ${isDark ? 'text-[#34d399]' : 'text-[#16a34a]'}`}
                />
              </div>
              <span className="text-xs leading-relaxed">
                Safari alt menüsündeki{' '}
                <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                  &ldquo;Sayfa Menüsü&rdquo;
                </strong>{' '}
                (üç çizgi) veya{' '}
                <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                  &ldquo;Paylaş&rdquo;
                </strong>{' '}
                (kare içinden yukarı ok) simgesine dokunun.
              </span>
            </li>

            <li
              className={`flex items-start gap-3 p-3.5 rounded-2xl border ${
                isDark
                  ? 'bg-[#0f172a] border-[#334155] text-[#e2e8f0]'
                  : 'bg-[#f8fafc] border-[#e2e8f0] text-[#334155]'
              }`}
            >
              <div className="flex items-center gap-2 shrink-0 mt-0.5">
                <span
                  className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center border ${
                    isDark
                      ? 'bg-[#064e3b] text-[#6ee7b7] border-[#059669]'
                      : 'bg-[#ecfdf5] text-[#047857] border-[#a7f3d0]'
                  }`}
                >
                  2
                </span>
                <PlusSquare
                  width={17}
                  height={17}
                  stroke="currentColor"
                  fill="none"
                  className={`w-4 h-4 ${isDark ? 'text-[#34d399]' : 'text-[#16a34a]'}`}
                />
              </div>
              <span className="text-xs leading-relaxed">
                Menüyü yukarı kaydırıp{' '}
                <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                  &ldquo;Ana Ekrana Ekle&rdquo;
                </strong>{' '}
                seçeneğine basın.
              </span>
            </li>

            <li
              className={`flex items-start gap-3 p-3.5 rounded-2xl border ${
                isDark
                  ? 'bg-[#0f172a] border-[#334155] text-[#e2e8f0]'
                  : 'bg-[#f8fafc] border-[#e2e8f0] text-[#334155]'
              }`}
            >
              <div className="flex items-center gap-2 shrink-0 mt-0.5">
                <span
                  className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center border ${
                    isDark
                      ? 'bg-[#064e3b] text-[#6ee7b7] border-[#059669]'
                      : 'bg-[#ecfdf5] text-[#047857] border-[#a7f3d0]'
                  }`}
                >
                  3
                </span>
                <CheckCircle2
                  width={17}
                  height={17}
                  stroke="currentColor"
                  fill="none"
                  className={`w-4 h-4 ${isDark ? 'text-[#34d399]' : 'text-[#16a34a]'}`}
                />
              </div>
              <span className="text-xs leading-relaxed">
                Sağ üstteki{' '}
                <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                  &ldquo;Ekle&rdquo;
                </strong>{' '}
                butonuna dokunun; PrepLingo artık ana ekranınızda çevrimdışı çalışacaktır.
              </span>
            </li>
          </ol>
        )}

        {/* Action Buttons */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={handleCloseForSession}
            style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
            className="legacy-btn-green w-full min-h-[44px] py-3 rounded-xl bg-[#16a34a] hover:bg-[#15803d] active:scale-[0.99] text-[#ffffff] font-semibold text-sm transition-all cursor-pointer shadow-sm"
          >
            Anladım
          </button>

          <button
            type="button"
            onClick={handleDismissForever}
            className={`w-full min-h-[40px] py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              isDark
                ? 'text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#0f172a]'
                : 'text-[#64748b] hover:text-[#0f172a] hover:bg-[#f1f5f9]'
            }`}
          >
            Bir daha gösterme
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
