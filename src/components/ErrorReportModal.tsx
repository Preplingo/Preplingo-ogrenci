import React, { useState, useEffect, useRef } from 'react';
import { Flag, X, CheckCircle2, AlertCircle } from 'lucide-react';

export const ERROR_REPORT_ENDPOINT =
  'https://script.google.com/macros/s/AKfycbxs1VYyOUV_DqF6RchhN0VvSZ9FnNZuar4KZSXjP8VtIgI-PW8vbOc2KJYD9X9H7KZ5Kw/exec';

export interface ErrorReportTarget {
  word: string;
  meaning: string;
  layer: string;
}

const ERROR_TYPE_OPTIONS = [
  'Yazım hatası',
  'Yanlış anlam',
  'Eksik kullanım / diğer',
] as const;

type ErrorTypeOption = (typeof ERROR_TYPE_OPTIONS)[number];

const REPORT_STORAGE_KEY = 'preplingo_error_reports_v1';
const REPORT_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes
const sessionReportTimestamps = new Map<string, number>();

const normalizeReportWordKey = (word: string): string =>
  word.trim().toLocaleLowerCase('tr-TR');

const readRecentReportMap = (): Record<string, number> => {
  const now = Date.now();
  const merged: Record<string, number> = {};

  sessionReportTimestamps.forEach((ts, key) => {
    if (now - ts < REPORT_COOLDOWN_MS) {
      merged[key] = ts;
    }
  });

  if (typeof window === 'undefined') return merged;
  try {
    const raw = window.localStorage.getItem(REPORT_STORAGE_KEY);
    if (!raw) return merged;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === 'number' && now - value < REPORT_COOLDOWN_MS) {
          merged[key] = Math.max(merged[key] || 0, value);
        }
      }
    }
  } catch {
    // ignore storage read error
  }
  return merged;
};

const isWordRecentlyReported = (word: string): boolean => {
  const key = normalizeReportWordKey(word);
  if (!key) return false;
  const recent = readRecentReportMap();
  const lastTs = recent[key];
  return typeof lastTs === 'number' && Date.now() - lastTs < REPORT_COOLDOWN_MS;
};

const recordWordReported = (word: string): void => {
  const key = normalizeReportWordKey(word);
  if (!key) return;
  const now = Date.now();
  sessionReportTimestamps.set(key, now);

  if (typeof window === 'undefined') return;
  try {
    const recent = readRecentReportMap();
    recent[key] = now;
    window.localStorage.setItem(REPORT_STORAGE_KEY, JSON.stringify(recent));
  } catch {
    // ignore storage write error
  }
};

interface ErrorReportModalProps {
  target: ErrorReportTarget | null;
  darkMode: boolean;
  onClose: () => void;
}

