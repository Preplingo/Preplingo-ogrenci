import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Heart,
  Volume2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Clock,
  ArrowDownAZ,
  Search,
  X,
  BookOpen,
  Mic,
} from 'lucide-react';
import { WordEntry, PartOfSpeech, CefrLevel, WordStatus } from '../types';
import { VerbConjugationBadge } from '../utils/verbConjugation';
import { registerBackOverlayHandler, notifyOverlayOpened } from '../utils/backButtonGuard';

interface FavoritesViewProps {
  words: WordEntry[];
  favoriteOrderIds?: string[];
  onToggleFavorite: (id: string) => void;
  onUpdateStatus?: (id: string, status: WordStatus) => void;
  onPracticeWord?: (word: WordEntry) => void;
  onNavigateToDictionary?: () => void;
}

type FavPosFilter = 'all' | 'verb' | 'noun' | 'adj' | 'adv';
type FavSortOption = 'recent' | 'az';

const isPrepositionEntry = (entry: WordEntry): boolean => {
  if (entry.partOfSpeech === 'preposition' || entry.type === 'preposition') {
    return true;
  }
  const label = (entry.posLabel || '').toLocaleLowerCase('tr-TR');
  return label.includes('edat') || label.includes('preposition');
};

const getFirstPrepositionMeaning = (rawMeaning: string): string => {
  const trimmed = (rawMeaning || '').trim();
  if (!trimmed) return '';

  let depth = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '(') {
      depth += 1;
    } else if (ch === ')') {
      if (depth > 0) depth -= 1;
    } else if (depth === 0 && (ch === ',' || ch === ';')) {
      return trimmed.slice(0, i).trim();
    }
  }
  return trimmed;
};

