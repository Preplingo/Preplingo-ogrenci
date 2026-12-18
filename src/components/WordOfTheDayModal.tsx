import React, { useEffect, useState } from 'react';
import { X, Volume2, Heart, Sparkles, CheckCircle2 } from 'lucide-react';
import { WordEntry } from '../types';
import { speakText } from '../utils/textToSpeech';
import { getCefrBadgeClass, getPosBadgeClass, getPosTurkishLabel } from '../utils/themeBadges';
import { registerBackOverlayHandler, notifyOverlayOpened } from '../utils/backButtonGuard';

interface WordOfTheDayModalProps {
  isOpen: boolean;
  word: WordEntry | null;
  darkMode?: boolean;
  isAlreadySaved: boolean;
  onAddToFavorites: (word: WordEntry) => void;
  onClose: () => void;
}

export const WordOfTheDayModal: React.FC<WordOfTheDayModalProps> = ({
  isOpen,
  word,
  darkMode,
  isAlreadySaved,
  onAddToFavorites,
  onClose,
}) => {
  const isDark =
    typeof darkMode === 'boolean'
      ? darkMode
      : typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Register with centralized mobile back-button guard
  useEffect(() => {
    if (!isOpen) return;
    notifyOverlayOpened();
    return registerBackOverlayHandler('word-of-the-day-modal', 60, () => {
      onClose();
      return true;
    });
  }, [isOpen, onClose]);

  if (!isOpen || !word) return null;

  const handleSpeak = () => {
    setIsSpeaking(true);
    speakText(word.word, 'en-US', 0.95, () => {
      setIsSpeaking(false);
    });
  };

  const meaningText = (word.trMeaning || word.meaning || '').trim();
  const posText = word.posLabel || getPosTurkishLabel(word.partOfSpeech);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wotd-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#020617]/65 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className={`relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl border space-y-5 animate-in zoom-in-95 duration-200 ${
          isDark
            ? 'bg-[#1e293b] border-[#334155] text-[#f8fafc]'
            : 'bg-[#ffffff] border-[#a7f3d0] text-[#0f172a]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Close Icon */}
        <button
          type="button"
          onClick={onClose}
          className={`absolute top-3 right-3 min-h-[44px] min-w-[44px] p-2 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
            isDark
              ? 'text-[#cbd5e1] hover:text-[#ffffff] hover:bg-[#0f172a]'
              : 'text-[#64748b] hover:text-[#0f172a] hover:bg-[#f1f5f9]'
          }`}
          title="Kapat"
          aria-label="Kapat"
        >
          <X width={20} height={20} fill="none" stroke="currentColor" className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 pr-8">
          <div className="w-11 h-11 rounded-2xl bg-[#ecfdf5] dark:bg-[#064e3b] border border-[#a7f3d0] dark:border-[#059669] flex items-center justify-center shrink-0">
            <Sparkles width={22} height={22} fill="none" stroke="#16a34a" className="w-5 h-5 dark:stroke-[#34d399]" />
          </div>
          <div className="min-w-0">
            <h2
              id="wotd-modal-title"
              className="text-lg sm:text-xl font-extrabold font-['Outfit'] text-[#0f172a] dark:text-[#f8fafc] tracking-tight leading-tight"
            >
              Yeni Kelime Keşfet
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#94a3b8] font-medium mt-0.5">
              Her açılışta yeni akademik kelime
            </p>
          </div>
        </div>

        {/* Word Content Card */}
        <div className="rounded-2xl bg-[#f8fafc] dark:bg-[#0f172a] border border-[#e2e8f0] dark:border-[#334155] p-4 sm:p-5 space-y-4">
          {/* English Word + Pronunciation Audio Button */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-2xl sm:text-3xl font-extrabold font-['Outfit'] text-[#0f172a] dark:text-[#f8fafc] tracking-tight break-words">
                  {word.word}
                </h3>
                <button
                  type="button"
                  onClick={handleSpeak}
                  className={`p-2 rounded-xl border transition-all cursor-pointer shrink-0 ${
                    isSpeaking
                      ? 'bg-[#ecfdf5] dark:bg-[#064e3b] border-[#10b981] text-[#16a34a] dark:text-[#34d399] animate-pulse'
                      : 'bg-[#ffffff] dark:bg-[#1e293b] border-[#e2e8f0] dark:border-[#334155] text-[#475569] dark:text-[#94a3b8] hover:border-[#10b981] hover:text-[#16a34a]'
                  }`}
                  title="İngilizce telaffuzu dinle"
                  aria-label={`İngilizce telaffuz: ${word.word}`}
                >
                  <Volume2
                    width={18}
                    height={18}
                    fill="none"
                    stroke={isSpeaking ? '#16a34a' : 'currentColor'}
                    className="w-4.5 h-4.5"
                  />
                </button>
              </div>

              {/* Level & Part of Speech Badges */}
              <div className="flex flex-wrap items-center gap-1.5">
                {word.cefrLevel && (
                  <span
                    className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-lg tracking-wide ${getCefrBadgeClass(
                      word.cefrLevel
                    )}`}
                  >
                    {word.cefrLevel}
                  </span>
                )}
                {posText && (
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-lg ${getPosBadgeClass(
                      word.partOfSpeech
                    )}`}
                  >
                    {posText}
                  </span>
                )}
                {isAlreadySaved && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-[#ecfdf5] dark:bg-[#022c22] text-[#15803d] dark:text-[#6ee7b7] border border-[#a7f3d0] dark:border-[#065f46]">
                    <CheckCircle2 width={12} height={12} fill="none" stroke="currentColor" className="w-3 h-3 shrink-0" />
                    <span>Defterde</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Turkish Meaning Box */}
          <div className="p-3.5 rounded-xl bg-[#ecfdf5] dark:bg-[#022c22]/80 border border-[#a7f3d0] dark:border-[#065f46] space-y-1">
            <span className="text-[11px] font-bold tracking-wide text-[#047857] dark:text-[#6ee7b7] block">
              Türkçe Anlamı
            </span>
            <p className="text-base sm:text-lg font-bold text-[#0f172a] dark:text-[#f8fafc] leading-snug break-words">
              {meaningText}
            </p>
          </div>

          {/* Optional Example Sentence */}
          {word.enExample && word.enExample.trim().length > 0 && (
            <div className="p-3 rounded-xl bg-[#ffffff] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] space-y-1">
              <p className="text-xs sm:text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc] leading-relaxed">
                &quot;{word.enExample}&quot;
              </p>
              {word.trExample && word.trExample.trim().length > 0 && (
                <p className="text-xs text-[#475569] dark:text-[#94a3b8] italic leading-relaxed">
                  &quot;{word.trExample}&quot;
                </p>
              )}
            </div>
          )}
        </div>

        {/* Action Buttons: Deftere Ekle (or Defterde) & Kapat (Equal Width & Height) */}
        <div className="grid grid-cols-2 gap-2 items-stretch pt-1">
          {isAlreadySaved ? (
            <div
              className={`w-full min-h-[48px] py-3 px-3 rounded-2xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 select-none ${
                isDark
                  ? 'bg-[#064e3b] border-[#34d399] text-[#a7f3d0]'
                  : 'bg-[#ecfdf5] border-[#a7f3d0] text-[#15803d]'
              }`}
            >
              <CheckCircle2 width={16} height={16} fill="none" stroke="currentColor" className="w-4 h-4 shrink-0" />
              <span>Defterde</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAddToFavorites(word)}
              style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
              className="legacy-btn-green w-full min-h-[48px] py-3 px-3 rounded-2xl bg-[#16a34a] hover:bg-[#15803d] active:scale-[0.98] text-[#ffffff] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <Heart width={16} height={16} fill="#ffffff" stroke="#ffffff" className="w-4 h-4 shrink-0" />
              <span>Deftere Ekle</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className={`w-full min-h-[48px] py-3 px-3 rounded-2xl border text-xs sm:text-sm font-bold flex items-center justify-center transition-colors cursor-pointer active:scale-[0.99] ${
              isDark
                ? 'bg-transparent hover:bg-[#0f172a] border-[#475569] text-[#cbd5e1]'
                : 'bg-transparent hover:bg-[#f8fafc] border-[#cbd5e1] text-[#334155]'
            }`}
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