export const ErrorReportModal: React.FC<ErrorReportModalProps> = ({
  target,
  darkMode,
  onClose,
}) => {
  const [selectedErrorType, setSelectedErrorType] = useState<ErrorTypeOption | ''>('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error' | 'duplicate';
    text: string;
  } | null>(null);
  const autoCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (autoCloseTimerRef.current) {
      clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
    setSelectedErrorType('');
    setNote('');
    setIsSubmitting(false);
    setFeedback(null);
  }, [target]);

  useEffect(() => {
    return () => {
      if (autoCloseTimerRef.current) {
        clearTimeout(autoCloseTimerRef.current);
        autoCloseTimerRef.current = null;
      }
    };
  }, []);

  if (!target) return null;

  const handleClose = () => {
    if (isSubmitting) return;
    if (autoCloseTimerRef.current) {
      clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedErrorType || isSubmitting) return;

    if (isWordRecentlyReported(target.word)) {
      setFeedback({
        kind: 'duplicate',
        text: 'Bu kelimeyi az önce bildirdiniz, teşekkürler.',
      });
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setFeedback({
        kind: 'error',
        text: 'Şu an iletilemedi, internetinizi kontrol edip tekrar deneyin.',
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    const payload = {
      word: target.word.trim(),
      meaning: (target.meaning || '').trim().slice(0, 250),
      errorType: selectedErrorType,
      note: note.trim().slice(0, 200),
      layer: target.layer,
      version: 'Öğrenci',
    };

    try {
      await fetch(ERROR_REPORT_ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });

      recordWordReported(target.word);
      setIsSubmitting(false);
      setFeedback({
        kind: 'success',
        text: 'Bildiriminiz iletildi, teşekkürler!',
      });

      autoCloseTimerRef.current = setTimeout(() => {
        autoCloseTimerRef.current = null;
        onClose();
      }, 1500);
    } catch {
      setIsSubmitting(false);
      setFeedback({
        kind: 'error',
        text: 'Şu an iletilemedi, internetinizi kontrol edip tekrar deneyin.',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="error-report-modal-title"
      onClick={handleClose}
    >
      <div
        className={`w-full max-w-sm rounded-3xl p-5 border shadow-xl animate-in fade-in zoom-in-95 duration-150 ${
          darkMode
            ? 'bg-[#1e293b] border-[#334155] text-[#f8fafc]'
            : 'bg-[#ffffff] border-[#e2e8f0] text-[#0f172a]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#e2e8f0] dark:border-[#334155]">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8]">
              <Flag width={12} height={12} fill="none" stroke="currentColor" className="w-3 h-3 shrink-0" />
              <span>Hatalı kelime bildir</span>
            </div>
            <h3
              id="error-report-modal-title"
              className={`mt-1 text-lg font-bold font-['Outfit'] tracking-tight break-words ${
                darkMode ? 'text-[#f8fafc]' : 'text-[#0f172a]'
              }`}
            >
              {target.word}
            </h3>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Kapat"
            title="Kapat"
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40 ${
              darkMode
                ? 'text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#0f172a]'
                : 'text-[#64748b] hover:text-[#0f172a] hover:bg-[#f1f5f9]'
            }`}
          >
            <X width={18} height={18} fill="none" stroke="currentColor" className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {/* Mandatory single-choice options */}
          <fieldset className="space-y-2" disabled={isSubmitting || feedback?.kind === 'success'}>
            <legend className="sr-only">Hata türü seçin</legend>
            {ERROR_TYPE_OPTIONS.map((option) => {
              const isSelected = selectedErrorType === option;
              return (
                <label
                  key={option}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl border text-sm font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? darkMode
                        ? 'bg-[#064e3b]/50 border-[#10b981] text-[#ecfdf5]'
                        : 'bg-[#ecfdf5] border-[#10b981] text-[#065f46]'
                      : darkMode
                      ? 'bg-[#0f172a] border-[#334155] text-[#cbd5e1] hover:border-[#475569]'
                      : 'bg-[#f8fafc] border-[#e2e8f0] text-[#334155] hover:border-[#cbd5e1]'
                  }`}
                >
                  <input
                    type="radio"
                    name="errorType"
                    value={option}
                    checked={isSelected}
                    onChange={() => {
                      setSelectedErrorType(option);
                      if (feedback?.kind === 'error') setFeedback(null);
                    }}
                    className="accent-[#16a34a] w-4 h-4 shrink-0 cursor-pointer"
                  />
                  <span>{option}</span>
                </label>
              );
            })}
          </fieldset>

          {/* Optional single-line short note */}
          <div>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
              disabled={isSubmitting || feedback?.kind === 'success'}
              placeholder="İsterseniz kısaca belirtin..."
              aria-label="İsteğe bağlı not"
              className={`w-full px-3.5 py-2.5 rounded-2xl border text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#10b981] disabled:opacity-60 ${
                darkMode
                  ? 'bg-[#0f172a] border-[#334155] text-[#f8fafc] placeholder:text-[#64748b]'
                  : 'bg-[#f8fafc] border-[#cbd5e1] text-[#0f172a] placeholder:text-[#94a3b8]'
              }`}
            />
          </div>

          {/* Feedback banner */}
          {feedback && (
            <div
              role="status"
              className={`px-3 py-2.5 rounded-2xl border text-xs font-semibold flex items-start gap-2 ${
                feedback.kind === 'success'
                  ? darkMode
                    ? 'bg-[#064e3b]/60 border-[#059669] text-[#6ee7b7]'
                    : 'bg-[#ecfdf5] border-[#a7f3d0] text-[#047857]'
                  : feedback.kind === 'duplicate'
                  ? darkMode
                    ? 'bg-[#1e293b] border-[#475569] text-[#cbd5e1]'
                    : 'bg-[#f1f5f9] border-[#cbd5e1] text-[#475569]'
                  : darkMode
                  ? 'bg-[#450a0a]/60 border-[#dc2626] text-[#fca5a5]'
                  : 'bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]'
              }`}
            >
              {feedback.kind === 'success' ? (
                <CheckCircle2 width={15} height={15} fill="none" stroke="currentColor" className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle width={15} height={15} fill="none" stroke="currentColor" className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className={`px-4 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                darkMode
                  ? 'bg-[#0f172a] border-[#334155] text-[#cbd5e1] hover:bg-[#334155]'
                  : 'bg-[#f8fafc] border-[#cbd5e1] text-[#475569] hover:bg-[#e2e8f0]'
              }`}
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={!selectedErrorType || isSubmitting || feedback?.kind === 'success'}
              className="legacy-btn-green px-4 py-2 rounded-xl bg-[#16a34a] hover:bg-[#15803d] disabled:opacity-50 disabled:cursor-not-allowed text-[#ffffff] text-xs sm:text-sm font-bold transition-all active:scale-95 cursor-pointer"
              style={
                !selectedErrorType || isSubmitting || feedback?.kind === 'success'
                  ? undefined
                  : { backgroundColor: '#16a34a', color: '#ffffff' }
              }
            >
              {isSubmitting ? 'İletiliyor...' : 'İlet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