export const FavoritesView: React.FC<FavoritesViewProps> = ({
  words,
  favoriteOrderIds = [],
  onToggleFavorite,
  onPracticeWord,
  onNavigateToDictionary,
}) => {
  const [posFilter, setPosFilter] = useState<FavPosFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortOption, setSortOption] = useState<FavSortOption>('recent');
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  // Layer 1 Back Button support: collapse expanded word detail card first
  const expandedCardRef = useRef<string | null>(null);
  expandedCardRef.current = expandedCardId;
  useEffect(() => {
    return registerBackOverlayHandler('favorites-expanded-card', 20, () => {
      if (expandedCardRef.current) {
        setExpandedCardId(null);
        return true;
      }
      return false;
    });
  }, []);

  useEffect(() => {
    if (expandedCardId) {
      notifyOverlayOpened();
    }
  }, [expandedCardId]);

  // Strictly isolate ONLY the user's saved Defterim words (never pull from general dictionary)
  const favoriteWords = useMemo(() => {
    return words.filter((w) => w.isFavorite);
  }, [words]);

  // Fallback insertion-order index map for legacy saved words without an addedAt timestamp
  const fallbackOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    favoriteOrderIds.forEach((id, idx) => {
      map.set(id, idx);
    });
    favoriteWords.forEach((w, idx) => {
      if (!map.has(w.id)) {
        map.set(w.id, favoriteOrderIds.length + idx);
      }
    });
    return map;
  }, [favoriteOrderIds, favoriteWords]);

  // Filter (search + POS) strictly within Defterim, then sort an immutable copy
  const filteredAndSortedWords = useMemo(() => {
    const trimmedQuery = searchQuery.trim().toLocaleLowerCase('tr-TR');

    const filtered = favoriteWords.filter((w) => {
      // Part of Speech filter
      if (posFilter !== 'all') {
        const p = w.partOfSpeech;
        const t = w.type;
        if (posFilter === 'verb' && !(p === 'verb' || t === 'verb')) return false;
        if (posFilter === 'noun' && !(p === 'noun' || t === 'noun')) return false;
        if (posFilter === 'adj' && !(p === 'adjective' || p === 'adj' || t === 'adj')) return false;
        if (posFilter === 'adv' && !(p === 'adverb' || p === 'adv' || t === 'adv')) return false;
      }

      // Optional search query strictly within saved Defterim words
      if (trimmedQuery.length > 0) {
        const wordLower = (w.word || '').toLocaleLowerCase('tr-TR');
        const trLower = (w.trMeaning || w.meaning || '').toLocaleLowerCase('tr-TR');
        if (!wordLower.includes(trimmedQuery) && !trLower.includes(trimmedQuery)) {
          return false;
        }
      }

      return true;
    });

    // Always sort a shallow copy ([...filtered]) so state arrays are never mutated in place
    const sorted = [...filtered];

    if (sortOption === 'az') {
      sorted.sort((a, b) =>
        (a.word || '').trim().localeCompare((b.word || '').trim(), 'en', { sensitivity: 'base' })
      );
    } else {
      // 'recent': newest addedAt first; legacy records without addedAt fall back to reverse insertion index
      sorted.sort((a, b) => {
        const aHasTs = typeof a.addedAt === 'number' && Number.isFinite(a.addedAt);
        const bHasTs = typeof b.addedAt === 'number' && Number.isFinite(b.addedAt);

        if (aHasTs && bHasTs && b.addedAt! !== a.addedAt!) {
          return b.addedAt! - a.addedAt!;
        }
        if (aHasTs !== bHasTs) {
          return bHasTs ? 1 : -1;
        }

        const aOrder = fallbackOrderMap.get(a.id) ?? 0;
        const bOrder = fallbackOrderMap.get(b.id) ?? 0;
        return bOrder - aOrder;
      });
    }

    return sorted;
  }, [favoriteWords, fallbackOrderMap, posFilter, searchQuery, sortOption]);

  // English Audio speech handler
  const handleSpeakEnglish = (text: string, id: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.9;
      setSpeakingId(id);
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeakingId(null);
    }
  };

  const getCefrBadgeClass = (level: CefrLevel) => {
    switch (level) {
      case 'A1':
        return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800';
      case 'A2':
        return 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800';
      case 'B1':
        return 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800';
      case 'B2':
        return 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700';
    }
  };

  const getPosBadgeClass = (pos: PartOfSpeech) => {
    switch (pos) {
      case 'verb':
        return 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800';
      case 'noun':
        return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800';
      case 'adjective':
      case 'adj':
        return 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800';
      case 'adverb':
      case 'adv':
        return 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800';
      case 'preposition':
        return 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800';
      case 'conjunction':
        return 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700';
    }
  };

  const getPosTurkishLabel = (pos: PartOfSpeech) => {
    switch (pos) {
      case 'verb':
        return 'Fiil';
      case 'noun':
        return 'İsim';
      case 'adjective':
      case 'adj':
        return 'Sıfat';
      case 'adverb':
      case 'adv':
        return 'Zarf';
      case 'preposition':
        return 'Edat';
      case 'conjunction':
        return 'Bağlaç';
      default:
        return pos;
    }
  };

  const filterButtons: { id: FavPosFilter; label: string }[] = [
    { id: 'all', label: 'Tümü' },
    { id: 'verb', label: 'Fiil' },
    { id: 'noun', label: 'İsim' },
    { id: 'adj', label: 'Sıfat' },
    { id: 'adv', label: 'Zarf' },
  ];

  return (
    <div className="space-y-5 pb-24 animate-in fade-in duration-200">
      {/* Top Header Card */}
      <div className="bg-[#ffffff] dark:bg-[#1e293b] rounded-3xl p-5 sm:p-6 border border-[#fecdd3] dark:border-[#334155] shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#ffe4e6] dark:bg-[#881337] flex items-center justify-center text-[#f43f5e]">
                <Heart width={20} height={20} fill="#f43f5e" stroke="#f43f5e" className="w-5 h-5" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-['Outfit'] text-[#0f172a] dark:text-[#f8fafc] tracking-tight">
                Defterim
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94a3b8]">
              Sınav öncesi odaklanmak istediğiniz favori kelimeleriniz ve notlarınız.
            </p>
          </div>

          {/* Counter Badge */}
          <div className="self-start sm:self-auto px-4 py-2 rounded-2xl bg-[#fff1f2] dark:bg-[#0f172a] border border-[#fecdd3] dark:border-[#334155] shadow-2xs flex items-center gap-2">
            <Heart width={16} height={16} fill="#f43f5e" stroke="#f43f5e" className="w-4 h-4 animate-pulse" />
            <span className="text-xs sm:text-sm font-bold text-[#0f172a] dark:text-[#f8fafc] font-mono">
              {favoriteWords.length} Kelime Kaydedildi
            </span>
          </div>
        </div>

        {/* Search, Filter and Sort Toolbar */}
        {favoriteWords.length > 0 && (
          <div className="mt-5 pt-4 border-t border-[#f1f5f9] dark:border-[#334155] space-y-3">
            {/* In-Notebook Search Bar (searches strictly inside saved Defterim words) */}
            <div className="relative">
              <Search
                width={16}
                height={16}
                fill="none"
                stroke="currentColor"
                className="w-4 h-4 text-[#64748b] dark:text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Defterim içinde ara (İngilizce veya Türkçe)..."
                aria-label="Defterim içinde kelime ara"
                className="w-full pl-10 pr-9 py-2.5 rounded-2xl text-xs sm:text-sm bg-[#f8fafc] dark:bg-[#0f172a] text-[#0f172a] dark:text-[#f8fafc] placeholder-[#64748b] dark:placeholder-[#94a3b8] border border-[#e2e8f0] dark:border-[#334155] focus:outline-none focus:border-[#f43f5e] transition-colors"
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Aramayı temizle"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#64748b] hover:text-[#0f172a] dark:hover:text-[#ffffff] cursor-pointer"
                >
                  <X width={14} height={14} fill="none" stroke="currentColor" className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Part of Speech Filters */}
              <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                {filterButtons.map((btn) => {
                  const isActive = posFilter === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setPosFilter(btn.id)}
                      style={isActive ? { backgroundColor: '#e11d48', color: '#ffffff' } : undefined}
                      className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold text-center whitespace-nowrap transition-all cursor-pointer border ${
                        isActive
                          ? 'bg-[#e11d48] text-[#ffffff] border-[#e11d48] shadow-sm'
                          : 'bg-[#f8fafc] dark:bg-[#0f172a] text-[#475569] dark:text-[#94a3b8] hover:bg-[#ecfdf5] dark:hover:bg-[#064e3b]/40 border-[#86efac] dark:border-[#15803d]'
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })}
              </div>

              {/* Explicit "Son Eklenenler" & "A-Z Sıralama" Sort Buttons */}
              <div
                role="group"
                aria-label="Defterim sıralama seçenekleri"
                className="flex items-center gap-1.5 w-full sm:w-auto"
              >
                <button
                  type="button"
                  aria-pressed={sortOption === 'recent'}
                  onClick={() => setSortOption('recent')}
                  style={
                    sortOption === 'recent'
                      ? { backgroundColor: '#16a34a', color: '#ffffff' }
                      : undefined
                  }
                  className={`flex-1 sm:flex-none px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    sortOption === 'recent'
                      ? 'legacy-btn-green bg-[#16a34a] text-[#ffffff] border-[#15803d] shadow-sm'
                      : 'bg-[#f8fafc] dark:bg-[#0f172a] text-[#475569] dark:text-[#cbd5e1] border-[#e2e8f0] dark:border-[#334155] hover:border-[#16a34a]'
                  }`}
                >
                  <Clock
                    width={14}
                    height={14}
                    fill="none"
                    stroke={sortOption === 'recent' ? '#ffffff' : 'currentColor'}
                    className="w-3.5 h-3.5 shrink-0"
                  />
                  <span>Son Eklenenler</span>
                </button>

                <button
                  type="button"
                  aria-pressed={sortOption === 'az'}
                  onClick={() => setSortOption('az')}
                  style={
                    sortOption === 'az'
                      ? { backgroundColor: '#16a34a', color: '#ffffff' }
                      : undefined
                  }
                  className={`flex-1 sm:flex-none px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    sortOption === 'az'
                      ? 'legacy-btn-green bg-[#16a34a] text-[#ffffff] border-[#15803d] shadow-sm'
                      : 'bg-[#f8fafc] dark:bg-[#0f172a] text-[#475569] dark:text-[#cbd5e1] border-[#e2e8f0] dark:border-[#334155] hover:border-[#16a34a]'
                  }`}
                >
                  <ArrowDownAZ
                    width={14}
                    height={14}
                    fill="none"
                    stroke={sortOption === 'az' ? '#ffffff' : 'currentColor'}
                    className="w-3.5 h-3.5 shrink-0"
                  />
                  <span>A-Z Sıralama</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Empty State */}
      {favoriteWords.length === 0 ? (
        <div className="p-8 sm:p-12 text-center rounded-3xl bg-[#ffffff] dark:bg-[#1e293b] border border-dashed border-[#cbd5e1] dark:border-[#334155] space-y-4">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-[#fff1f2] dark:bg-[#4c0519] border border-[#fecdd3] dark:border-[#881337] flex items-center justify-center text-[#f43f5e]">
            <Heart width={32} height={32} fill="#fda4af" stroke="#f43f5e" className="w-8 h-8" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-base sm:text-lg font-bold font-['Outfit'] text-[#0f172a] dark:text-[#f8fafc]">
              Defterim Henüz Boş
            </h3>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94a3b8] leading-relaxed">
              Henüz kelime eklemediniz. Kartlardaki kalp simgesine dokunarak kelimelerinizi buraya kaydedebilirsiniz.
            </p>
          </div>
          {onNavigateToDictionary && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onNavigateToDictionary}
                style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                className="legacy-btn-green inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-[#16a34a] hover:bg-[#15803d] text-[#ffffff] font-semibold text-xs shadow-sm transition-all cursor-pointer active:scale-95"
              >
                <BookOpen width={16} height={16} fill="none" stroke="#ffffff" className="w-4 h-4" />
                <span>Sözlüğe Git ve Kelime Ekle</span>
              </button>
            </div>
          )}
        </div>
      ) : filteredAndSortedWords.length === 0 ? (
        <div className="p-8 text-center rounded-3xl bg-[#ffffff] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] space-y-2">
          <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc]">
            Arama veya filtreye uygun kayıtlı kelime bulunamadı.
          </p>
          <button
            type="button"
            onClick={() => {
              setPosFilter('all');
              setSearchQuery('');
            }}
            className="text-xs font-bold text-[#e11d48] dark:text-[#fb7185] hover:underline cursor-pointer"
          >
            Tüm kaydedilenleri göster
          </button>
        </div>
      ) : (
        /* Saved Words List */
        <div className="grid grid-cols-1 gap-3.5">
          {filteredAndSortedWords.map((item) => {
            const isExpanded = expandedCardId === item.id;
            const isSpeakingWord = speakingId === `fav-word-${item.id}`;
            const isSpeakingEx = speakingId === `fav-ex-${item.id}`;
            const isOnlineOrGeneral = Boolean(item.isGeneralDict || item.isOnlineDict);
            const isPreposition = isPrepositionEntry(item);
            const displayMeaning = isPreposition
              ? getFirstPrepositionMeaning(item.trMeaning || item.meaning || '')
              : item.trMeaning;
            const hasRealExample = Boolean(
              !isPreposition &&
              !item.isGeneralDict &&
              item.enExample &&
              item.enExample.trim().length > 0 &&
              !item.enExample.includes('is used in English academic and general contexts')
            );
            const hasCollocations = Boolean(
              !isPreposition &&
              !isOnlineOrGeneral &&
              Array.isArray(item.collocations) &&
              item.collocations.length > 0 &&
              item.collocations.some((c) => typeof c === 'string' && c.trim().length > 0)
            );
            const hasTip = Boolean(
              !isPreposition &&
              !isOnlineOrGeneral &&
              item.academicNote &&
              item.academicNote.trim().length > 0
            );
            const hasExpandableDetails =
              hasRealExample ||
              hasTip ||
              hasCollocations ||
              (!isPreposition && !isOnlineOrGeneral && Boolean(onPracticeWord));

            return (
              <article
                key={item.id}
                className="bg-[#ffffff] dark:bg-[#1e293b] rounded-3xl p-5 border border-[#e2e8f0] dark:border-[#334155] hover:border-[#fb7185] dark:hover:border-[#fb7185] shadow-xs hover:shadow-md transition-all"
              >
                {/* Header Row: English Word, Audio, Badges, Heart Button */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xl sm:text-2xl font-bold font-['Outfit'] text-[#0f172a] dark:text-[#f8fafc] tracking-tight">
                        {item.word}
                      </h3>

                      {/* ENGLISH Word Audio Speaker */}
                      <button
                        type="button"
                        onClick={() => handleSpeakEnglish(item.word, `fav-word-${item.id}`)}
                        className={`p-1.5 rounded-xl text-[#64748b] hover:text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#1e1b4b] transition-colors ${
                          isSpeakingWord ? 'text-[#4f46e5] bg-[#eef2ff] dark:bg-[#1e1b4b] animate-pulse' : ''
                        }`}
                        title="İngilizce kelime telaffuzunu dinle"
                        aria-label={`İngilizce telaffuz: ${item.word}`}
                      >
                        <Volume2
                          width={20}
                          height={20}
                          fill="none"
                          stroke={isSpeakingWord ? '#4f46e5' : '#64748b'}
                          className="w-5 h-5"
                        />
                      </button>
                    </div>

                    {/* Badges */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {item.isOnlineDict ? (
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-lg bg-[#f0fdfa] dark:bg-[#042f2e] text-[#0f766e] dark:text-[#5eead4] border border-[#5eead4] dark:border-[#115e59]">
                          Çevrimiçi Sözlük 🌐
                        </span>
                      ) : item.isGeneralDict ? (
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-lg bg-[#f0f9ff] dark:bg-[#082f49] text-[#0369a1] dark:text-[#7dd3fc] border border-[#7dd3fc] dark:border-[#075985]">
                          Çevrimdışı Sözlük 📖
                        </span>
                      ) : (
                        <span
                          className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-lg tracking-wide ${getCefrBadgeClass(
                            item.cefrLevel
                          )}`}
                        >
                          {item.cefrLevel}
                        </span>
                      )}

                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-lg ${getPosBadgeClass(
                          item.partOfSpeech
                        )}`}
                      >
                        {item.posLabel || getPosTurkishLabel(item.partOfSpeech)}
                      </span>
                    </div>

                    {/* Verb Conjugation (V1 / V2 / V3 or Regular) */}
                    {!isOnlineOrGeneral && (
                      <VerbConjugationBadge
                        word={item.word}
                        type={item.type}
                        partOfSpeech={item.partOfSpeech}
                        className="pt-0.5"
                      />
                    )}
                  </div>

                  {/* Heart Icon Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(item.id);
                    }}
                    className="w-10 h-10 flex items-center justify-center shrink-0 p-0 rounded-xl hover:bg-[#fff1f2] dark:hover:bg-[#4c0519] transition-transform active:scale-110 cursor-pointer"
                    title="Defterimden çıkar"
                    aria-label="Defterimden çıkar"
                  >
                    <Heart
                      width={24}
                      height={24}
                      viewBox="0 0 24 24"
                      strokeWidth={2}
                      fill="#dc2626"
                      stroke="#dc2626"
                      className="w-6 h-6 shrink-0"
                    />
                  </button>
                </div>

                {/* Turkish Meaning - Tap to Expand in place when details exist */}
                <div
                  onClick={() => {
                    if (hasExpandableDetails) setExpandedCardId(isExpanded ? null : item.id);
                  }}
                  className={`mt-3.5 pt-3 border-t border-[#f1f5f9] dark:border-[#334155] flex items-center justify-between gap-2 ${
                    hasExpandableDetails ? 'cursor-pointer hover:opacity-90' : ''
                  }`}
                >
                  <p className="text-base sm:text-lg font-bold text-[#0f172a] dark:text-[#f8fafc]">
                    {displayMeaning}
                  </p>
                  {hasExpandableDetails && (
                    <button
                      type="button"
                      className="text-xs font-semibold text-[#475569] hover:text-[#16a34a] dark:text-[#94a3b8] dark:hover:text-[#34d399] flex items-center gap-1 shrink-0"
                    >
                      <span>{isExpanded ? 'Gizle' : 'Detaylar'}</span>
                      {isExpanded ? (
                        <ChevronUp width={16} height={16} fill="none" stroke="#64748b" className="w-4 h-4" />
                      ) : (
                        <ChevronDown width={16} height={16} fill="none" stroke="#64748b" className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>

                {/* In-Place Expanded Details Drawer */}
                {isExpanded && hasExpandableDetails && (
                  <div
                    data-swipe-lock="true"
                    className="mt-3.5 pt-3 border-t border-dashed border-[#e2e8f0] dark:border-[#334155] space-y-3 animate-in fade-in duration-150"
                  >
                    {/* Example Sentence with Audio */}
                    {hasRealExample && (
                      <div className="bg-[#f8fafc] dark:bg-[#0f172a] rounded-2xl p-4 border border-[#e2e8f0] dark:border-[#334155] space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc] leading-relaxed">
                            &quot;{item.enExample}&quot;
                          </p>
                          <button
                            type="button"
                            onClick={() => handleSpeakEnglish(item.enExample, `fav-ex-${item.id}`)}
                            className={`p-1.5 shrink-0 rounded-xl text-[#475569] hover:text-[#16a34a] hover:bg-[#ecfdf5] dark:hover:bg-[#334155] transition-colors ${
                              isSpeakingEx ? 'text-[#16a34a] animate-pulse' : ''
                            }`}
                            title="İngilizce örnek cümleyi dinle"
                          >
                            <Volume2
                              width={16}
                              height={16}
                              fill="none"
                              stroke={isSpeakingEx ? '#16a34a' : '#64748b'}
                              className="w-4 h-4"
                            />
                          </button>
                        </div>
                        {item.trExample && item.trExample.trim().length > 0 && (
                          <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94a3b8] italic">
                            &quot;{item.trExample}&quot;
                          </p>
                        )}
                      </div>
                    )}

                    {/* Academic Exam Tip */}
                    {hasTip && (
                      <div className="flex items-start gap-2.5 text-xs bg-[#fffbeb] dark:bg-[#451a03] p-3.5 rounded-2xl border border-[#fde68a] dark:border-[#92400e] text-[#451a03] dark:text-[#fef3c7]">
                        <Sparkles width={16} height={16} fill="none" stroke="#d97706" className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                          <strong className="font-bold block mb-0.5 text-[#451a03] dark:text-[#fde68a]">
                            Hazırlık Sınavı İpucu:
                          </strong>
                          <span className="leading-relaxed">{item.academicNote}</span>
                        </div>
                      </div>
                    )}

                    {/* Collocations */}
                    {hasCollocations && item.collocations && (
                      <div className="text-xs">
                        <span className="font-bold text-[#0f172a] dark:text-[#f8fafc] block mb-1.5">
                          Sık Kullanılan Birlikte Kullanımlar (Collocations):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {item.collocations.filter(Boolean).map((col, idx) => (
                            <span
                              key={idx}
                              className="bg-[#ffffff] dark:bg-[#0f172a] px-2.5 py-1 rounded-xl border border-[#e2e8f0] dark:border-[#334155] text-[#0f172a] dark:text-[#f8fafc] font-mono text-[11px]"
                            >
                              {col}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Pronunciation Practice Action */}
                    {!isOnlineOrGeneral && onPracticeWord && (
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => onPracticeWord(item)}
                          className="text-xs font-bold text-[#4f46e5] dark:text-[#818cf8] hover:underline flex items-center gap-1.5 cursor-pointer"
                        >
                          <Mic width={14} height={14} fill="none" stroke="#4f46e5" className="w-3.5 h-3.5" />
                          <span>Telaffuz Testi Yap</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
