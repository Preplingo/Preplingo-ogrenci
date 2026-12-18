import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Share,
  CheckCircle2,
  X,
  Smartphone,
  Compass,
  Info,
  Copy,
  Check,
  MoreVertical,
  Monitor,
  Globe,
} from 'lucide-react';
import { registerBackOverlayHandler, notifyOverlayOpened } from '../utils/backButtonGuard';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface NavigatorWithExtras extends Navigator {
  standalone?: boolean;
  userAgentData?: {
    brands?: Array<{ brand?: string; version?: string }>;
  };
}

interface WindowWithCapacitor extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
  };
}

interface PWAInstallButtonProps {
  darkMode?: boolean;
}

type InstallModalMode =
  | null
  | 'standalone'
  | 'ios'
  | 'android-other'
  | 'android-chrome'
  | 'desktop';

function detectInstalledOrNative(): boolean {
  if (typeof window === 'undefined') return false;
  const isCapacitorNative = Boolean(
    (window as WindowWithCapacitor).Capacitor?.isNativePlatform?.()
  );
  const standaloneMedia =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = (window.navigator as NavigatorWithExtras).standalone === true;
  return isCapacitorNative || standaloneMedia || iosStandalone;
}

function detectInstallEnvironment() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isIOS: false,
      isAndroid: false,
      isInAppBrowser: false,
      isOtherAndroidBrowser: false,
    };
  }

  const ua = navigator.userAgent || '';
  const nav = navigator as NavigatorWithExtras;

  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isInAppBrowser = /WhatsApp|Instagram|FBAN|FBAV|Line|TikTok|; wv\)/i.test(ua);

  const brands = nav.userAgentData?.brands;
  const missingGoogleChromeBrand =
    Array.isArray(brands) &&
    brands.length > 0 &&
    !brands.some((item) => item?.brand === 'Google Chrome');

  const isOtherAndroidBrowser =
    isAndroid &&
    (/Hola|OPR|Opera|Firefox|FxiOS|EdgA|SamsungBrowser|HuaweiBrowser|MiuiBrowser|YaBrowser|UCBrowser|DuckDuckGo/i.test(
      ua
    ) ||
      isInAppBrowser ||
      !/Chrome\//i.test(ua) ||
      missingGoogleChromeBrand);

  return {
    isIOS,
    isAndroid,
    isInAppBrowser,
    isOtherAndroidBrowser,
  };
}

