import React, { useEffect, useMemo, useState } from 'react';
import {
  MessageCircle,
  BookMarked,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Heart,
} from 'lucide-react';
import { WordEntry } from '../types';
import {
  GUNUN_IFADELERI,
  GUNUN_PHRASAL_VERBLERI,
  SIK_KARISTIRILANLAR,
  getLocalCalendarDateKey,
  getDailyPoolIndex,
  inferConfusablePartOfSpeech,
} from '../data/dailyCardsData';

interface DailyDictionaryCardsProps {
  words: WordEntry[];
  favoriteWordsLower: Set<string>;
  onToggleFavorite: (id: string, wordEntry?: WordEntry) => void;
  darkMode: boolean;
}

export const DailyDictionaryCards: React.FC<DailyDictionaryCardsProps> = ({
  words,
  favoriteWordsLower,
  onToggleFavorite,
  darkMode,
}) => {
  const [dateKey, setDateKey] = useState<string>(() => getLocalCalendarDateKey());
  const [expanded, setExpanded] = useState<{
    expression: boolean;
    phrasal: boolean;
  }>({
    expression: false,
    phrasal: false,
  });
  const [openConfusable, setOpenConfusable] = useState<Record<number, boolean>>({});

  // Automatically roll over at local 00:00 if the tab stays open across midnight
  useEffect(() => {
    const syncDate = () => {
      const nextKey = getLocalCalendarDateKey();
      setDateKey((prev) => (prev === nextKey ? prev : nextKey));
    };

    const intervalId = window.setInterval(syncDate, 60_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncDate();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const dayIndex = useMemo(() => {
    const [year, month, day] = dateKey.split('-').map(Number);
    const localDate =
      Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)
        ? new Date(year, month - 1, day)
        : new Date();
    return getDailyPoolIndex(30, localDate);
  }, [dateKey]);

  const dailyExpression = GUNUN_IFADELERI[dayIndex % GUNUN_IFADELERI.length];
  const dailyPhrasal = GUNUN_PHRASAL_VERBLERI[dayIndex % GUNUN_PHRASAL_VERBLERI.length];
  const dailyConfusable = SIK_KARISTIRILANLAR[dayIndex % SIK_KARISTIRILANLAR.length];

  useEffect(() => {
    setOpenConfusable({});
  }, [dayIndex]);

  const toggleConfusableRow = (rowIndex: number) => {
    setOpenConfusable((prev) => ({
      ...prev,
      [rowIndex]: !prev[rowIndex],
    }));
  };

  const isWordInNotebook = (rawWord: string): boolean => {
    return favoriteWordsLower.has(rawWord.trim().toLowerCase());
  };

  const handleSaveWordToNotebook = (
    e: React.MouseEvent,
    params: {
      word: string;
      trMeaning: string;
      enExample: string;
      trExample: string;
      isPhrasal?: boolean;
    }
  ) => {
    e.stopPropagation();
    const trimmedWord = params.word.trim();
    const wordLower = trimmedWord.toLowerCase();
    if (!wordLower) return;

    // Prefer existing Prep Card entry if the word already exists in the academic pool
    const existingEntry = words.find(
      (w) => w.word.trim().toLowerCase() === wordLower
    );
    if (existingEntry) {
      onToggleFavorite(existingEntry.id, existingEntry);
      return;
    }

    const partOfSpeech = params.isPhrasal
      ? 'verb'
      : inferConfusablePartOfSpeech(trimmedWord, params.trMeaning);

    const canonicalId = `offline_${wordLower}`;
    const newEntry: WordEntry = {
      id: canonicalId,
      word: trimmedWord,
      partOfSpeech,
      posLabel: params.isPhrasal ? 'Phrasal Verb' : undefined,
      cefrLevel: 'Genel',
      level: 'Genel',
      trMeaning: params.trMeaning,
      meaning: params.trMeaning,
      enExample: params.enExample,
      exampleEn: params.enExample,
      trExample: params.trExample,
      exampleTr: params.trExample,
      isGeneralDict: true,
      isFavorite: true,
      status: 'calisiliyor',
    };

    onToggleFavorite(canonicalId, newEntry);
  };

  const phrasalSaved = isWordInNotebook(dailyPhrasal.word);
  const confusable1Saved = isWordInNotebook(dailyConfusable.w1);
  const confusable2Saved = isWordInNotebook(dailyConfusable.w2);

  const cardSurfaceClass = darkMode
    ? 'bg-[#1e293b] border-[#334155] hover:border-[#34d399]'
    : 'bg-[#ffffff] border-[#e2e8f0] hover:border-[#10b981]';

  const exampleDrawerClass = darkMode
    ? 'bg-[#0f172a] border-[#334155]'
    : 'bg-[#f8fafc] border-[#e2e8f0]';

  const passiveBadgeClass = darkMode
    ? 'bg-[#0f172a] text-[#94a3b8] border-[#334155]'
    : 'bg-[#f8fafc] text-[#64748b] border-[#e2e8f0]';

  return (
    <section
      aria-label="Günlük Öğrenme Kartları"
      className="flex-1 flex flex-col gap-3.5 sm:gap-4"
    >
      {/* CARD 1: Günün İfadesi */}
      <article
        role="button"
        tabIndex={0}
        aria-expanded={expanded.expression}
        onClick={() =>
          setExpanded((prev) => ({ ...prev, expression: !prev.expression }))
        }
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setExpanded((prev) => ({ ...prev, expression: !prev.expression }));
          }
        }}
        className={`flex-1 flex flex-col justify-between rounded-3xl p-4 sm:p-5 border shadow-xs transition-all duration-200 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10b981] ${cardSurfaceClass}`}
      >
        {/* Top Row: Category Title + Symmetric Passive Label */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                darkMode
                  ? 'bg-[#064e3b] text-[#34d399]'
                  : 'bg-[#ecfdf5] text-[#059669]'
              }`}
            >
              <MessageCircle
                width={16}
                height={16}
                stroke="currentColor"
                fill="none"
                className="w-4 h-4"
              />
            </div>
            <h2
              className={`text-xs sm:text-sm font-bold tracking-tight truncate ${
                darkMode ? 'text-[#cbd5e1]' : 'text-[#475569]'
              }`}
            >
              Günün İfadesi
            </h2>
          </div>

          <span
            className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold inline-flex items-center shrink-0 whitespace-nowrap ${passiveBadgeClass}`}
          >
            Günlük Kalıp
          </span>
        </div>

        {/* Center Content */}
        <div className="py-2.5 sm:py-3 space-y-1">
          <p
            className={`text-xl sm:text-2xl font-bold font-['Outfit'] tracking-tight leading-snug ${
              darkMode ? 'text-[#f8fafc]' : 'text-[#0f172a]'
            }`}
          >
            {dailyExpression.en}
          </p>
          <p
            className={`text-sm sm:text-base font-medium leading-relaxed ${
              darkMode ? 'text-[#cbd5e1]' : 'text-[#475569]'
            }`}
          >
            {dailyExpression.tr}
          </p>
        </div>

        {/* Expandable Example Drawer */}
        {expanded.expression && (
          <div
            className={`mb-2.5 p-3.5 rounded-2xl border space-y-1.5 animate-in fade-in duration-150 ${exampleDrawerClass}`}
          >
            <p
              className={`text-xs sm:text-sm font-semibold leading-relaxed ${
                darkMode ? 'text-[#f8fafc]' : 'text-[#0f172a]'
              }`}
            >
              {dailyExpression.exEn}
            </p>
            <p
              className={`text-xs sm:text-sm italic leading-relaxed ${
                darkMode ? 'text-[#94a3b8]' : 'text-[#475569]'
              }`}
            >
              {dailyExpression.exTr}
            </p>
          </div>
        )}

        {/* Bottom Disclosure Hint */}
        <div
          className={`pt-2 border-t flex items-center justify-end ${
            darkMode ? 'border-[#334155]' : 'border-[#f1f5f9]'
          }`}
        >
          <span
            className={`inline-flex items-center gap-1 text-xs font-semibold ${
              darkMode ? 'text-[#34d399]' : 'text-[#059669]'
            }`}
          >
            <span>{expanded.expression ? 'Gizle' : 'Örnek cümle'}</span>
            {expanded.expression ? (
              <ChevronUp width={14} height={14} stroke="currentColor" fill="none" className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown width={14} height={14} stroke="currentColor" fill="none" className="w-3.5 h-3.5" />
            )}
          </span>
        </div>
      </article>

      {/* CARD 2: Günün Phrasal Verb'ü */}
      <article
        role="button"
        tabIndex={0}
        aria-expanded={expanded.phrasal}
        onClick={() =>
          setExpanded((prev) => ({ ...prev, phrasal: !prev.phrasal }))
        }
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setExpanded((prev) => ({ ...prev, phrasal: !prev.phrasal }));
          }
        }}
        className={`flex-1 flex flex-col justify-between rounded-3xl p-4 sm:p-5 border shadow-xs transition-all duration-200 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10b981] ${cardSurfaceClass}`}
      >
        {/* Top Row: Category Title + "+ Deftere Ekle" / "Defterde" */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                darkMode
                  ? 'bg-[#1e1b4b] text-[#818cf8]'
                  : 'bg-[#eef2ff] text-[#4f46e5]'
              }`}
            >
              <BookMarked
                width={16}
                height={16}
                stroke="currentColor"
                fill="none"
                className="w-4 h-4"
              />
            </div>
            <h2
              className={`text-xs sm:text-sm font-bold tracking-tight truncate ${
                darkMode ? 'text-[#cbd5e1]' : 'text-[#475569]'
              }`}
            >
              Günün Phrasal Verb&apos;ü
            </h2>
          </div>

          <button
            type="button"
            onClick={(e) =>
              handleSaveWordToNotebook(e, {
                word: dailyPhrasal.word,
                trMeaning: dailyPhrasal.tr,
                enExample: dailyPhrasal.exEn,
                trExample: dailyPhrasal.exTr,
                isPhrasal: true,
              })
            }
            title={phrasalSaved ? 'Defterimden çıkar' : 'Defterime ekle'}
            aria-label={phrasalSaved ? 'Defterimden çıkar' : 'Defterime ekle'}
            className="w-10 h-10 flex items-center justify-center shrink-0 p-0 rounded-xl hover:bg-[#fee2e2]/60 dark:hover:bg-[#7f1d1d]/30 transition-transform active:scale-95 cursor-pointer"
          >
            <Heart
              width={24}
              height={24}
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="#dc2626"
              fill={phrasalSaved ? '#dc2626' : '#ffffff'}
              className="w-6 h-6 shrink-0"
            />
          </button>
        </div>

        {/* Center Content */}
        <div className="py-2.5 sm:py-3 space-y-1">
          <p
            className={`text-xl sm:text-2xl font-bold font-['Outfit'] tracking-tight leading-snug ${
              darkMode ? 'text-[#f8fafc]' : 'text-[#0f172a]'
            }`}
          >
            {dailyPhrasal.word}
          </p>
          <p
            className={`text-sm sm:text-base font-medium leading-relaxed ${
              darkMode ? 'text-[#cbd5e1]' : 'text-[#475569]'
            }`}
          >
            {dailyPhrasal.tr}
          </p>
        </div>

        {/* Expandable Example Drawer */}
        {expanded.phrasal && (
          <div
            className={`mb-2.5 p-3.5 rounded-2xl border space-y-1.5 animate-in fade-in duration-150 ${exampleDrawerClass}`}
          >
            <p
              className={`text-xs sm:text-sm font-semibold leading-relaxed ${
                darkMode ? 'text-[#f8fafc]' : 'text-[#0f172a]'
              }`}
            >
              &ldquo;{dailyPhrasal.exEn}&rdquo;
            </p>
            <p
              className={`text-xs sm:text-sm italic leading-relaxed ${
                darkMode ? 'text-[#94a3b8]' : 'text-[#475569]'
              }`}
            >
              {dailyPhrasal.exTr}
            </p>
          </div>
        )}

        {/* Bottom Disclosure Hint */}
        <div
          className={`pt-2 border-t flex items-center justify-end ${
            darkMode ? 'border-[#334155]' : 'border-[#f1f5f9]'
          }`}
        >
          <span
            className={`inline-flex items-center gap-1 text-xs font-semibold ${
              darkMode ? 'text-[#818cf8]' : 'text-[#4f46e5]'
            }`}
          >
            <span>{expanded.phrasal ? 'Gizle' : 'Örnek cümle'}</span>
            {expanded.phrasal ? (
              <ChevronUp width={14} height={14} stroke="currentColor" fill="none" className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown width={14} height={14} stroke="currentColor" fill="none" className="w-3.5 h-3.5" />
            )}
          </span>
        </div>
      </article>

      {/* CARD 3: Sık Karıştırılan Kelimeler */}
      <article
        className={`flex-1 flex flex-col justify-between rounded-3xl p-4 sm:p-5 border shadow-xs transition-all duration-200 select-none ${cardSurfaceClass}`}
      >
        {/* Top Row: Category Title + Symmetric Passive Label */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                darkMode
                  ? 'bg-[#451a03] text-[#fbbf24]'
                  : 'bg-[#fffbeb] text-[#d97706]'
              }`}
            >
              <ArrowLeftRight
                width={16}
                height={16}
                stroke="currentColor"
                fill="none"
                className="w-4 h-4"
              />
            </div>
            <h2
              className={`text-xs sm:text-sm font-bold tracking-tight truncate ${
                darkMode ? 'text-[#cbd5e1]' : 'text-[#475569]'
              }`}
            >
              Sık Karıştırılan Kelimeler
            </h2>
          </div>

          <span
            className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold inline-flex items-center shrink-0 whitespace-nowrap ${passiveBadgeClass}`}
          >
            Karşılaştırma
          </span>
        </div>

        {/* Two Independent Word Blocks Separated by Middle Divider */}
        <div
          className={`pt-2 divide-y ${
            darkMode ? 'divide-[#334155]' : 'divide-[#f1f5f9]'
          }`}
        >
          {[
            {
              index: 0,
              word: dailyConfusable.w1,
              trMeaning: dailyConfusable.tr1,
              enExample: dailyConfusable.ex1En,
              trExample: dailyConfusable.ex1Tr,
              saved: confusable1Saved,
            },
            {
              index: 1,
              word: dailyConfusable.w2,
              trMeaning: dailyConfusable.tr2,
              enExample: dailyConfusable.ex2En,
              trExample: dailyConfusable.ex2Tr,
              saved: confusable2Saved,
            },
          ].map((entry) => {
            const isOpen = Boolean(openConfusable[entry.index]);
            return (
              <div key={entry.index} className="py-2 first:pt-1.5 last:pb-0.5">
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={isOpen}
                  onClick={() => toggleConfusableRow(entry.index)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleConfusableRow(entry.index);
                    }
                  }}
                  className="w-full flex items-center justify-between gap-2 py-1 rounded-xl cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10b981]"
                >
                  <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-left">
                    <span
                      className={`text-lg sm:text-xl font-bold font-['Outfit'] tracking-tight ${
                        darkMode ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                      }`}
                    >
                      {entry.word}
                    </span>
                    <span
                      className={`text-xs sm:text-sm font-medium ${
                        darkMode ? 'text-[#cbd5e1]' : 'text-[#475569]'
                      }`}
                    >
                      — {entry.trMeaning}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) =>
                        handleSaveWordToNotebook(e, {
                          word: entry.word,
                          trMeaning: entry.trMeaning,
                          enExample: entry.enExample,
                          trExample: entry.trExample,
                        })
                      }
                      title={entry.saved ? 'Defterimden çıkar' : 'Defterime ekle'}
                      aria-label={entry.saved ? 'Defterimden çıkar' : 'Defterime ekle'}
                      className="w-10 h-10 flex items-center justify-center shrink-0 p-0 rounded-xl hover:bg-[#fee2e2]/60 dark:hover:bg-[#7f1d1d]/30 transition-transform active:scale-95 cursor-pointer"
                    >
                      <Heart
                        width={24}
                        height={24}
                        viewBox="0 0 24 24"
                        strokeWidth={2}
                        stroke="#dc2626"
                        fill={entry.saved ? '#dc2626' : '#ffffff'}
                        className="w-6 h-6 shrink-0"
                      />
                    </button>

                    <span
                      aria-hidden="true"
                      className={`w-6 h-6 flex items-center justify-center shrink-0 ${
                        darkMode ? 'text-[#fbbf24]' : 'text-[#b45309]'
                      }`}
                    >
                      {isOpen ? (
                        <ChevronUp
                          width={16}
                          height={16}
                          stroke="currentColor"
                          fill="none"
                          className="w-4 h-4"
                        />
                      ) : (
                        <ChevronDown
                          width={16}
                          height={16}
                          stroke="currentColor"
                          fill="none"
                          className="w-4 h-4"
                        />
                      )}
                    </span>
                  </div>
                </div>

                {isOpen && (
                  <div
                    className={`mt-2 mb-1 p-3.5 rounded-2xl border space-y-1.5 animate-in fade-in duration-150 ${exampleDrawerClass}`}
                  >
                    <p
                      className={`text-xs sm:text-sm font-semibold leading-relaxed ${
                        darkMode ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                      }`}
                    >
                      &ldquo;{entry.enExample}&rdquo;
                    </p>
                    <p
                      className={`text-xs sm:text-sm italic leading-relaxed ${
                        darkMode ? 'text-[#94a3b8]' : 'text-[#475569]'
                      }`}
                    >
                      {entry.trExample}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </article>
    </section>
  );
};
