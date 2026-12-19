import React, { useEffect, useState } from 'react';
import { Megaphone } from 'lucide-react';
const ANNOUNCEMENT_URL = 'https://raw.githubusercontent.com/Preplingo/Preplingo-ogrenci/refs/heads/main/public/duyuru.json';

const STORAGE_KEY = 'preplingo_dismissed_announcement_id';

interface AnnouncementData {
  id: string;
  active: boolean;
  title: string;
  message: string;
  buttonText?: string;
}

const getDismissedAnnouncementId = (): string | null => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

const saveDismissedAnnouncementId = (id: string): void => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Ignore storage errors silently
  }
};

export const AnnouncementModal: React.FC = () => {
  const [announcement, setAnnouncement] = useState<AnnouncementData | null>(null);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }

    let isMounted = true;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, 5000);

    const fetchAnnouncement = async () => {
      try {
        const res = await fetch(ANNOUNCEMENT_URL, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) return;

        const data = (await res.json()) as Partial<AnnouncementData> | null;
        if (!isMounted || !data || data.active !== true) return;

        const id = typeof data.id === 'string' ? data.id.trim() : '';
        const title = typeof data.title === 'string' ? data.title.trim() : '';
        const message = typeof data.message === 'string' ? data.message.trim() : '';
        const buttonText =
          typeof data.buttonText === 'string' && data.buttonText.trim().length > 0
            ? data.buttonText.trim()
            : 'Tamam, Anladım';

        if (!id || !title || !message) return;

        const dismissedId = getDismissedAnnouncementId();
        if (dismissedId === id) return;

        setAnnouncement({
          id,
          active: true,
          title,
          message,
          buttonText,
        });
      } catch {
        // Silent failure on network, timeout, or JSON parse error
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    fetchAnnouncement();

    return () => {
      isMounted = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  if (!announcement) return null;

  const handleConfirm = () => {
    saveDismissedAnnouncementId(announcement.id);
    setAnnouncement(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="announcement-modal-title"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#020617]/70 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="w-full max-w-md max-h-[85vh] flex flex-col rounded-3xl bg-[#ffffff] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="shrink-0 flex items-center gap-3 px-5 pt-5 pb-3.5 border-b border-[#e2e8f0] dark:border-[#334155]">
          <div className="w-10 h-10 rounded-2xl bg-[#ecfdf5] dark:bg-[#064e3b] border border-[#a7f3d0] dark:border-[#059669] flex items-center justify-center shrink-0">
            <Megaphone
              width={20}
              height={20}
              fill="none"
              stroke="#16a34a"
              className="w-5 h-5 dark:stroke-[#34d399]"
            />
          </div>
          <h2
            id="announcement-modal-title"
            className="text-base sm:text-lg font-bold font-['Outfit'] text-[#0f172a] dark:text-[#f8fafc] leading-snug"
          >
            {announcement.title}
          </h2>
        </div>

        {/* Scrollable Message Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <p className="text-sm text-[#334155] dark:text-[#e2e8f0] leading-relaxed whitespace-pre-line break-words">
            {announcement.message}
          </p>
        </div>

        {/* Bottom Confirmation Button (only way to dismiss) */}
        <div className="shrink-0 px-5 pb-5 pt-3 border-t border-[#e2e8f0] dark:border-[#334155]">
          <button
            type="button"
            onClick={handleConfirm}
            style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
            className="legacy-btn-green w-full min-h-[46px] px-5 py-3 rounded-2xl bg-[#16a34a] hover:bg-[#15803d] active:scale-[0.98] text-[#ffffff] text-sm font-bold shadow-sm transition-all cursor-pointer"
          >
            {announcement.buttonText || 'Tamam, Anladım'}
          </button>
        </div>
      </div>
    </div>
  );
};