async function copyCurrentUrlToClipboard(url: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      // Fallback below
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-9999px';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }

  return false;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ darkMode }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isHiddenMode, setIsHiddenMode] = useState<boolean>(() => detectInstalledOrNative());
  const [modalMode, setModalMode] = useState<InstallModalMode>(null);
  const [isUrlCopied, setIsUrlCopied] = useState<boolean>(false);

  const modalModeRef = useRef<InstallModalMode>(modalMode);
  modalModeRef.current = modalMode;

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isDark =
    darkMode ??
    (typeof document !== 'undefined' && document.documentElement.classList.contains('dark'));

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateVisibility = () => {
      setIsHiddenMode(detectInstalledOrNative());
    };

    updateVisibility();

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsHiddenMode(true);
      setModalMode(null);
    };

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const handleDisplayModeChange = () => updateVisibility();

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener('change', handleDisplayModeChange);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  // Register install guide modal with the single centralized Back Button Safety Valve
  useEffect(() => {
    return registerBackOverlayHandler('ios-install-guide-modal', 90, () => {
      if (modalModeRef.current !== null) {
        setModalMode(null);
        return true;
      }
      return false;
    });
  }, []);

  useEffect(() => {
    if (modalMode === null) return;
    notifyOverlayOpened();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalMode(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalMode]);

  const closeModal = () => {
    setModalMode(null);
    setIsUrlCopied(false);
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  };

  // Hide inside Android APK/Capacitor native runtime or installed standalone PWA mode
  if (isHiddenMode) return null;

  const handleInstallClick = async () => {
    // 1. Standalone / already installed check
    if (detectInstalledOrNative()) {
      setModalMode('standalone');
      return;
    }

    const env = detectInstallEnvironment();

    // 2. Native Chrome/Chromium install prompt if ready
    if (!env.isIOS && deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setDeferredPrompt(null);
        }
        return;
      } catch {
        // Fall through to browser-specific guidance
      }
    }

    // 3. Browser-specific guidance (Safari strictly restricted to iOS only)
    setIsUrlCopied(false);
    if (env.isIOS) {
      setModalMode('ios');
    } else if (env.isAndroid && env.isOtherAndroidBrowser) {
      setModalMode('android-other');
    } else if (env.isAndroid) {
      setModalMode('android-chrome');
    } else {
      setModalMode('desktop');
    }
  };

  const handleCopyUrl = async () => {
    if (typeof window === 'undefined') return;
    const ok = await copyCurrentUrlToClipboard(window.location.href);
    if (ok) {
      setIsUrlCopied(true);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setIsUrlCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className={`min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] px-2 sm:px-3 py-1.5 rounded-xl text-xs font-semibold border active:scale-95 flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
          isDark
            ? 'bg-[#022c22] text-[#6ee7b7] border-[#065f46] hover:bg-[#064e3b]'
            : 'bg-[#ecfdf5] text-[#047857] border-[#a7f3d0] hover:bg-[#d1fae5]'
        }`}
        title="Uygulamayı İndir / Ana Ekrana Ekle"
        aria-label="PrepLingo uygulamasını indir"
      >
        <Download
          width={16}
          height={16}
          stroke="currentColor"
          fill="none"
          className="w-4 h-4 shrink-0"
        />
        <span className="hidden lg:inline">İndir</span>
      </button>

      {modalMode !== null &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-modal-title"
            className="fixed inset-0 z-[2147483647] flex items-center justify-center p-4 bg-[#020617]/70 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={closeModal}
          >
            <div
              className={`relative w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl border space-y-3.5 animate-in zoom-in-95 duration-200 ${
                isDark
                  ? 'bg-[#1e293b] border-[#334155] text-[#f8fafc]'
                  : 'bg-[#ffffff] border-[#e2e8f0] text-[#0f172a]'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={closeModal}
                className={`absolute top-3 right-3 min-h-[44px] min-w-[44px] p-2 flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                  isDark
                    ? 'text-[#cbd5e1] hover:text-[#ffffff] hover:bg-[#0f172a]'
                    : 'text-[#475569] hover:text-[#0f172a] hover:bg-[#f1f5f9]'
                }`}
                aria-label="Kapat"
                title="Kapat"
              >
                <X width={20} height={20} stroke="currentColor" fill="none" className="w-5 h-5" />
              </button>

              {/* CASE 1: Already Installed / Standalone */}
              {modalMode === 'standalone' && (
                <>
                  <div className="flex items-center gap-3 pr-10">
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
                        isDark
                          ? 'bg-[#064e3b] border-[#059669] text-[#34d399]'
                          : 'bg-[#ecfdf5] border-[#a7f3d0] text-[#16a34a]'
                      }`}
                    >
                      <CheckCircle2
                        width={22}
                        height={22}
                        stroke="currentColor"
                        fill="none"
                        className="w-5 h-5"
                      />
                    </div>
                    <h3
                      id="pwa-install-modal-title"
                      className={`font-bold font-['Outfit'] text-base leading-snug ${
                        isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                      }`}
                    >
                      Uygulama Zaten Yüklü
                    </h3>
                  </div>

                  <p
                    className={`text-sm leading-relaxed ${
                      isDark ? 'text-[#cbd5e1]' : 'text-[#334155]'
                    }`}
                  >
                    Uygulama zaten ana ekranınıza eklenmiş.
                  </p>

                  <button
                    type="button"
                    onClick={closeModal}
                    style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                    className="legacy-btn-green w-full min-h-[44px] py-3 rounded-xl bg-[#16a34a] hover:bg-[#15803d] active:scale-[0.99] text-[#ffffff] font-semibold text-sm transition-all cursor-pointer shadow-sm"
                  >
                    Tamam
                  </button>
                </>
              )}

              {/* CASE 2: iPhone / iPad (iOS Safari Guide ONLY on iOS) */}
              {modalMode === 'ios' && (
                <>
                  <div className="flex items-center gap-3 pr-10">
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
                        isDark
                          ? 'bg-[#064e3b] border-[#059669] text-[#34d399]'
                          : 'bg-[#ecfdf5] border-[#a7f3d0] text-[#16a34a]'
                      }`}
                    >
                      <Smartphone
                        width={22}
                        height={22}
                        stroke="currentColor"
                        fill="none"
                        className="w-5 h-5"
                      />
                    </div>
                    <div className="min-w-0">
                      <h3
                        id="pwa-install-modal-title"
                        className={`font-bold font-['Outfit'] text-base leading-snug ${
                          isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                        }`}
                      >
                        iPhone / iPad Ana Ekrana Ekleme
                      </h3>
                      <p
                        className={`text-xs mt-0.5 ${
                          isDark ? 'text-[#cbd5e1]' : 'text-[#475569]'
                        }`}
                      >
                        iPhone/iPad&apos;de yüklemek için bağlantıyı{' '}
                        <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                          Safari
                        </strong>{' '}
                        ile açın, alt kısımdaki{' '}
                        <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                          Paylaş → Ana Ekrana Ekle
                        </strong>{' '}
                        adımlarını izleyin.
                      </p>
                    </div>
                  </div>

                  {/* Top Info Note (WhatsApp / Instagram In-App Browser Guidance on iOS) */}
                  <div
                    className={`flex items-start gap-2.5 p-3 rounded-2xl border text-xs leading-relaxed font-medium ${
                      isDark
                        ? 'bg-[#451a03] border-[#f59e0b] text-[#fef3c7]'
                        : 'bg-[#fffbeb] border-[#f59e0b] text-[#78350f]'
                    }`}
                  >
                    <Compass
                      width={18}
                      height={18}
                      stroke="currentColor"
                      fill="none"
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isDark ? 'text-[#fbbf24]' : 'text-[#d97706]'
                      }`}
                    />
                    <span>
                      Link WhatsApp veya Instagram içinde açıldıysa önce sağ alttaki Safari simgesine dokunarak sayfayı Safari&apos;de açın.
                    </span>
                  </div>

                  {/* iOS Safari 3-Step Guide */}
                  <ol className="space-y-2.5">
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
                          1
                        </span>
                        <svg
                          width="18"
                          height="18"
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
                      </div>
                      <span className="text-xs leading-relaxed">
                        Safari ekranının alt köşesindeki üç çizgili/noktalı{' '}
                        <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                          &ldquo;Sayfa Menüsü&rdquo;
                        </strong>{' '}
                        veya alt ortadaki{' '}
                        <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                          &ldquo;Paylaş&rdquo;
                        </strong>{' '}
                        simgesine dokunun.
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
                        <Share
                          width={18}
                          height={18}
                          stroke="currentColor"
                          fill="none"
                          className={`w-4 h-4 ${isDark ? 'text-[#34d399]' : 'text-[#16a34a]'}`}
                        />
                      </div>
                      <span className="text-xs leading-relaxed">
                        Açılan menüden{' '}
                        <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                          &ldquo;Paylaş&rdquo;
                        </strong>{' '}
                        seçeneğine dokunun, ardından listeyi yukarı kaydırıp{' '}
                        <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                          &ldquo;Ana Ekrana Ekle&rdquo;
                        </strong>{' '}
                        butonuna basın.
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
                          width={18}
                          height={18}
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
                        onayına dokunarak PrepLingo&apos;yu tam ekran ve çevrimdışı uygulama olarak kullanın.
                      </span>
                    </li>
                  </ol>

                  <div
                    className={`flex items-start gap-2.5 p-3 rounded-2xl border text-[11px] leading-relaxed ${
                      isDark
                        ? 'bg-[#0f172a] border-[#475569] text-[#cbd5e1]'
                        : 'bg-[#f1f5f9] border-[#cbd5e1] text-[#475569]'
                    }`}
                  >
                    <Info
                      width={16}
                      height={16}
                      stroke="currentColor"
                      fill="none"
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isDark ? 'text-[#94a3b8]' : 'text-[#475569]'
                      }`}
                    />
                    <span>
                      Eski iOS sürümlerinde Paylaş (kare içinde yukarı ok) simgesi doğrudan alt çubuğun ortasında yer alır.
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={closeModal}
                    style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                    className="legacy-btn-green w-full min-h-[44px] py-3 rounded-xl bg-[#16a34a] hover:bg-[#15803d] active:scale-[0.99] text-[#ffffff] font-semibold text-sm transition-all cursor-pointer shadow-sm"
                  >
                    Tamam
                  </button>
                </>
              )}

              {/* CASE 3: Android + Other Browser / In-App Browser (NEVER mentions Safari) */}
              {modalMode === 'android-other' && (
                <>
                  <div className="flex items-center gap-3 pr-10">
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
                        isDark
                          ? 'bg-[#172554] border-[#2563eb] text-[#60a5fa]'
                          : 'bg-[#eff6ff] border-[#bfdbfe] text-[#2563eb]'
                      }`}
                    >
                      <Globe
                        width={22}
                        height={22}
                        stroke="currentColor"
                        fill="none"
                        className="w-5 h-5"
                      />
                    </div>
                    <h3
                      id="pwa-install-modal-title"
                      className={`font-bold font-['Outfit'] text-base leading-snug ${
                        isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                      }`}
                    >
                      Google Chrome&apos;da Açın
                    </h3>
                  </div>

                  <p
                    className={`text-sm leading-relaxed ${
                      isDark ? 'text-[#cbd5e1]' : 'text-[#334155]'
                    }`}
                  >
                    Şu an farklı bir tarayıcıdasınız. Uygulamayı telefonunuza sorunsuz yüklemek için bu bağlantıyı{' '}
                    <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                      Google Chrome
                    </strong>{' '}
                    tarayıcısında açın.
                  </p>

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      style={{
                        backgroundColor: isUrlCopied ? '#15803d' : '#16a34a',
                        color: '#ffffff',
                      }}
                      className="legacy-btn-green w-full min-h-[44px] py-3 px-4 rounded-xl bg-[#16a34a] hover:bg-[#15803d] active:scale-[0.99] text-[#ffffff] font-semibold text-sm transition-all cursor-pointer shadow-sm flex items-center justify-center gap-2"
                    >
                      {isUrlCopied ? (
                        <>
                          <Check width={16} height={16} stroke="#ffffff" fill="none" className="w-4 h-4 shrink-0" />
                          <span>Kopyalandı! Chrome&apos;a yapıştırın</span>
                        </>
                      ) : (
                        <>
                          <Copy width={16} height={16} stroke="#ffffff" fill="none" className="w-4 h-4 shrink-0" />
                          <span>Bağlantıyı Kopyala</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={closeModal}
                      className={`w-full min-h-[44px] py-2.5 px-4 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                        isDark
                          ? 'bg-[#0f172a] border-[#334155] text-[#e2e8f0] hover:bg-[#334155]'
                          : 'bg-[#f8fafc] border-[#cbd5e1] text-[#334155] hover:bg-[#e2e8f0]'
                      }`}
                    >
                      Kapat
                    </button>
                  </div>
                </>
              )}

              {/* CASE 4: Android Google Chrome (when native prompt not yet ready; NEVER mentions Safari) */}
              {modalMode === 'android-chrome' && (
                <>
                  <div className="flex items-center gap-3 pr-10">
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
                        isDark
                          ? 'bg-[#064e3b] border-[#059669] text-[#34d399]'
                          : 'bg-[#ecfdf5] border-[#a7f3d0] text-[#16a34a]'
                      }`}
                    >
                      <MoreVertical
                        width={22}
                        height={22}
                        stroke="currentColor"
                        fill="none"
                        className="w-5 h-5"
                      />
                    </div>
                    <h3
                      id="pwa-install-modal-title"
                      className={`font-bold font-['Outfit'] text-base leading-snug ${
                        isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                      }`}
                    >
                      Ana Ekrana Ekle
                    </h3>
                  </div>

                  <p
                    className={`text-sm leading-relaxed ${
                      isDark ? 'text-[#cbd5e1]' : 'text-[#334155]'
                    }`}
                  >
                    Yüklemek için sağ üstteki üç nokta (⋮) menüsüne dokunup{' '}
                    <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                      Uygulamayı yükle
                    </strong>{' '}
                    veya{' '}
                    <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                      Ana ekrana ekle
                    </strong>{' '}
                    seçeneğini seçin.
                  </p>

                  <button
                    type="button"
                    onClick={closeModal}
                    style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                    className="legacy-btn-green w-full min-h-[44px] py-3 rounded-xl bg-[#16a34a] hover:bg-[#15803d] active:scale-[0.99] text-[#ffffff] font-semibold text-sm transition-all cursor-pointer shadow-sm"
                  >
                    Tamam
                  </button>
                </>
              )}

              {/* CASE 5: Desktop / Other Devices (NEVER mentions Safari) */}
              {modalMode === 'desktop' && (
                <>
                  <div className="flex items-center gap-3 pr-10">
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
                        isDark
                          ? 'bg-[#064e3b] border-[#059669] text-[#34d399]'
                          : 'bg-[#ecfdf5] border-[#a7f3d0] text-[#16a34a]'
                      }`}
                    >
                      <Monitor
                        width={22}
                        height={22}
                        stroke="currentColor"
                        fill="none"
                        className="w-5 h-5"
                      />
                    </div>
                    <h3
                      id="pwa-install-modal-title"
                      className={`font-bold font-['Outfit'] text-base leading-snug ${
                        isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                      }`}
                    >
                      Uygulamayı Yükle
                    </h3>
                  </div>

                  <p
                    className={`text-sm leading-relaxed ${
                      isDark ? 'text-[#cbd5e1]' : 'text-[#334155]'
                    }`}
                  >
                    Yüklemek için tarayıcınızın adres çubuğundaki yükle simgesini veya{' '}
                    <strong className={isDark ? 'text-[#ffffff]' : 'text-[#0f172a]'}>
                      Google Chrome&apos;u
                    </strong>{' '}
                    kullanın.
                  </p>

                  <button
                    type="button"
                    onClick={closeModal}
                    style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                    className="legacy-btn-green w-full min-h-[44px] py-3 rounded-xl bg-[#16a34a] hover:bg-[#15803d] active:scale-[0.99] text-[#ffffff] font-semibold text-sm transition-all cursor-pointer shadow-sm"
                  >
                    Tamam
                  </button>
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
