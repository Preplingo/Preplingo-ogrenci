import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  X,
  Volume2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  BookOpen,
  Mic,
  Filter,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Globe,
  Loader2,
  WifiOff,
  Heart,
  Flag,
} from 'lucide-react';
import { WordEntry, CefrFilter, PosFilter, WordStatus } from '../types';
import {
  fastMatchEnglishWord,
  getWordSearchIndex,
  normalizeForSearch,
  splitNormalizedTokens,
  matchesWordStartOrBoundary,
  toTurkishLower,
  toEnglishLookupLower,
  hasTurkishSpecificChar,
  evaluateTurkishSenseMatch,
  groupAndSortTrToEnMatches,
  SearchDirection,
  TrToEnMatch,
  TrToEnGroup,
} from '../utils/turkishSearch';
import { speakText } from '../utils/textToSpeech';
import { getCefrBadgeClass, getPosBadgeClass, getPosTurkishLabel } from '../utils/themeBadges';
import { VerbConjugationBadge } from '../utils/verbConjugation';
import {
  generalDictionary,
  createGeneralWordEntry,
  searchGeneralDictionaryEnToTr,
  searchGeneralDictionaryTrToEn,
  hasGeneralDictEnPrefix,
  hasGeneralDictTrExact,
  hasGeneralDictTrPrefix,
  hasExactOutsideParenTurkishPiece,
  findExactInGeneralDictionary,
  ensureGeneralDictionaryLoaded,
  getSecondaryPosMeaningsForPrepWord,
} from '../data/generalDictionaryLoader';
import { lookupOnlineDictionary, getCachedOnlineWord } from '../utils/onlineDictionary';
import { compareWordsAlphabetically } from '../data/initialWords';
import { findDidYouMeanSuggestions } from '../utils/fuzzySuggestions';
import { registerBackOverlayHandler, notifyOverlayOpened } from '../utils/backButtonGuard';
import { DailyDictionaryCards } from './DailyDictionaryCards';
import { ErrorReportModal, ErrorReportTarget } from './ErrorReportModal';

type SuggestionItem =
  | { mode: 'en-tr'; rowKey: string; entry: WordEntry }
  | { mode: 'tr-en'; rowKey: string; entry: WordEntry; matchedSense: string; group: TrToEnGroup };

const getWordTierRank = (entry: WordEntry): number => {
  if (!entry.isGeneralDict && !entry.isOnlineDict) return 0; // Tier 1: Prep / Academic pool
  if (entry.isGeneralDict) return 1; // Tier 2: Offline 85k+ general dictionary
  return 2; // Tier 3: Online fallback
};

/**
 * Deduplicates entries by normalized English headword (`word.trim().toLowerCase()`),
 * strictly preserving Tier-1 (Prep / Academic) entries over Tier-2 / Tier-3 collisions.
 */
const deduplicateByEnglishWord = (entries: WordEntry[]): WordEntry[] => {
  const byEnKey = new Map<string, WordEntry>();
  for (let i = 0; i < entries.length; i++) {
    const item = entries[i];
    const key = toEnglishLookupLower((item.word || '').trim());
    if (!key) continue;
    const existing = byEnKey.get(key);
    if (!existing) {
      byEnKey.set(key, item);
    } else if (getWordTierRank(item) < getWordTierRank(existing)) {
      byEnKey.set(key, item);
    }
  }
  return Array.from(byEnKey.values());
};

const matchesPartOfSpeechFilter = (item: WordEntry, filter: PosFilter): boolean => {
  if (filter === 'all') return true;
  const pos = item.partOfSpeech;
  const type = item.type;
  if (pos === filter || type === filter) return true;
  if (filter === 'adjective') return pos === 'adj' || type === 'adj';
  if (filter === 'adverb') return pos === 'adv' || type === 'adv';
  return false;
};

const getSearchMatchPriority = (
  item: WordEntry,
  queryEnLower: string,
  normQuery: string,
  queryTokens: string[]
): number => {
  const index = getWordSearchIndex(item);
  const wordTrimmedLower = toEnglishLookupLower(item.word.trim());

  // 1. Exact English word match
  if (wordTrimmedLower === queryEnLower) return 100;
  // 2. Normalized exact English word match
  if (normQuery && index.wordNorm === normQuery) return 95;
  // 3. English word starts with query
  if (wordTrimmedLower.startsWith(queryEnLower)) return 80;
  // 4. Normalized English word starts with normalized query
  if (normQuery && index.wordNorm.startsWith(normQuery)) return 75;
  // 5. English word-boundary token starts with query
  if (normQuery && matchesWordStartOrBoundary(index.wordNorm, index.wordTokens, normQuery, queryTokens)) {
    return 70;
  }
  return 0;
};

const renderAcademicNoteContent = (note: string | undefined, textColorClass: string) => {
  if (!note) return null;
  if (!note.includes('•')) {
    return <span className={`leading-relaxed ${textColorClass}`}>{note}</span>;
  }
  const items = note
    .split('•')
    .map((part) => part.trim())
    .filter(Boolean);
  if (items.length === 0) {
    return <span className={`leading-relaxed ${textColorClass}`}>{note}</span>;
  }
  return (
    <ul className="space-y-1.5 mt-1">
      {items.map((line, lineIdx) => (
        <li
          key={lineIdx}
          className={`flex items-start gap-1.5 leading-relaxed ${textColorClass}`}
        >
          <span className="shrink-0 font-bold" aria-hidden="true">
            •
          </span>
          <span>{line}</span>
        </li>
      ))}
    </ul>
  );
};

const EN_TR_HOMOGRAPHS = new Set([
  'in', 'on', 'at', 'as', 'but', 'bar', 'of',
  'ad', 'an', 'ant', 'ark', 'art', 'bale', 'bank', 'bay', 'bin', 'bit', 'boy', 'cam', 'can', 'cop', 'dam', 'din', 'dip', 'don', 'fail', 'far', 'fare', 'file', 'fire', 'gel', 'had', 'hale', 'ham', 'has', 'hat', 'her', 'his', 'hop', 'it', 'kale', 'karma', 'kin', 'mama', 'mat', 'meal', 'men', 'mine', 'moral', 'nadir', 'net', 'nice', 'not', 'ok', 'papa', 'pare', 'pasta', 'pay', 'post', 'pot', 'put', 'ram', 'ray', 'rest', 'roman', 'rot', 'salt', 'sap', 'sat', 'set', 'site', 'size', 'sofa', 'son', 'soy', 'sure', 'tan', 'tar', 'ten', 'tip', 'tire', 'ton', 'top', 'toy', 'us', 'yap', 'yay',
]);

interface ManualHomographEntry {
  tr: string;
  en: string;
  pos: string;
  partOfSpeech: WordEntry['partOfSpeech'];
  note: string;
}

const MANUAL_EN_TR_HOMOGRAPH_ENTRIES: Record<string, ManualHomographEntry> = {
  pare: {
    tr: 'pare',
    en: 'piece, part, portion',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'parça, bölüm, adet',
  },
  sat: {
    tr: 'sat',
    en: 'sell! (imperative)',
    pos: 'fiil',
    partOfSpeech: 'verb',
    note: 'satmak fiilinin emir kipi',
  },
  sofa: {
    tr: 'sofa',
    en: 'hall, vestibule, landing',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'odaların açıldığı orta alan, antre',
  },
  tar: {
    tr: 'tar',
    en: 'tar (string instrument)',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'uzun saplı telli halk çalgısı',
  },
  hop: {
    tr: 'hop',
    en: 'whoa!, hey!, hold on!',
    pos: 'ünlem',
    partOfSpeech: 'noun',
    note: 'uyarı veya ani hareket ünlemi',
  },
  nice: {
    tr: 'nice',
    en: 'many, numerous, so many',
    pos: 'sıfat',
    partOfSpeech: 'adjective',
    note: 'pek çok, birçok',
  },
  men: {
    tr: 'men',
    en: 'ban, prohibition, forbidding',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'yasaklama, engelleme (men etmek)',
  },
  rot: {
    tr: 'rot',
    en: 'tie rod, steering rod, linkage rod',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'yönlendirme / bağlantı çubuğu (mekanik)',
  },
  ray: {
    tr: 'ray',
    en: 'rail, track, slide rail',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'demir yolu çubuğu, kızak',
  },
  at: {
    tr: 'at',
    en: 'horse; throw! (imperative)',
    pos: 'isim / fiil',
    partOfSpeech: 'noun',
    note: 'binek hayvanı; atmak fiilinin emir kipi',
  },
  son: {
    tr: 'son',
    en: 'end, finish, final, last',
    pos: 'isim / sıfat',
    partOfSpeech: 'noun',
    note: 'bitim, nihayet, en sondaki',
  },
  it: {
    tr: 'it',
    en: 'dog (colloquial); push! (imperative)',
    pos: 'isim / fiil',
    partOfSpeech: 'noun',
    note: 'köpek (halk dili); itmek fiilinin emir kipi',
  },
  can: {
    tr: 'can',
    en: 'life, soul, spirit; dear friend',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'yaşam, hayat, ruh',
  },
  bin: {
    tr: 'bin',
    en: 'thousand (1,000); get on!, ride!',
    pos: 'sayı / fiil',
    partOfSpeech: 'noun',
    note: '1000 sayısı; binmek fiilinin emir kipi',
  },
  on: {
    tr: 'on',
    en: 'ten (10)',
    pos: 'sayı',
    partOfSpeech: 'noun',
    note: '10 sayısı',
  },
  but: {
    tr: 'but',
    en: 'thigh; leg, drumstick (of meat)',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'uyluk; tavuk/kuzu budu',
  },
  pot: {
    tr: 'pot',
    en: 'blunder, faux pas; crease, fold (in clothes)',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'gaf (pot kırmak); kumaş kırışığı/şişkinliği',
  },
  an: {
    tr: 'an',
    en: 'moment, instant',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'kısa zaman dilimi, lahza',
  },
  art: {
    tr: 'art',
    en: 'back, rear, behind',
    pos: 'isim / sıfat',
    partOfSpeech: 'noun',
    note: 'arka taraf, geri, peş',
  },
  has: {
    tr: 'has',
    en: 'pure, genuine; specific (to), unique (to)',
    pos: 'sıfat',
    partOfSpeech: 'adjective',
    note: 'katıksız, saf, özgü, halis',
  },
  put: {
    tr: 'put',
    en: 'idol',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'tapılan heykel veya nesne',
  },
  ram: {
    tr: 'ram',
    en: 'submissive, obedient (ram olmak: to submit)',
    pos: 'sıfat',
    partOfSpeech: 'adjective',
    note: 'boyun eğen, itaatkâr',
  },
  size: {
    tr: 'size',
    en: 'to you, for you (plural / polite)',
    pos: 'zamir',
    partOfSpeech: 'noun',
    note: "'siz' zamirinin yönelme hâli (siz + -e)",
  },
  tip: {
    tr: 'tip',
    en: 'type, kind, model; look, appearance',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'tür, çeşit, biçim; dış görünüş',
  },
  us: {
    tr: 'us',
    en: 'mind, intellect, reason',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'akıl, zihin, sağduyu',
  },
  site: {
    tr: 'site',
    en: 'website; residential complex, housing estate',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'internet sitesi; konut/iş yeri sitesi',
  },
  gel: {
    tr: 'gel',
    en: 'come! (imperative)',
    pos: 'fiil',
    partOfSpeech: 'verb',
    note: 'gelmek fiilinin emir kipi',
  },
  yap: {
    tr: 'yap',
    en: 'do!, make! (imperative)',
    pos: 'fiil',
    partOfSpeech: 'verb',
    note: 'yapmak fiilinin emir kipi',
  },
  rest: {
    tr: 'rest',
    en: 'all-in, final stand; showdown (rest çekmek)',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'blöf veya kesin tavır koyma (rest çekmek)',
  },
  of: {
    tr: 'of',
    en: 'oh!, ugh!, phew!',
    pos: 'ünlem',
    partOfSpeech: 'noun',
    note: 'bıkkınlık, yorgunluk, hayret veya rahatlama ünlemi',
  },
  not: {
    tr: 'not',
    en: 'note, memo; grade, mark',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'kısa yazılı bilgi; sınav veya ders notu',
  },
  sap: {
    tr: 'sap',
    en: 'handle, grip; stalk, stem',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'alet veya fincan tutma yeri; bitki sapı',
  },
  set: {
    tr: 'set',
    en: 'barrier, dam, embankment; set (in sports)',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'engel, bent, toprak set; maç veya oyun bölümü',
  },
  post: {
    tr: 'post',
    en: 'hide, pelt, sheepskin, animal skin',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'posteki, tabaklanmış hayvan derisi',
  },
  bar: {
    tr: 'bar',
    en: 'bar, pub, tavern; bar (pressure unit)',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'içkili eğlence mekânı; basınç birimi',
  },
  bay: {
    tr: 'bay',
    en: 'Mr., sir, gentleman',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'erkekler için saygı ve hitap sözü',
  },
  dip: {
    tr: 'dip',
    en: 'bottom, base, lowest part, depth',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'bir şeyin en alt veya en derin yeri',
  },
  file: {
    tr: 'file',
    en: 'net, mesh, mesh bag, hairnet',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'ağ örgü, file çanta, saç filesi',
  },
  fire: {
    tr: 'fire',
    en: 'loss, wastage, shrinkage, deficit',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'eksilme, kayıp, zayiat (fire vermek)',
  },
  hat: {
    tr: 'hat',
    en: 'line, route, transit line; phone line',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'çizgi, yol güzergâhı, telefon veya iletişim hattı',
  },
  karma: {
    tr: 'karma',
    en: 'mixed, co-educational, composite; compilation',
    pos: 'sıfat / isim',
    partOfSpeech: 'adjective',
    note: 'karışık, kız-erkek birlikte; seçme eserler',
  },
  mama: {
    tr: 'mama',
    en: 'baby food; pet food',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'bebek yiyeceği; kedi veya köpek yemi',
  },
  nadir: {
    tr: 'nadir',
    en: 'rare, uncommon, scarce; rarely',
    pos: 'sıfat / zarf',
    partOfSpeech: 'adjective',
    note: 'az bulunan, seyrek rastlanan',
  },
  toy: {
    tr: 'toy',
    en: 'inexperienced, naive, immature, green',
    pos: 'sıfat',
    partOfSpeech: 'adjective',
    note: 'acemi, tecrübesiz, olgunlaşmamış',
  },
  tan: {
    tr: 'tan',
    en: 'dawn, daybreak',
    pos: 'isim',
    partOfSpeech: 'noun',
    note: 'şafak vakti, gün ağarması (tan yeri)',
  },
};

// Turkish-safe word character check (avoids JS \b which breaks on Turkish letters ç, ğ, ı, ö, ş, ü)
const TR_WORD_CHAR_RE = /[a-z0-9çğıöşüâîû]/;

const isTurkishStandaloneSenseMatch = (senseText: string, queryLowerTr: string): boolean => {
  if (!senseText || !queryLowerTr) return false;
  const parts = senseText.toLocaleLowerCase('tr-TR').split(/[,;/]+/);
  for (let i = 0; i < parts.length; i++) {
    const cleaned = parts[i]
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[.!?"\u201c\u201d\u2018\u2019:]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned === queryLowerTr) {
      return true;
    }
  }
  return false;
};

const hasTurkishWholeWordMatch = (senseText: string, queryLowerTr: string): boolean => {
  if (!senseText || !queryLowerTr) return false;
  const senseLower = senseText.toLocaleLowerCase('tr-TR');
  let fromIndex = 0;
  while (fromIndex <= senseLower.length - queryLowerTr.length) {
    const idx = senseLower.indexOf(queryLowerTr, fromIndex);
    if (idx === -1) return false;
    const beforeChar = idx > 0 ? senseLower[idx - 1] : '';
    const afterIdx = idx + queryLowerTr.length;
    const afterChar = afterIdx < senseLower.length ? senseLower[afterIdx] : '';
    const leftOk = idx === 0 || (!TR_WORD_CHAR_RE.test(beforeChar) && beforeChar !== '-');
    const rightOk =
      afterIdx === senseLower.length || (!TR_WORD_CHAR_RE.test(afterChar) && afterChar !== '-');
    if (leftOk && rightOk) {
      return true;
    }
    fromIndex = idx + 1;
  }
  return false;
};

interface DictionaryViewProps {
  words: WordEntry[];
  favoriteIds?: Set<string>;
  favoriteWordsLower?: Set<string>;
  darkMode?: boolean;
  onToggleFavorite: (id: string, wordEntry?: WordEntry) => void;
  onUpdateStatus?: (id: string, status: WordStatus) => void;
  onPracticeWord?: (word: WordEntry) => void;
}

export const DictionaryView: React.FC<DictionaryViewProps> = ({
  words,
  favoriteIds,
  favoriteWordsLower,
  darkMode,
  onToggleFavorite,
  onPracticeWord,
}) => {
  // Track async load state & version of external offline dictionary (Cache API / GitHub Raw / local fallback)
  const [isGeneralDictLoaded, setIsGeneralDictLoaded] = useState(() => generalDictionary.getIsLoaded());
  const [generalDictVersion, setGeneralDictVersion] = useState(() =>
    generalDictionary.getIsLoaded() ? generalDictionary.getAllEntries().length + 1 : 0
  );

  useEffect(() => {
    const syncState = () => {
      if (generalDictionary.getIsLoaded()) {
        setIsGeneralDictLoaded(true);
        setGeneralDictVersion(generalDictionary.getAllEntries().length + 1);
      }
    };
    const unsubscribe = generalDictionary.subscribe(syncState);
    syncState();
    return unsubscribe;
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [manualDirection, setManualDirection] = useState<SearchDirection | null>(null);
  const [isHomographTrMode, setIsHomographTrMode] = useState(false);
  const [cefrFilter, setCefrFilter] = useState<CefrFilter>('Tümü');
  const [posFilter, setPosFilter] = useState<PosFilter>('all');
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);
  const [selectedGroupEntryId, setSelectedGroupEntryId] = useState<string | null>(null);
  const [focusedSelection, setFocusedSelection] = useState<
    | { mode: 'prep-single'; entry: WordEntry }
    | { mode: 'en-tr-single'; entry: WordEntry }
    | { mode: 'tr-en-single'; group: TrToEnGroup }
    | null
  >(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [errorReportTarget, setErrorReportTarget] = useState<ErrorReportTarget | null>(null);

  // Tier 3 Online Dictionary Fallback states
  const [onlineResults, setOnlineResults] = useState<WordEntry[]>([]);
  const [isOnlineLoading, setIsOnlineLoading] = useState(false);
  const [onlineErrorReason, setOnlineErrorReason] = useState<'offline' | 'not_found' | 'network_error' | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [searchSubmitCount, setSearchSubmitCount] = useState(0);
  const forceImmediateRef = useRef(false);

  // Progressive batch rendering for scaling smoothly to 1000+ words
  const [visibleBatchCount, setVisibleBatchCount] = useState(30);
  const [visibleOfflineBatchCount, setVisibleOfflineBatchCount] = useState(30);

  // Autocomplete dropdown & keyboard friendly states
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState<number>(-1);
  const [highlightedWordId, setHighlightedWordId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchFormRef = useRef<HTMLFormElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const focusScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isActivelyTypingRef = useRef(false);
  const hasCommittedSelectionRef = useRef(false);

  // Isolated search-bar voice recognition states & refs (zero sharing with SpeakingPractice)
  const [isSearchListening, setIsSearchListening] = useState(false);
  const [voiceSearchLang, setVoiceSearchLang] = useState<'EN' | 'TR'>('EN');
  const [searchVoicePhase, setSearchVoicePhase] = useState<'idle' | 'en' | 'tr' | 'tr-fallback'>('idle');
  const [searchVoiceNotice, setSearchVoiceNotice] = useState<string | null>(null);
  const userSelectedVoiceLangRef = useRef<'EN' | 'TR'>('EN');
  const searchRecognitionRef = useRef<any>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchCancelledRef = useRef(false);
  const searchVoiceFallbackUsedRef = useRef(false);
  const searchVoiceNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchVoiceSessionIdRef = useRef(0);

  const restoreDefaultVoiceLangIfNotManual = () => {
    setVoiceSearchLang(userSelectedVoiceLangRef.current);
  };

  const handleToggleVoiceLang = () => {
    const nextLang: 'EN' | 'TR' = voiceSearchLang === 'EN' ? 'TR' : 'EN';
    userSelectedVoiceLangRef.current = nextLang;
    setVoiceSearchLang(nextLang);
  };

  const clearSearchVoiceTimeout = () => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = null;
    }
    if (searchRetryTimerRef.current) {
      clearTimeout(searchRetryTimerRef.current);
      searchRetryTimerRef.current = null;
    }
  };

  const showSearchVoiceNotice = (message: string) => {
    if (searchVoiceNoticeTimerRef.current) {
      clearTimeout(searchVoiceNoticeTimerRef.current);
    }
    setSearchVoiceNotice(message);
    searchVoiceNoticeTimerRef.current = setTimeout(() => {
      setSearchVoiceNotice(null);
      searchVoiceNoticeTimerRef.current = null;
    }, 4000);
  };

  const cancelSearchVoiceListening = () => {
    searchCancelledRef.current = true;
    clearSearchVoiceTimeout();
    searchVoiceSessionIdRef.current += 1;
    if (searchRecognitionRef.current) {
      try {
        searchRecognitionRef.current.onstart = null;
        searchRecognitionRef.current.onresult = null;
        searchRecognitionRef.current.onerror = null;
        searchRecognitionRef.current.onend = null;
        searchRecognitionRef.current.abort();
      } catch {
        // ignore abort error
      }
      searchRecognitionRef.current = null;
    }
    setIsSearchListening(false);
    setSearchVoicePhase('idle');
    restoreDefaultVoiceLangIfNotManual();
  };

  useEffect(() => {
    return () => {
      if (focusScrollTimerRef.current) {
        clearTimeout(focusScrollTimerRef.current);
      }
      if (searchVoiceNoticeTimerRef.current) {
        clearTimeout(searchVoiceNoticeTimerRef.current);
        searchVoiceNoticeTimerRef.current = null;
      }
      cancelSearchVoiceListening();
    };
  }, []);

  // Layer 1 Back Button support: close open live autocomplete pop-up, single focused word, or expanded word detail card
  const overlayStateRef = useRef({
    showSuggestions,
    expandedCardId,
    hasFocusedSelection: focusedSelection !== null,
  });
  overlayStateRef.current = {
    showSuggestions,
    expandedCardId,
    hasFocusedSelection: focusedSelection !== null,
  };

  useEffect(() => {
    const unregisterDetail = registerBackOverlayHandler('dictionary-word-detail', 30, () => {
      if (overlayStateRef.current.hasFocusedSelection) {
        setFocusedSelection(null);
        setExpandedCardId(null);
        setSelectedGroupEntryId(null);
        return true;
      }
      if (overlayStateRef.current.expandedCardId) {
        setExpandedCardId(null);
        setSelectedGroupEntryId(null);
        return true;
      }
      return false;
    });

    const unregisterSuggestions = registerBackOverlayHandler(
      'dictionary-search-suggestions',
      10,
      () => {
        if (overlayStateRef.current.showSuggestions) {
          setShowSuggestions(false);
          setIsInputFocused(false);
          setActiveSuggestionIndex(-1);
          inputRef.current?.blur();
          return true;
        }
        return false;
      }
    );

    return () => {
      unregisterDetail();
      unregisterSuggestions();
    };
  }, []);

  useEffect(() => {
    if (showSuggestions || expandedCardId || focusedSelection !== null) {
      notifyOverlayOpened();
    }
  }, [showSuggestions, expandedCardId, focusedSelection]);

  const alignSearchBoxForMobileKeyboard = () => {
    const scrollNow = () => {
      const target = searchFormRef.current;
      if (!target) return;
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    scrollNow();
    if (focusScrollTimerRef.current) {
      clearTimeout(focusScrollTimerRef.current);
    }
    focusScrollTimerRef.current = setTimeout(() => {
      if (document.activeElement === inputRef.current) {
        scrollNow();
      }
    }, 240);
  };

  // Track live browser online/offline state
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Reset pagination batch count when search or filters change
  useEffect(() => {
    setVisibleBatchCount(30);
    setVisibleOfflineBatchCount(30);
  }, [searchQuery, cefrFilter, posFilter]);

  // Authoritative lookup map & Set of all Tier-1 Prep Cards words (strict zero-collision & Defterim save priority)
  const tier1ByLowerMap = useMemo(() => {
    const map = new Map<string, WordEntry>();
    for (let i = 0; i < words.length; i++) {
      const entry = words[i];
      if (entry.isGeneralDict || entry.isOnlineDict) continue;
      const lower = toEnglishLookupLower(entry.word.trim());
      if (!lower) continue;
      const existing = map.get(lower);
      if (!existing || getWordTierRank(entry) < getWordTierRank(existing)) {
        map.set(lower, entry);
      }
    }
    return map;
  }, [words]);

  // Strict en-US lowercased Set of Tier-1 English headwords for exact cross-tier deduplication
  const tier1EnLowerSet = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < words.length; i++) {
      const entry = words[i];
      if (entry.isGeneralDict || entry.isOnlineDict) continue;
      const lower = entry.word.trim().toLocaleLowerCase('en-US');
      if (lower) set.add(lower);
    }
    return set;
  }, [words]);

  // Rule 5: Saving a deduplicated word to "Defterim" always saves the rich Tier-1 entry when available
  const handleSaveToDefterim = (canonicalId: string, entry: WordEntry) => {
    const lower = toEnglishLookupLower(entry.word.trim());
    const richTier1 = lower ? tier1ByLowerMap.get(lower) : undefined;
    if (richTier1) {
      onToggleFavorite(richTier1.id, richTier1);
      return;
    }
    onToggleFavorite(canonicalId, entry);
  };

  // Automatic search direction detection with exact-match-before-prefix priority:
  //  (1) Turkish-specific char (ğ, ü, ş, ı, ö, ç, İ) -> TR->EN
  //  (2) Exact English headword match (en-US lowercase) across Tier 1 & Tier 2 (incl. EN_TR_HOMOGRAPHS) -> EN->TR
  //  (3) Exact Turkish meaning piece (outside-parentheses ','/';' split, length >= 2) across Tier 1 then Tier 2 -> TR->EN
  //      (ensures words like "et" -> "meat" resolve to TR->EN before English startsWith checks like "ethical")
  //  (4) Prefix / fallback checks: Tier 1 EN startsWith -> Tier 1 TR startsWith -> Tier 2 EN startsWith -> Tier 2 TR startsWith
  const autoDirection: SearchDirection = useMemo(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return 'en-tr';

    // (1) Turkish-specific characters immediately switch to TR->EN
    if (hasTurkishSpecificChar(trimmed)) {
      return 'tr-en';
    }

    const enLower = trimmed.toLocaleLowerCase('en-US');
    const normQuery = normalizeForSearch(trimmed);
    const trLower = trimmed.toLocaleLowerCase('tr-TR');

    // (2a) Homograph exact match -> EN->TR (warning strip stays active)
    if (EN_TR_HOMOGRAPHS.has(trLower)) {
      return 'en-tr';
    }

    // (2b) Tier 1 exact EN headword match -> EN->TR
    if (tier1EnLowerSet.has(enLower)) {
      return 'en-tr';
    }
    for (let i = 0; i < words.length; i++) {
      const entry = words[i];
      if (entry.isGeneralDict || entry.isOnlineDict) continue;
      const idx = getWordSearchIndex(entry);
      if (
        entry.word.trim().toLocaleLowerCase('en-US') === enLower ||
        (normQuery && idx.wordNorm === normQuery)
      ) {
        return 'en-tr';
      }
    }

    // (2c) Tier 2 (sozluk.json) exact EN headword match -> EN->TR
    if (isGeneralDictLoaded && findExactInGeneralDictionary(enLower)) {
      return 'en-tr';
    }

    // (3) NEW: Exact Turkish meaning piece BEFORE any EN startsWith prefix checks (ONLY if length >= 2)
    if (trimmed.length >= 2) {
      for (let i = 0; i < words.length; i++) {
        const entry = words[i];
        if (entry.isGeneralDict || entry.isOnlineDict) continue;
        const rawMeaning = entry.trMeaning || entry.meaning || '';
        if (rawMeaning.includes('(')) {
          if (hasExactOutsideParenTurkishPiece(rawMeaning.toLocaleLowerCase('tr-TR'), trLower)) {
            return 'tr-en';
          }
        } else {
          const idx = getWordSearchIndex(entry);
          for (let s = 0; s < idx.meaningSenses.length; s++) {
            if (idx.meaningSenses[s].lower === trLower) {
              return 'tr-en';
            }
          }
        }
      }

      if (isGeneralDictLoaded && hasGeneralDictTrExact(trimmed, tier1EnLowerSet)) {
        return 'tr-en';
      }
    }

    // (4) Prefix & fallback checks
    // Tier 1 EN startsWith -> EN->TR
    for (let i = 0; i < words.length; i++) {
      const entry = words[i];
      if (entry.isGeneralDict || entry.isOnlineDict) continue;
      const idx = getWordSearchIndex(entry);
      if (
        entry.word.trim().toLocaleLowerCase('en-US').startsWith(enLower) ||
        (normQuery && idx.wordNorm.startsWith(normQuery))
      ) {
        return 'en-tr';
      }
    }

    // Tier 1 TR startsWith -> TR->EN
    for (let i = 0; i < words.length; i++) {
      const entry = words[i];
      if (entry.isGeneralDict || entry.isOnlineDict) continue;
      const idx = getWordSearchIndex(entry);
      for (let s = 0; s < idx.meaningSenses.length; s++) {
        if (idx.meaningSenses[s].lower.startsWith(trLower)) {
          return 'tr-en';
        }
      }
    }

    // Tier 2 EN startsWith -> EN->TR
    if (hasGeneralDictEnPrefix(enLower, tier1EnLowerSet)) {
      return 'en-tr';
    }

    // Tier 2 TR startsWith -> TR->EN
    if (hasGeneralDictTrPrefix(trimmed, tier1EnLowerSet)) {
      return 'tr-en';
    }

    return 'en-tr';
  }, [searchQuery, words, tier1EnLowerSet, isGeneralDictLoaded, generalDictVersion]);

  const effectiveDirection: SearchDirection = manualDirection ?? autoDirection;

  // Reset homograph TR override cleanly whenever query changes or manualDirection leaves tr-en
  useEffect(() => {
    setIsHomographTrMode(false);
  }, [searchQuery]);

  useEffect(() => {
    if (manualDirection !== 'tr-en' && isHomographTrMode) {
      setIsHomographTrMode(false);
    }
  }, [manualDirection, isHomographTrMode]);

  // Exact standalone + whole-word/phrase Turkish matches for EN/TR homographs
  // Strictly eliminates partial startsWith collisions (e.g. "in->inceltmek", "at->atfetmek", "rest->restoran"):
  //   (a) Standalone exact Turkish sense matches (sozluk.json + Tier-1 exact single-sense tokens only)
  //   (b) If none exist, independent whole-word/phrase matches inside sozluk.json Turkish meanings
  const homographQueryTrimmed = searchQuery.trim();
  const homographQueryLower = homographQueryTrimmed.toLocaleLowerCase('tr-TR');
  const homographTrMatches = useMemo<TrToEnGroup[]>(() => {
    if (!homographQueryTrimmed || !EN_TR_HOMOGRAPHS.has(homographQueryLower)) {
      return [];
    }

    // (0) Check curated MANUAL_EN_TR_HOMOGRAPH_ENTRIES BEFORE Tier 1 & Tier 2 lookup
    const manualRecord = MANUAL_EN_TR_HOMOGRAPH_ENTRIES[homographQueryLower];
    if (manualRecord) {
      const manualWordEntry: WordEntry = {
        id: `homograph_tr_${homographQueryLower}`,
        word: manualRecord.en,
        partOfSpeech: manualRecord.partOfSpeech,
        posLabel: manualRecord.pos,
        cefrLevel: 'Genel',
        level: 'Genel',
        trMeaning: `${manualRecord.tr} (${manualRecord.note})`,
        meaning: `${manualRecord.tr} (${manualRecord.note})`,
        enExample: '',
        exampleEn: '',
        trExample: '',
        exampleTr: '',
        academicNote: manualRecord.note,
        isGeneralDict: true,
        isOnlineDict: false,
        isFavorite: false,
        status: 'calisiliyor',
      };
      return [
        {
          rowKey: `trgrp_manual_${homographQueryLower}`,
          matchedSense: manualRecord.tr,
          matchedSenseLower: homographQueryLower,
          tier: 1,
          isExactFirstWord: true,
          hasCoreWord: true,
          bestCefrRank: 0,
          bestSenseIndex: 0,
          entries: [manualWordEntry],
        },
      ];
    }

    const exactSenseHits: TrToEnMatch[] = [];
    const phraseSenseHits: TrToEnMatch[] = [];
    const seenExactEnWords = new Set<string>();
    const seenPhrasePairs = new Set<string>();

    // (a1) Tier-1 (dictionaryData.json): ONLY standalone exact Turkish sense token matches (zero startsWith/partial)
    for (let i = 0; i < words.length; i++) {
      const item = words[i];
      if (item.isGeneralDict || item.isOnlineDict) continue;
      if (!matchesPartOfSpeechFilter(item, posFilter)) continue;

      const idx = getWordSearchIndex(item);
      if (!idx.wordLower || seenExactEnWords.has(idx.wordLower)) continue;

      const totalSenses = idx.meaningSenses.length;
      for (let s = 0; s < totalSenses; s++) {
        const sense = idx.meaningSenses[s];
        if (!isTurkishStandaloneSenseMatch(sense.raw, homographQueryLower)) continue;

        seenExactEnWords.add(idx.wordLower);
        exactSenseHits.push({
          rowKey: `htr_t1_${item.id}_${s}`,
          entry: item,
          matchedSense: sense.raw,
          matchedSenseLower: sense.lower,
          tier: 1,
          isExactFirstWord: true,
          senseIndex: s,
          totalSenses,
        });
        break;
      }
    }

    // (a2 & b) Tier-2 (sozluk.json): full in-memory scan so phrase-only homographs
    // ("rest"->all-in, "ray"->rail, "men"->Banning, "rot"->Wheelwright, "gel"->gel gör ki, "yap"->kendin yap)
    // are never drowned out by startsWith prefix matches
    if (isGeneralDictLoaded) {
      const allOffline = generalDictionary.getAllEntries();
      for (let i = 0; i < allOffline.length; i++) {
        const indexed = allOffline[i];
        if (!indexed.tLower.includes(homographQueryLower)) continue;

        let wordEntry: WordEntry | null = null;
        const totalSenses = indexed.trSenses.length;
        let matchedExact = false;

        for (let s = 0; s < totalSenses; s++) {
          const sense = indexed.trSenses[s];
          if (!sense.lower.includes(homographQueryLower)) continue;

          if (isTurkishStandaloneSenseMatch(sense.raw, homographQueryLower)) {
            if (!seenExactEnWords.has(indexed.wLower)) {
              if (!wordEntry) {
                wordEntry = createGeneralWordEntry(indexed);
                if (!matchesPartOfSpeechFilter(wordEntry, posFilter)) break;
              }
              seenExactEnWords.add(indexed.wLower);
              exactSenseHits.push({
                rowKey: `htr_t2e_${indexed.wLower}_${s}`,
                entry: wordEntry,
                matchedSense: sense.raw,
                matchedSenseLower: sense.lower,
                tier: 1,
                isExactFirstWord: true,
                senseIndex: s,
                totalSenses,
              });
            }
            matchedExact = true;
            break;
          }
        }

        if (matchedExact || exactSenseHits.length > 0) continue;

        for (let s = 0; s < totalSenses; s++) {
          const sense = indexed.trSenses[s];
          if (!sense.lower.includes(homographQueryLower)) continue;
          if (!hasTurkishWholeWordMatch(sense.raw, homographQueryLower)) continue;

          const pairKey = `${sense.lower}::${indexed.wLower}`;
          if (seenPhrasePairs.has(pairKey)) continue;

          if (!wordEntry) {
            wordEntry = createGeneralWordEntry(indexed);
            if (!matchesPartOfSpeechFilter(wordEntry, posFilter)) break;
          }

          seenPhrasePairs.add(pairKey);
          phraseSenseHits.push({
            rowKey: `htr_t2p_${indexed.wLower}_${s}`,
            entry: wordEntry,
            matchedSense: sense.raw,
            matchedSenseLower: sense.lower,
            tier: 2,
            isExactFirstWord: sense.lower.startsWith(homographQueryLower),
            senseIndex: s,
            totalSenses,
          });
        }
      }
    }

    if (exactSenseHits.length > 0) {
      return groupAndSortTrToEnMatches(exactSenseHits);
    }
    if (phraseSenseHits.length > 0) {
      return groupAndSortTrToEnMatches(phraseSenseHits);
    }
    return [];
  }, [
    words,
    homographQueryTrimmed,
    homographQueryLower,
    isGeneralDictLoaded,
    generalDictVersion,
    posFilter,
  ]);

  // Unified TR->EN Search Pipeline:
  // Always merges Tier-1 (Prep Cards) and in-memory Tier-2 (sozluk.json) TR->EN matches
  // into the same 50/50 grouped list (Tier-1 English equivalents prioritized inside each row).
  // Exception: When user explicitly clicked the homograph "Türkçeden ara →" strip, show exact standalone
  // (or whole-word/phrase fallback) matches directly instead of partial startsWith noise.
  const { trToEnMatches, isTrFromGeneralDict } = useMemo<{
    trToEnMatches: TrToEnGroup[];
    isTrFromGeneralDict: boolean;
  }>(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed || effectiveDirection !== 'tr-en') {
      return { trToEnMatches: [], isTrFromGeneralDict: false };
    }

    if (isHomographTrMode) {
      return {
        trToEnMatches: homographTrMatches,
        isTrFromGeneralDict: !MANUAL_EN_TR_HOMOGRAPH_ENTRIES[homographQueryLower],
      };
    }

    const trQueryLower = toTurkishLower(trimmed);
    if (!trQueryLower) {
      return { trToEnMatches: [], isTrFromGeneralDict: false };
    }

    // STEP 1: Scan Tier 1 (Prep Cards)
    const prepPrimary: TrToEnMatch[] = [];
    const prepSecondary: TrToEnMatch[] = [];
    const seenPairs = new Set<string>();

    for (let i = 0; i < words.length; i++) {
      const item = words[i];
      if (item.isGeneralDict || item.isOnlineDict) continue;

      if (cefrFilter !== 'Tümü') {
        if (cefrFilter === 'A1-A2') {
          if (item.cefrLevel !== 'A1' && item.cefrLevel !== 'A2') continue;
        } else if (cefrFilter === 'B1-B2') {
          if (item.cefrLevel !== 'B1' && item.cefrLevel !== 'B2') continue;
        } else if (item.cefrLevel !== cefrFilter) {
          continue;
        }
      }

      if (!matchesPartOfSpeechFilter(item, posFilter)) {
        continue;
      }

      const idx = getWordSearchIndex(item);
      const totalSenses = idx.meaningSenses.length;
      for (let s = 0; s < totalSenses; s++) {
        const sense = idx.meaningSenses[s];
        const matchEval = evaluateTurkishSenseMatch(sense, trQueryLower);
        if (!matchEval) continue;

        const pairKey = `${sense.lower}::${idx.wordLower}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);

        const matchObj: TrToEnMatch = {
          rowKey: `tr_${item.id}_${s}`,
          entry: item,
          matchedSense: sense.raw,
          matchedSenseLower: sense.lower,
          tier: matchEval.tier,
          isExactFirstWord: matchEval.isExactFirstWord,
          senseIndex: s,
          totalSenses,
        };

        if (matchEval.tier === 3) {
          prepSecondary.push(matchObj);
        } else {
          prepPrimary.push(matchObj);
        }
      }
    }

    // STEP 2: Merge in-memory Tier 2 (sozluk.json) when CEFR filter is 'Tümü' and query length >= 2
    const offlinePrimary: TrToEnMatch[] = [];
    const offlineSecondary: TrToEnMatch[] = [];

    if (cefrFilter === 'Tümü' && trimmed.length >= 2) {
      const offlineHits = searchGeneralDictionaryTrToEn(
        trimmed,
        300,
        tier1EnLowerSet,
        prepPrimary.length
      );
      for (let i = 0; i < offlineHits.length; i++) {
        const hit = offlineHits[i];
        if (!matchesPartOfSpeechFilter(hit.entry, posFilter)) continue;

        const enKey = hit.entry.word.trim().toLocaleLowerCase('en-US');
        if (!enKey || tier1EnLowerSet.has(enKey)) continue;

        const wordLower = toEnglishLookupLower(hit.entry.word.trim());
        const pairKey = `${hit.matchedSenseLower}::${wordLower}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);

        if (hit.tier === 3) {
          offlineSecondary.push(hit);
        } else {
          offlinePrimary.push(hit);
        }
      }
    }

    const mergedPrimary = [...prepPrimary, ...offlinePrimary];
    const mergedSecondary = [...prepSecondary, ...offlineSecondary];
    const mergedFinal =
      mergedPrimary.length > 0
        ? mergedPrimary.length < 5
          ? [...mergedPrimary, ...mergedSecondary]
          : mergedPrimary
        : mergedSecondary;

    const groupedMerged = groupAndSortTrToEnMatches(mergedFinal);
    const hasTier1Matches = prepPrimary.length > 0 || prepSecondary.length > 0;
    const hasTier2Matches = offlinePrimary.length > 0 || offlineSecondary.length > 0;

    return {
      trToEnMatches: groupedMerged,
      isTrFromGeneralDict: !hasTier1Matches && hasTier2Matches,
    };
  }, [
    words,
    tier1EnLowerSet,
    searchQuery,
    effectiveDirection,
    cefrFilter,
    posFilter,
    isGeneralDictLoaded,
    generalDictVersion,
    isHomographTrMode,
    homographTrMatches,
  ]);

  // Live Autocomplete Pop-up (Dual-layer deduplicated: Tier 1 first, fill remaining slots from Tier 2 up to 8)
  const suggestions = useMemo<SuggestionItem[]>(() => {
    const rawTrimmed = searchQuery.trim();
    if (!rawTrimmed) return [];

    const MAX_SUGGESTIONS = 8;

    // TR->EN mode: reuse top 8 deduplicated merged Tier 1 + Tier 2 Turkish sense rows
    if (effectiveDirection === 'tr-en') {
      return trToEnMatches.slice(0, MAX_SUGGESTIONS).map((grp) => ({
        mode: 'tr-en',
        rowKey: grp.rowKey,
        entry: grp.entries[0],
        matchedSense: grp.matchedSense,
        group: grp,
      }));
    }

    // EN->TR mode: STEP 1 -> Scan Tier 1 (Prep Cards)
    const queryEnLower = rawTrimmed.toLocaleLowerCase('en-US');
    const normQuery = normalizeForSearch(rawTrimmed);
    if (!normQuery) return [];

    const prepExact: WordEntry[] = [];
    const prepEnStarts: WordEntry[] = [];

    for (let i = 0; i < words.length; i++) {
      const item = words[i];
      if (item.isGeneralDict || item.isOnlineDict) continue;
      const itemEnLower = item.word.trim().toLocaleLowerCase('en-US');
      const index = getWordSearchIndex(item);
      if (itemEnLower === queryEnLower || index.wordNorm === normQuery) {
        prepExact.push(item);
        continue;
      }
      if (itemEnLower.startsWith(queryEnLower) || index.wordNorm.startsWith(normQuery)) {
        prepEnStarts.push(item);
      }
    }

    const byTierThenShorterAlpha = (a: WordEntry, b: WordEntry) =>
      getWordTierRank(a) - getWordTierRank(b) ||
      a.word.trim().length - b.word.trim().length ||
      compareWordsAlphabetically(a, b);

    prepExact.sort(byTierThenShorterAlpha);
    prepEnStarts.sort(byTierThenShorterAlpha);

    const ordered: SuggestionItem[] = [];
    const seen = new Set<string>();
    const pushUnique = (list: WordEntry[], skipTier1Duplicates = false) => {
      for (let i = 0; i < list.length && ordered.length < MAX_SUGGESTIONS; i++) {
        const item = list[i];
        const enKey = item.word.trim().toLocaleLowerCase('en-US');
        if (!enKey || seen.has(enKey)) continue;
        if (skipTier1Duplicates && tier1EnLowerSet.has(enKey)) continue;
        seen.add(enKey);
        ordered.push({
          mode: 'en-tr',
          rowKey: item.id,
          entry: item,
        });
      }
    };

    // Push Tier 1 exact match first; if Tier 1 has no exact match and query >= 2 chars,
    // rescue an exact Tier-2 match (e.g. "mind") to index 0 before prefix rows.
    if (prepExact.length > 0) {
      pushUnique(prepExact);
    } else if (rawTrimmed.length >= 2) {
      let rescuedExact: WordEntry | null = null;
      try {
        rescuedExact = findExactInGeneralDictionary(queryEnLower);
      } catch {
        rescuedExact = null;
      }
      if (rescuedExact) {
        pushUnique([rescuedExact], true);
      }
    }

    pushUnique(prepEnStarts);

    // STEP 2: Fill remaining preview slots up to MAX_SUGGESTIONS from Tier 2 (only when query >= 2 chars)
    if (ordered.length < MAX_SUGGESTIONS && rawTrimmed.length >= 2) {
      const offlineEnList = searchGeneralDictionaryEnToTr(
        rawTrimmed,
        MAX_SUGGESTIONS + 8,
        tier1EnLowerSet
      );
      const offlineExact = offlineEnList.filter(
        (item) => item.word.trim().toLocaleLowerCase('en-US') === queryEnLower
      );
      pushUnique(offlineExact, true);
      pushUnique(offlineEnList, true);
    }

    return ordered;
  }, [
    words,
    tier1EnLowerSet,
    searchQuery,
    effectiveDirection,
    trToEnMatches,
    isGeneralDictLoaded,
    generalDictVersion,
  ]);

  // Click / touch outside listener to dismiss suggestions smoothly on both mobile and desktop
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      const inDropdown = dropdownRef.current?.contains(target);
      const inForm = searchFormRef.current?.contains(target);
      if (!inDropdown && !inForm) {
        setShowSuggestions(false);
        setIsInputFocused(false);
        setActiveSuggestionIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  // Close floating dropdown and reveal full page list + filters
  const handleShowAllAndFilters = () => {
    setShowSuggestions(false);
    setIsInputFocused(false);
    setActiveSuggestionIndex(-1);
    setFocusedSelection(null);
    isActivelyTypingRef.current = false;
    hasCommittedSelectionRef.current = searchQuery.trim().length > 0;
    inputRef.current?.blur();
    ensureGeneralDictionaryLoaded();
  };

  // Explicit Search Submit handler (Arrow button click or mobile/desktop Enter key)
  const handleExplicitSearch = () => {
    setShowSuggestions(false);
    setIsInputFocused(false);
    setActiveSuggestionIndex(-1);
    setFocusedSelection(null);
    isActivelyTypingRef.current = false;
    hasCommittedSelectionRef.current = searchQuery.trim().length > 0;
    inputRef.current?.blur();
    ensureGeneralDictionaryLoaded();

    const trimmed = searchQuery.trim();
    if (trimmed.length >= 2 && !hasLocalResults) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setIsOnline(false);
        setOnlineResults([]);
        setIsOnlineLoading(false);
        setOnlineErrorReason('offline');
        return;
      }
      forceImmediateRef.current = true;
      setSearchSubmitCount((prev) => prev + 1);
    }
  };

  // Fast bidirectional dictionary check (Tier 1 + Tier 2, EN + TR) for smart voice fallback
  const hasAnyDictionaryMatchForVoice = (spokenText: string): boolean => {
    const trimmed = spokenText.trim();
    if (!trimmed) return false;

    const queryEnLower = toEnglishLookupLower(trimmed);
    const trQueryLower = toTurkishLower(trimmed);

    for (let i = 0; i < words.length; i++) {
      const item = words[i];
      if (
        toEnglishLookupLower(item.word.trim()) === queryEnLower ||
        fastMatchEnglishWord(item, trimmed)
      ) {
        return true;
      }
      const idx = getWordSearchIndex(item);
      for (let s = 0; s < idx.meaningSenses.length; s++) {
        if (evaluateTurkishSenseMatch(idx.meaningSenses[s], trQueryLower) !== null) {
          return true;
        }
      }
    }

    if (findExactInGeneralDictionary(trimmed)) return true;
    if (searchGeneralDictionaryEnToTr(trimmed, 1).length > 0) return true;
    if (searchGeneralDictionaryTrToEn(trimmed, 1).length > 0) return true;

    return false;
  };

  // Isolated smart bilingual search-bar voice recognition with 1-time automatic Turkish fallback
  const startSearchVoiceSession = (activeLang: 'en-US' | 'tr-TR', isTurkishFallback: boolean) => {
    const win = window as unknown as {
      SpeechRecognition?: any;
      webkitSpeechRecognition?: any;
    };
    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setIsSearchListening(false);
      setSearchVoicePhase('idle');
      showSearchVoiceNotice(
        'Tarayıcınız sesli aramayı desteklemiyor. Lütfen Chrome veya Safari üzerinden deneyin.'
      );
      return;
    }

    // Safely abort any lingering prior search recognition instance
    if (searchRecognitionRef.current) {
      try {
        searchRecognitionRef.current.onstart = null;
        searchRecognitionRef.current.onresult = null;
        searchRecognitionRef.current.onerror = null;
        searchRecognitionRef.current.onend = null;
        searchRecognitionRef.current.abort();
      } catch {
        // ignore
      }
      searchRecognitionRef.current = null;
    }

    clearSearchVoiceTimeout();
    searchCancelledRef.current = false;

    const isIOS =
      typeof navigator !== 'undefined' &&
      (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

    const sessionId = ++searchVoiceSessionIdRef.current;
    let latestTranscript = '';
    let hasHandledTranscript = false;
    let handingOffToTurkishFallback = false;

    const cleanSpokenText = (raw: string) =>
      raw.trim().replace(/[.,?!]+$/g, '').trim();

    const handleRecognizedSpeech = (rawText: string) => {
      const cleaned = cleanSpokenText(rawText);
      if (!cleaned || searchCancelledRef.current || hasHandledTranscript) return;
      hasHandledTranscript = true;

      // If first pass was 'en-US' and dictionary has 0 matches across EN & TR, auto-retry ONCE in Turkish
      if (
        activeLang === 'en-US' &&
        !searchVoiceFallbackUsedRef.current &&
        !hasAnyDictionaryMatchForVoice(cleaned)
      ) {
        searchVoiceFallbackUsedRef.current = true;
        handingOffToTurkishFallback = true;
        clearSearchVoiceTimeout();

        // Stop the current EN recognition cleanly before reopening in TR
        if (searchRecognitionRef.current) {
          try {
            searchRecognitionRef.current.onstart = null;
            searchRecognitionRef.current.onresult = null;
            searchRecognitionRef.current.onerror = null;
            searchRecognitionRef.current.onend = null;
            searchRecognitionRef.current.abort();
          } catch {
            // ignore
          }
          searchRecognitionRef.current = null;
        }

        setVoiceSearchLang('TR');
        setManualDirection('tr-en');
        setSearchQuery('');
        setShowSuggestions(false);
        setFocusedSelection(null);
        setSearchVoicePhase('tr-fallback');
        setIsSearchListening(true);

        searchRetryTimerRef.current = setTimeout(() => {
          searchRetryTimerRef.current = null;
          if (searchCancelledRef.current) return;
          startSearchVoiceSession('tr-TR', true);
        }, 200);
        return;
      }

      // Normal match or fallback completed -> write to box and trigger existing bidirectional search
      clearSearchVoiceTimeout();
      setIsSearchListening(false);
      setSearchVoicePhase('idle');
      restoreDefaultVoiceLangIfNotManual();
      setManualDirection(null);
      setSearchQuery(cleaned);
      setShowSuggestions(false);
      setIsInputFocused(false);
      setActiveSuggestionIndex(-1);
      setFocusedSelection(null);
      isActivelyTypingRef.current = false;
      hasCommittedSelectionRef.current = true;
      inputRef.current?.blur();
      ensureGeneralDictionaryLoaded();
      forceImmediateRef.current = true;
      setSearchSubmitCount((prev) => prev + 1);
    };

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.continuous = false;
      recognition.interimResults = isIOS ? true : false;
      recognition.lang = activeLang;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        if (searchVoiceSessionIdRef.current !== sessionId || searchCancelledRef.current) return;
        setIsSearchListening(true);
        setSearchVoicePhase(isTurkishFallback ? 'tr-fallback' : activeLang === 'tr-TR' ? 'tr' : 'en');
      };

      recognition.onresult = (event: any) => {
        if (searchVoiceSessionIdRef.current !== sessionId || searchCancelledRef.current) return;
        if (!event?.results) return;

        if (isIOS) {
          const parts: string[] = [];
          for (let i = 0; i < event.results.length; i++) {
            const piece = event.results[i]?.[0]?.transcript;
            if (piece) parts.push(piece);
          }
          const combined = cleanSpokenText(parts.join(' '));
          if (combined) {
            latestTranscript = combined;
          }
        } else {
          const rawTranscript = event.results?.[0]?.[0]?.transcript || '';
          const cleaned = cleanSpokenText(rawTranscript);
          if (cleaned) {
            handleRecognizedSpeech(cleaned);
          }
        }
      };

      recognition.onerror = (event: any) => {
        if (handingOffToTurkishFallback) return;
        clearSearchVoiceTimeout();
        setIsSearchListening(false);
        setSearchVoicePhase('idle');
        restoreDefaultVoiceLangIfNotManual();
        if (searchVoiceSessionIdRef.current !== sessionId) return;
        searchRecognitionRef.current = null;

        const errCode = event?.error || '';
        if (errCode === 'aborted' || searchCancelledRef.current) {
          return;
        }
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          showSearchVoiceNotice(
            "Mikrofon izni verin. iPhone'da Safari kullanın ve Ayarlar > Genel > Klavye > Dikte seçeneğini açın."
          );
          return;
        }
        if (isIOS && latestTranscript.trim().length > 0) {
          return;
        }
        if (errCode === 'no-speech') {
          showSearchVoiceNotice('Ses algılanamadı. Mikrofona yakın konuşup tekrar deneyin.');
        } else {
          showSearchVoiceNotice('Sesli arama başlatılamadı. Lütfen tekrar deneyin.');
        }
      };

      recognition.onend = () => {
        if (handingOffToTurkishFallback) return;
        clearSearchVoiceTimeout();
        if (searchVoiceSessionIdRef.current !== sessionId) return;
        searchRecognitionRef.current = null;

        if (isIOS && !searchCancelledRef.current && latestTranscript.trim().length > 0) {
          handleRecognizedSpeech(latestTranscript);
          if (handingOffToTurkishFallback) return;
        }

        setIsSearchListening(false);
        setSearchVoicePhase('idle');
        restoreDefaultVoiceLangIfNotManual();
      };

      searchRecognitionRef.current = recognition;
      setIsSearchListening(true);
      setSearchVoicePhase(isTurkishFallback ? 'tr-fallback' : activeLang === 'tr-TR' ? 'tr' : 'en');
      recognition.start();

      // 8-second safety timer to guarantee the mic pulse never gets stuck
      clearSearchVoiceTimeout();
      searchTimeoutRef.current = setTimeout(() => {
        if (searchVoiceSessionIdRef.current !== sessionId) return;
        searchCancelledRef.current = true;
        clearSearchVoiceTimeout();
        try {
          searchRecognitionRef.current?.abort();
        } catch {
          // ignore
        }
        searchRecognitionRef.current = null;
        setIsSearchListening(false);
        setSearchVoicePhase('idle');
        restoreDefaultVoiceLangIfNotManual();
      }, 8000);
    } catch {
      clearSearchVoiceTimeout();
      searchRecognitionRef.current = null;
      setIsSearchListening(false);
      setSearchVoicePhase('idle');
      restoreDefaultVoiceLangIfNotManual();
      showSearchVoiceNotice(
        "Mikrofon izni verin. iPhone'da Safari kullanın ve Ayarlar > Genel > Klavye > Dikte seçeneğini açın."
      );
    }
  };

  const handleSearchVoiceClick = () => {
    // Second tap while active: cancel immediately and stop pulse animation
    if (isSearchListening) {
      cancelSearchVoiceListening();
      return;
    }

    // Reset 1-time fallback counter for each new user-initiated voice search
    searchVoiceFallbackUsedRef.current = false;
    setSearchVoiceNotice(null);
    ensureGeneralDictionaryLoaded();

    const initialLang: 'en-US' | 'tr-TR' = voiceSearchLang === 'TR' ? 'tr-TR' : 'en-US';
    startSearchVoiceSession(initialLang, false);
  };

  // Keyboard navigation within suggestions
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setShowSuggestions(false);
      setIsInputFocused(false);
      inputRef.current?.blur();
      return;
    }

    if (e.key === 'Enter') {
      if (showSuggestions && suggestions.length > 0 && activeSuggestionIndex >= 0 && activeSuggestionIndex < suggestions.length) {
        e.preventDefault();
        handleSelectSuggestion(suggestions[activeSuggestionIndex]);
      } else {
        e.preventDefault();
        handleExplicitSearch();
      }
      return;
    }

    if (!showSuggestions || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestionIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestionIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    }
  };

  // Handle selecting an autocomplete suggestion item: closes dropdown & focuses ONLY that single word
  const handleSelectSuggestion = (suggestion: SuggestionItem) => {
    const word = suggestion.entry;
    if (suggestion.mode === 'tr-en') {
      setManualDirection('tr-en');
      setSearchQuery(suggestion.matchedSense);
    } else {
      setSearchQuery(word.word);
    }
    setShowSuggestions(false);
    setIsInputFocused(false);
    setActiveSuggestionIndex(-1);
    setOnlineResults([]);
    setOnlineErrorReason(null);
    isActivelyTypingRef.current = false;
    hasCommittedSelectionRef.current = true;

    // Dismiss virtual keyboard on mobile so the focused word card is immediately visible
    inputRef.current?.blur();

    // Reset filters if they would hide the chosen card
    if (word.isGeneralDict || word.cefrLevel === 'Genel') {
      setCefrFilter('Tümü');
    } else if (cefrFilter === 'A1-A2' && (word.cefrLevel === 'B1' || word.cefrLevel === 'B2')) {
      setCefrFilter('Tümü');
    } else if (cefrFilter === 'B1-B2' && (word.cefrLevel === 'A1' || word.cefrLevel === 'A2')) {
      setCefrFilter('Tümü');
    } else if (
      cefrFilter !== 'Tümü' &&
      cefrFilter !== 'A1-A2' &&
      cefrFilter !== 'B1-B2' &&
      word.cefrLevel !== cefrFilter
    ) {
      setCefrFilter('Tümü');
    }

    if (posFilter !== 'all' && !matchesPartOfSpeechFilter(word, posFilter)) {
      setPosFilter('all');
    }

    const isTier1Selection = !word.isGeneralDict && !word.isOnlineDict;
    if (isTier1Selection) {
      setFocusedSelection({ mode: 'prep-single', entry: word });
      setExpandedCardId(word.id);
      setSelectedGroupEntryId(null);
      setHighlightedWordId(word.id);
    } else if (suggestion.mode === 'tr-en') {
      setFocusedSelection({ mode: 'tr-en-single', group: suggestion.group });
      setExpandedCardId(null);
      setSelectedGroupEntryId(suggestion.entry.id);
      setHighlightedWordId(suggestion.rowKey);
    } else {
      setFocusedSelection({ mode: 'en-tr-single', entry: word });
      setExpandedCardId(null);
      setSelectedGroupEntryId(null);
      setHighlightedWordId(word.id);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });

    setTimeout(() => {
      setHighlightedWordId(null);
    }, 2200);
  };

  // Dual-Layer EN->TR Pipeline:
  // Always compute Tier 1 (Prep Cards) and, when query length >= 2 and CEFR is 'Tümü',
  // also compute deduplicated Tier 2 (Offline General Dictionary) matches so Tier-2 words
  // (e.g. "ethic", "ethicality") are never hidden when Tier 1 matches ("ethical").
  const { tier1EnMatches, tier2EnMatches } = useMemo(() => {
    const trimmedQuery = searchQuery.trim();

    if (!trimmedQuery || effectiveDirection === 'tr-en') {
      return { tier1EnMatches: [] as WordEntry[], tier2EnMatches: [] as WordEntry[] };
    }

    const queryEnLower = trimmedQuery.toLocaleLowerCase('en-US');
    const normQuery = normalizeForSearch(trimmedQuery);
    const queryTokens = splitNormalizedTokens(normQuery);

    const sortEnList = (list: WordEntry[]) =>
      [...list].sort((a, b) => {
        const priorityDiff =
          getSearchMatchPriority(b, queryEnLower, normQuery, queryTokens) -
          getSearchMatchPriority(a, queryEnLower, normQuery, queryTokens);
        if (priorityDiff !== 0) return priorityDiff;

        const stageA = a.isGeneralDict ? 1 : 0;
        const stageB = b.isGeneralDict ? 1 : 0;
        if (stageA !== stageB) return stageA - stageB;

        const lenDiff = a.word.trim().length - b.word.trim().length;
        if (lenDiff !== 0) return lenDiff;

        return a.word.trim().localeCompare(b.word.trim(), 'en', { sensitivity: 'base' });
      });

    // STEP 1: Scan Tier 1 (Prep Cards) English headwords
    const primaryMatches = words.filter((item) => {
      if (item.isGeneralDict || item.isOnlineDict) return false;

      if (cefrFilter !== 'Tümü') {
        if (cefrFilter === 'A1-A2') {
          if (item.cefrLevel !== 'A1' && item.cefrLevel !== 'A2') return false;
        } else if (cefrFilter === 'B1-B2') {
          if (item.cefrLevel !== 'B1' && item.cefrLevel !== 'B2') return false;
        } else if (item.cefrLevel !== cefrFilter) {
          return false;
        }
      }

      if (!matchesPartOfSpeechFilter(item, posFilter)) {
        return false;
      }

      return fastMatchEnglishWord(item, trimmedQuery);
    });

    const dedupedTier1 = sortEnList(deduplicateByEnglishWord(primaryMatches));
    let rescuedExactKey: string | null = null;
    let finalTier1 = dedupedTier1;

    // Preserve exact Tier-2 rescue at index 0 when Tier 1 has only prefix matches (e.g. "mind")
    if (dedupedTier1.length > 0 && cefrFilter === 'Tümü' && trimmedQuery.length >= 2) {
      const hasTier1ExactMatch =
        tier1EnLowerSet.has(queryEnLower) ||
        dedupedTier1.some((item) => {
          const idx = getWordSearchIndex(item);
          return (
            item.word.trim().toLocaleLowerCase('en-US') === queryEnLower ||
            idx.wordNorm === normQuery
          );
        });

      if (!hasTier1ExactMatch) {
        let rescuedExact: WordEntry | null = null;
        try {
          rescuedExact = findExactInGeneralDictionary(queryEnLower);
        } catch {
          rescuedExact = null;
        }
        if (rescuedExact) {
          const rescuedKey = rescuedExact.word.trim().toLocaleLowerCase('en-US');
          if (
            rescuedKey &&
            !tier1EnLowerSet.has(rescuedKey) &&
            matchesPartOfSpeechFilter(rescuedExact, posFilter)
          ) {
            rescuedExactKey = rescuedKey;
            finalTier1 = [rescuedExact, ...dedupedTier1];
          }
        }
      }
    }

    // STEP 2: Compute Tier 2 (Offline General Dictionary) whenever query length >= 2 & CEFR is 'Tümü'
    let finalTier2: WordEntry[] = [];
    if (cefrFilter === 'Tümü' && trimmedQuery.length >= 2) {
      const rawOffline = searchGeneralDictionaryEnToTr(trimmedQuery, 150, tier1EnLowerSet);
      const seenTier2 = new Set<string>();
      const filteredOffline: WordEntry[] = [];
      for (let i = 0; i < rawOffline.length; i++) {
        const item = rawOffline[i];
        if (!matchesPartOfSpeechFilter(item, posFilter)) continue;
        const enKey = item.word.trim().toLocaleLowerCase('en-US');
        if (!enKey || tier1EnLowerSet.has(enKey) || enKey === rescuedExactKey || seenTier2.has(enKey)) {
          continue;
        }
        seenTier2.add(enKey);
        filteredOffline.push(item);
      }
      finalTier2 = sortEnList(filteredOffline);
    }

    return {
      tier1EnMatches: finalTier1,
      tier2EnMatches: finalTier2,
    };
  }, [
    words,
    tier1EnLowerSet,
    cefrFilter,
    posFilter,
    searchQuery,
    effectiveDirection,
    isGeneralDictLoaded,
    generalDictVersion,
  ]);

  const hasLocalResults =
    effectiveDirection === 'tr-en'
      ? trToEnMatches.length > 0
      : tier1EnMatches.length > 0 || tier2EnMatches.length > 0;

  // Stage 3: Automatic Online Lookup (500ms debounced on typing, 0ms on Enter/Arrow)
  // Triggered ONLY when NEITHER Stage 1 (2,575 Prep Cards) NOR Stage 2 (public/sozluk.json) returned results.
  useEffect(() => {
    const trimmedQuery = searchQuery.trim();

    if (trimmedQuery.length < 2 || hasLocalResults) {
      forceImmediateRef.current = false;
      setOnlineResults([]);
      setIsOnlineLoading(false);
      setOnlineErrorReason(null);
      return;
    }

    // Ensure Stage 2 external public/sozluk.json finishes loading before falling back to Stage 3 Online API
    if (!isGeneralDictLoaded) {
      ensureGeneralDictionaryLoaded();
      return;
    }

    // Check memory/session cache synchronously for instant re-search
    const cached = getCachedOnlineWord(trimmedQuery);
    if (cached) {
      forceImmediateRef.current = false;
      setOnlineResults([cached]);
      setIsOnlineLoading(false);
      setOnlineErrorReason(null);
      return;
    }

    // Graceful offline detection before querying external API
    const currentlyOffline = !isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false);
    if (currentlyOffline) {
      forceImmediateRef.current = false;
      setOnlineResults([]);
      setIsOnlineLoading(false);
      setOnlineErrorReason('offline');
      return;
    }

    const isImmediate = forceImmediateRef.current;
    forceImmediateRef.current = false;

    const controller = new AbortController();
    setIsOnlineLoading(true);
    setOnlineErrorReason(null);
    setOnlineResults([]);

    const debounceTimer = setTimeout(async () => {
      const response = await lookupOnlineDictionary(trimmedQuery, controller.signal);
      if (controller.signal.aborted) return;

      setIsOnlineLoading(false);
      if (response.result) {
        setOnlineResults([response.result]);
        setOnlineErrorReason(null);
      } else {
        setOnlineResults([]);
        setOnlineErrorReason(
          response.status === 'offline' || response.status === 'network_error'
            ? response.status
            : 'not_found'
        );
      }
    }, isImmediate ? 0 : 500);

    return () => {
      clearTimeout(debounceTimer);
      controller.abort();
    };
  }, [searchQuery, hasLocalResults, isGeneralDictLoaded, isOnline, searchSubmitCount]);

  // Offline "Bunu mu demek istediniz?" (Levenshtein fuzzy suggestion engine)
  // Runs ONLY when no startsWith autocomplete matches exist (or local search finds 0 results) and query has >= 3 letters
  const didYouMeanSuggestions = useMemo(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) return [];
    if (suggestions.length > 0 && hasLocalResults) return [];
    return findDidYouMeanSuggestions(
      trimmed,
      words,
      generalDictionary.getAllEntries(),
      4
    );
  }, [searchQuery, suggestions.length, hasLocalResults, words, isGeneralDictLoaded, generalDictVersion]);

  const handleSelectDidYouMean = (suggestedWord: string) => {
    const lower = toEnglishLookupLower(suggestedWord.trim());
    const matchedPrep = words.find((w) => toEnglishLookupLower(w.word.trim()) === lower);
    const matchedEntry = matchedPrep || findExactInGeneralDictionary(suggestedWord);

    setManualDirection(null);
    setSearchQuery(suggestedWord);
    setShowSuggestions(false);
    setIsInputFocused(false);
    setActiveSuggestionIndex(-1);
    setCefrFilter('Tümü');
    setPosFilter('all');
    setOnlineResults([]);
    setOnlineErrorReason(null);
    isActivelyTypingRef.current = false;
    hasCommittedSelectionRef.current = true;
    inputRef.current?.blur();

    if (matchedEntry) {
      if (!matchedEntry.isGeneralDict && !matchedEntry.isOnlineDict) {
        setFocusedSelection({ mode: 'prep-single', entry: matchedEntry });
        setExpandedCardId(matchedEntry.id);
      } else {
        setFocusedSelection({ mode: 'en-tr-single', entry: matchedEntry });
        setExpandedCardId(null);
      }
      setHighlightedWordId(matchedEntry.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        setHighlightedWordId(null);
      }, 2200);
    }
  };

  // Active render lists for dual-layer EN->TR & online fallback
  const activePrepCards = useMemo<WordEntry[]>(() => {
    if (!searchQuery.trim() || effectiveDirection === 'tr-en') return [];
    return tier1EnMatches;
  }, [searchQuery, effectiveDirection, tier1EnMatches]);

  const activeOfflineEnWords = useMemo<WordEntry[]>(() => {
    if (!searchQuery.trim() || effectiveDirection === 'tr-en') return [];
    if (!hasLocalResults && onlineResults.length > 0) {
      return deduplicateByEnglishWord(onlineResults);
    }
    return tier2EnMatches;
  }, [searchQuery, effectiveDirection, hasLocalResults, onlineResults, tier2EnMatches]);

  const totalCombinedResultCount =
    effectiveDirection === 'tr-en'
      ? trToEnMatches.length
      : activePrepCards.length + activeOfflineEnWords.length;

  const isShowingPrepTier = activePrepCards.length > 0;
  // "Hazırlık kartlarında bulunamadı..." banner ONLY shows when Tier 1 returned 0 results
  const isFromGeneralDict =
    !isShowingPrepTier &&
    (effectiveDirection === 'tr-en' ? isTrFromGeneralDict : tier2EnMatches.length > 0);
  const isFromOnlineDict = !isShowingPrepTier && onlineResults.length > 0 && !hasLocalResults;

  // Pronunciation handler - ONLY used for English target words and English example sentences
  const handleSpeakEnglish = (text: string, id: string) => {
    setSpeakingId(id);
    speakText(text, 'en-US', 1.0, () => {
      setSpeakingId(null);
    });
  };

  const getWordReportLayer = (entry: WordEntry, homographMode = false): string => {
    if (entry.id.startsWith('homograph_tr_')) return 'Manuel (Eş Yazılışlı)';
    if (entry.isCustom) return 'Manuel';
    if (entry.isOnlineDict) return 'Çevrimiçi';
    const base = entry.isGeneralDict ? '2. Katman' : '1. Katman';
    return homographMode ? `${base} (Eş Yazılışlı)` : base;
  };

  const isDark =
    darkMode ??
    (typeof document !== 'undefined' && document.documentElement.classList.contains('dark'));

  const renderReportFlagButton = (
    target: ErrorReportTarget,
    size: 'card' | 'compact' = 'card'
  ) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setErrorReportTarget(target);
      }}
      title="Hata bildir"
      aria-label="Hata bildir"
      className={`${
        size === 'compact' ? 'p-1.5 rounded-lg' : 'p-1.5 rounded-xl'
      } transition-colors cursor-pointer shrink-0 ${
        isDark
          ? 'text-[#64748b] hover:text-[#cbd5e1] hover:bg-[#0f172a]'
          : 'text-[#94a3b8] hover:text-[#475569] hover:bg-[#f1f5f9]'
      }`}
    >
      <Flag
        width={14}
        height={14}
        fill="none"
        stroke="currentColor"
        className="w-3.5 h-3.5"
      />
    </button>
  );

  const renderFavoriteHeartButton = (
    isFav: boolean,
    onToggle: () => void
  ) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      title={isFav ? 'Defterimden çıkar' : 'Defterime ekle'}
      aria-label={isFav ? 'Defterimden çıkar' : 'Defterime ekle'}
      className="w-10 h-10 flex items-center justify-center shrink-0 p-0 rounded-xl hover:bg-[#fee2e2]/60 dark:hover:bg-[#7f1d1d]/30 transition-transform active:scale-95 cursor-pointer"
    >
      <Heart
        width={24}
        height={24}
        viewBox="0 0 24 24"
        strokeWidth={2}
        stroke="#dc2626"
        fill={isFav ? '#dc2626' : '#ffffff'}
        className="w-6 h-6 shrink-0"
      />
    </button>
  );

  const resolvedFavoriteWordsLower = useMemo(() => {
    if (favoriteWordsLower) return favoriteWordsLower;
    return new Set(
      words.filter((w) => w.isFavorite).map((w) => w.word.trim().toLowerCase())
    );
  }, [favoriteWordsLower, words]);

  const hasSearchQuery = searchQuery.trim().length > 0;
  const isDropdownOpen =
    showSuggestions &&
    isInputFocused &&
    searchQuery.trim().length >= 1 &&
    (suggestions.length > 0 || didYouMeanSuggestions.length > 0);

  const showHomographTrHint =
    effectiveDirection === 'en-tr' &&
    homographQueryTrimmed.length > 0 &&
    EN_TR_HOMOGRAPHS.has(homographQueryLower) &&
    homographTrMatches.length > 0;

  const showReturnToEnglishHint =
    effectiveDirection === 'tr-en' &&
    manualDirection === 'tr-en' &&
    homographQueryLower.length > 0 &&
    EN_TR_HOMOGRAPHS.has(homographQueryLower);

  const handleSwitchHomographToTr = () => {
    setIsHomographTrMode(true);
    setManualDirection('tr-en');
    setFocusedSelection(null);
    setExpandedCardId(null);
    setCefrFilter('Tümü');
    setPosFilter('all');
    setShowSuggestions(false);
    setIsInputFocused(false);
    setActiveSuggestionIndex(-1);
    inputRef.current?.blur();
  };

  const handleReturnToEnglishMeaning = () => {
    setIsHomographTrMode(false);
    setManualDirection(null);
    setFocusedSelection(null);
    setExpandedCardId(null);
    setShowSuggestions(false);
    setIsInputFocused(false);
    setActiveSuggestionIndex(-1);
  };

  const renderHomographTrStrip = (variant: 'dropdown' | 'card' | 'table') => (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => {
        e.stopPropagation();
        handleSwitchHomographToTr();
      }}
      className={
        variant === 'dropdown'
          ? `w-full px-3.5 py-2 border-b text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
              isDark
                ? 'bg-[#0f172a] border-[#334155] text-[#cbd5e1] hover:bg-[#064e3b]/40'
                : 'bg-[#f8fafc] border-[#e2e8f0] text-[#334155] hover:bg-[#ecfdf5]'
            }`
          : variant === 'table'
          ? `w-full px-4 py-2 border-b text-xs sm:text-sm flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
              isDark
                ? 'bg-[#0f172a] border-[#334155] text-[#cbd5e1] hover:bg-[#064e3b]/40'
                : 'bg-[#f8fafc] border-[#e2e8f0] text-[#334155] hover:bg-[#ecfdf5]'
            }`
          : `w-full rounded-2xl px-3.5 py-2 border text-xs sm:text-sm flex items-center justify-between gap-2 text-left transition-colors cursor-pointer active:scale-[0.99] ${
              isDark
                ? 'bg-[#1e293b] border-[#334155] text-[#cbd5e1] hover:border-[#34d399]'
                : 'bg-[#ffffff] border-[#cbd5e1] text-[#334155] hover:border-[#16a34a]'
            }`
      }
    >
      <span className="min-w-0 truncate">
        Türkçe &ldquo;
        <span className={`font-bold ${isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'}`}>
          {homographQueryTrimmed}
        </span>
        &rdquo; kelimesini mi arıyorsunuz?
      </span>
      <span
        className={`shrink-0 whitespace-nowrap font-bold px-2.5 py-1 rounded-xl border text-xs ${
          isDark
            ? 'bg-[#064e3b] border-[#059669] text-[#6ee7b7]'
            : 'bg-[#ecfdf5] border-[#a7f3d0] text-[#047857]'
        }`}
      >
        Türkçeden ara →
      </span>
    </button>
  );

  // Reusable 50/50 EN->TR Table Renderer for Tier 2 (Offline General Dictionary) and Online Fallback
  const renderEnTrOfflineTable = (
    entries: WordEntry[],
    batchCount: number,
    onLoadMore: () => void,
    allowHomographStrip: boolean
  ) => (
    <>
      <div
        className={`rounded-3xl border overflow-hidden shadow-xs transition-colors ${
          isDark
            ? 'bg-[#1e293b] border-[#334155]'
            : 'bg-[#ffffff] border-[#e2e8f0]'
        }`}
      >
        {/* 50/50 Table Column Header (EN -> TR) */}
        <div
          className={`grid grid-cols-2 border-b text-[11px] font-bold tracking-wide ${
            isDark
              ? 'bg-[#0f172a] border-[#334155] text-[#94a3b8]'
              : 'bg-[#f8fafc] border-[#e2e8f0] text-[#64748b]'
          }`}
        >
          <div
            className={`py-2.5 pl-4 pr-3 sm:pl-5 sm:pr-4 border-r text-left ${
              isDark ? 'border-[#334155]' : 'border-[#e2e8f0]'
            }`}
          >
            İngilizce
          </div>
          <div className="py-2.5 pl-3 pr-3 sm:pl-4 sm:pr-4 text-left">
            Türkçe
          </div>
        </div>

        {entries.slice(0, batchCount).map((item, idx) => {
          const isSpeakingWord = speakingId === `word-${item.id}`;
          const isSpeakingEx = speakingId === `ex-${item.id}`;
          const isHighlighted = highlightedWordId === item.id;
          const canonicalFavId = item.isGeneralDict
            ? `offline_${toEnglishLookupLower(item.word.trim())}`
            : item.isOnlineDict
            ? `online_${toEnglishLookupLower(item.word.trim())}`
            : item.id;
          const isFav = Boolean(
            item.isFavorite ||
              favoriteIds?.has(item.id) ||
              favoriteIds?.has(canonicalFavId) ||
              resolvedFavoriteWordsLower.has(toEnglishLookupLower(item.word.trim()))
          );
          const fullPosText = item.posLabel || getPosTurkishLabel(item.partOfSpeech);
          const compactPosText = fullPosText.split(/[,;/]/)[0].trim() || fullPosText;
          const isRealOnlineExample = Boolean(
            item.isOnlineDict &&
              item.enExample &&
              item.enExample.trim().length > 0 &&
              !item.enExample.includes('is used in English academic and general contexts')
          );
          const canExpandOnlineRow = Boolean(item.isOnlineDict && isRealOnlineExample);
          const isExpanded = canExpandOnlineRow && expandedCardId === item.id;

          const handleEnTrRowClick = () => {
            if (canExpandOnlineRow) {
              setExpandedCardId(isExpanded ? null : item.id);
            } else {
              setFocusedSelection({ mode: 'en-tr-single', entry: item });
              setHighlightedWordId(item.id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          };

          return (
            <React.Fragment key={item.id}>
              <article
                id={`word-card-${item.id}`}
                className={`border-b last:border-b-0 transition-colors ${
                  isDark ? 'border-[#334155]' : 'border-[#e2e8f0]'
                }`}
              >
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={canExpandOnlineRow ? isExpanded : undefined}
                  onClick={handleEnTrRowClick}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleEnTrRowClick();
                    }
                  }}
                  className={`grid grid-cols-2 items-stretch cursor-pointer select-none transition-colors ${
                    isHighlighted
                      ? isDark
                        ? 'bg-[#064e3b]'
                        : 'bg-[#ecfdf5]'
                      : isExpanded
                      ? isDark
                        ? 'bg-[#0f172a]'
                        : 'bg-[#f8fafc]'
                      : isDark
                      ? 'hover:bg-[#0f172a] active:bg-[#064e3b]'
                      : 'hover:bg-[#f8fafc] active:bg-[#ecfdf5]'
                  }`}
                >
                  {/* Left Column (50%): English word + inline speaker button + POS badge */}
                  <div
                    className={`py-3.5 pl-4 pr-2.5 sm:pl-5 sm:pr-4 border-r text-left flex flex-wrap items-center content-center gap-x-1.5 gap-y-1 min-w-0 ${
                      isDark ? 'border-[#334155]' : 'border-[#e2e8f0]'
                    }`}
                  >
                    <h2
                      className={`text-sm sm:text-base font-bold font-['Outfit'] tracking-tight break-words text-left ${
                        isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                      }`}
                    >
                      {item.word}
                    </h2>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSpeakEnglish(item.word, `word-${item.id}`);
                      }}
                      className={`p-1 rounded-lg transition-colors cursor-pointer shrink-0 ${
                        isSpeakingWord
                          ? isDark
                            ? 'text-[#818cf8] bg-[#1e1b4b] animate-pulse'
                            : 'text-[#4f46e5] bg-[#eef2ff] animate-pulse'
                          : isDark
                          ? 'text-[#94a3b8] hover:text-[#818cf8] hover:bg-[#1e293b]'
                          : 'text-[#64748b] hover:text-[#4f46e5] hover:bg-[#eef2ff]'
                      }`}
                      title={`${item.word} telaffuzunu dinle`}
                      aria-label={`İngilizce telaffuz: ${item.word}`}
                    >
                      <Volume2 width={14} height={14} fill="none" stroke="currentColor" className="w-3.5 h-3.5" />
                    </button>
                    <span
                      className={`text-[10px] sm:text-[11px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 leading-none ${getPosBadgeClass(
                        item.partOfSpeech
                      )}`}
                    >
                      {compactPosText}
                    </span>
                  </div>

                  {/* Right Column (50%): Wide Turkish meaning + compact actions */}
                  <div className="py-3.5 pl-3 pr-2.5 sm:pl-4 sm:pr-3.5 text-left flex items-center gap-2 min-w-0">
                    <span
                      className={`flex-1 min-w-0 text-sm sm:text-base font-medium leading-snug break-words text-left ${
                        isDark ? 'text-[#e2e8f0]' : 'text-[#1e293b]'
                      }`}
                    >
                      {item.trMeaning}
                    </span>

                    <div className="flex items-center gap-1 shrink-0">
                      {renderReportFlagButton(
                        {
                          word: item.word,
                          meaning: item.trMeaning || item.meaning || '',
                          layer: getWordReportLayer(item),
                        },
                        'compact'
                      )}
                      {renderFavoriteHeartButton(isFav, () =>
                        handleSaveToDefterim(canonicalFavId, item)
                      )}

                      {canExpandOnlineRow && (
                        <span
                          className={`p-0.5 rounded-md ${
                            isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'
                          }`}
                          aria-hidden="true"
                        >
                          {isExpanded ? (
                            <ChevronUp width={16} height={16} fill="none" stroke="currentColor" className="w-4 h-4" />
                          ) : (
                            <ChevronDown width={16} height={16} fill="none" stroke="currentColor" className="w-4 h-4" />
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Expandable Example Sentence Drawer (ONLY for Stage-3 Online results that have a real example) */}
                {isExpanded && canExpandOnlineRow && (
                  <div
                    data-swipe-lock="true"
                    className={`px-4 py-3.5 sm:px-5 border-t space-y-2.5 animate-in fade-in duration-150 ${
                      isDark
                        ? 'bg-[#0f172a] border-[#334155]'
                        : 'bg-[#f8fafc] border-[#e2e8f0]'
                    }`}
                  >
                    <div
                      className={`rounded-2xl p-3.5 sm:p-4 border space-y-1.5 ${
                        isDark
                          ? 'bg-[#1e293b] border-[#334155]'
                          : 'bg-[#ffffff] border-[#e2e8f0]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-sm font-semibold leading-relaxed ${
                            isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                          }`}
                        >
                          &ldquo;{item.enExample}&rdquo;
                        </p>
                        <button
                          type="button"
                          onClick={() => handleSpeakEnglish(item.enExample, `ex-${item.id}`)}
                          className={`p-1.5 shrink-0 rounded-xl transition-colors cursor-pointer ${
                            isSpeakingEx
                              ? 'text-[#16a34a] animate-pulse'
                              : isDark
                              ? 'text-[#94a3b8] hover:text-[#34d399]'
                              : 'text-[#475569] hover:text-[#16a34a]'
                          }`}
                          title="İngilizce örnek cümleyi dinle"
                        >
                          <Volume2 width={16} height={16} fill="none" stroke="currentColor" className="w-4 h-4" />
                        </button>
                      </div>
                      {item.trExample && item.trExample.trim().length > 0 && (
                        <p
                          className={`text-xs sm:text-sm italic ${
                            isDark ? 'text-[#94a3b8]' : 'text-[#475569]'
                          }`}
                        >
                          &ldquo;{item.trExample}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </article>
              {allowHomographStrip &&
                idx === 0 &&
                !isDropdownOpen &&
                showHomographTrHint &&
                renderHomographTrStrip('table')}
            </React.Fragment>
          );
        })}
      </div>

      {entries.length > batchCount && (
        <div className="pt-2 pb-4 text-center">
          <button
            type="button"
            onClick={onLoadMore}
            className={`w-full sm:w-auto px-8 py-3.5 rounded-2xl border text-sm font-bold shadow-xs hover:shadow-md transition-all cursor-pointer inline-flex items-center justify-center gap-2 ${
              isDark
                ? 'bg-[#1e293b] border-[#334155] text-[#34d399] hover:bg-[#334155]'
                : 'bg-[#ffffff] border-[#e2e8f0] text-[#16a34a] hover:bg-[#f8fafc]'
            }`}
          >
            <span>Daha Fazla Kelime Göster</span>
          </button>
        </div>
      )}
    </>
  );

  return (
    <div className="flex-1 flex flex-col gap-3.5 sm:gap-4 pb-24">
      {/* Sticky Pure-White Search Bar (pinned right below Header during scroll, with solid background protection) */}
      <div
        className={`sticky top-16 z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 pt-2 pb-2.5 -mt-2 transition-colors ${
          isDark ? 'bg-[#0f172a]' : 'bg-[#ecfdf5]'
        }`}
      >
        <form
          ref={searchFormRef}
          onSubmit={(e) => {
            e.preventDefault();
            handleExplicitSearch();
          }}
          className="relative w-full scroll-mt-20"
        >
          <div className="relative flex items-center w-full">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#334155]">
              <Search width={20} height={20} fill="none" stroke="#334155" className="w-5 h-5" />
            </div>
            <input
              ref={inputRef}
              type="text"
              enterKeyHint="search"
              value={searchQuery}
              onChange={(e) => {
                const nextVal = e.target.value;
                if (isSearchListening) {
                  cancelSearchVoiceListening();
                }
                isActivelyTypingRef.current = true;
                hasCommittedSelectionRef.current = false;
                setFocusedSelection(null);
                setManualDirection(null);
                setSearchQuery(nextVal);
                if (nextVal.trim().length === 0) {
                  restoreDefaultVoiceLangIfNotManual();
                }
                setShowSuggestions(nextVal.trim().length >= 1);
                setActiveSuggestionIndex(-1);
                ensureGeneralDictionaryLoaded();
              }}
              onFocus={() => {
                setIsInputFocused(true);
                ensureGeneralDictionaryLoaded();
                // One-tap auto-clear: if a previous word is sitting in the box and the user taps to search anew,
                // clear immediately and keep cursor active without needing Backspace.
                if (searchQuery.trim().length > 0 && !isActivelyTypingRef.current) {
                  setSearchQuery('');
                  setManualDirection(null);
                  restoreDefaultVoiceLangIfNotManual();
                  setShowSuggestions(false);
                  setActiveSuggestionIndex(-1);
                  setFocusedSelection(null);
                  setOnlineResults([]);
                  setOnlineErrorReason(null);
                  hasCommittedSelectionRef.current = false;
                } else {
                  setShowSuggestions(searchQuery.trim().length >= 1);
                }
                isActivelyTypingRef.current = true;
                alignSearchBoxForMobileKeyboard();
              }}
              onClick={() => {
                // Fallback for mobile browsers where tapping an input after a committed search doesn't re-fire onFocus
                if (hasCommittedSelectionRef.current && searchQuery.trim().length > 0) {
                  setSearchQuery('');
                  setManualDirection(null);
                  restoreDefaultVoiceLangIfNotManual();
                  setShowSuggestions(false);
                  setActiveSuggestionIndex(-1);
                  setFocusedSelection(null);
                  setOnlineResults([]);
                  setOnlineErrorReason(null);
                  hasCommittedSelectionRef.current = false;
                  isActivelyTypingRef.current = true;
                  setIsInputFocused(true);
                  inputRef.current?.focus();
                  alignSearchBoxForMobileKeyboard();
                }
              }}
              onBlur={() => {
                isActivelyTypingRef.current = false;
              }}
              onKeyDown={handleKeyDown}
              placeholder={
                isSearchListening
                  ? searchVoicePhase === 'tr-fallback'
                    ? 'Türkçe dinleniyor, tekrar söyleyin...'
                    : searchVoicePhase === 'tr'
                    ? 'Dinliyor (TUR)...'
                    : 'Dinliyor (İNG)...'
                  : 'Kelime ara...'
              }
              style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
              className={`preplingo-search-input w-full pl-11 py-3.5 rounded-2xl bg-[#ffffff] text-[#0f172a] placeholder:text-[#64748b] text-sm sm:text-base font-medium ${
                searchQuery && !isSearchListening
                  ? 'pr-[92px] sm:pr-[98px]'
                  : 'pr-[132px] sm:pr-[140px]'
              }`}
              autoComplete="off"
              spellCheck="false"
            />
            <div className="absolute right-1.5 inset-y-0 flex items-center gap-1.5">
              {(!searchQuery || isSearchListening) ? (
                <div
                  className={`flex items-center h-8 rounded-full border overflow-hidden whitespace-nowrap shrink-0 transition-colors ${
                    isSearchListening
                      ? 'bg-[#fff1f2] border-[#fda4af]'
                      : 'bg-[#f8fafc] border-[#cbd5e1]'
                  }`}
                >
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleSearchVoiceClick}
                    aria-label={
                      isSearchListening
                        ? 'Sesli aramayı durdur'
                        : `Sesli arama (${voiceSearchLang === 'TR' ? 'Türkçe' : 'İngilizce'})`
                    }
                    title={
                      isSearchListening
                        ? 'Dinliyor... İptal için dokunun'
                        : `Sesli arama (${voiceSearchLang === 'TR' ? 'TUR' : 'İNG'})`
                    }
                    className={`h-full px-2 flex items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer ${
                      isSearchListening
                        ? 'bg-[#e11d48] text-[#ffffff] animate-pulse'
                        : 'text-[#334155] hover:text-[#16a34a] hover:bg-[#ecfdf5]'
                    }`}
                  >
                    <Mic
                      width={15}
                      height={15}
                      fill="none"
                      stroke={isSearchListening ? '#ffffff' : 'currentColor'}
                      className="w-[15px] h-[15px]"
                    />
                  </button>
                  <span
                    aria-hidden="true"
                    className={`w-px h-4 shrink-0 ${
                      isSearchListening ? 'bg-[#fda4af]' : 'bg-[#cbd5e1]'
                    }`}
                  />
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleToggleVoiceLang}
                    aria-label={
                      voiceSearchLang === 'TR'
                        ? 'Sesli arama dili Türkçe. İngilizce için dokunun.'
                        : 'Sesli arama dili İngilizce. Türkçe için dokunun.'
                    }
                    title="Sesli arama dilini değiştir (İNG / TUR)"
                    className={`h-full px-2 text-[11px] font-bold tracking-tight whitespace-nowrap shrink-0 transition-colors active:scale-95 cursor-pointer flex items-center justify-center ${
                      voiceSearchLang === 'TR'
                        ? 'text-[#1e3a8a] hover:bg-[#dbeafe]'
                        : 'text-[#0f172a] hover:bg-[#e2e8f0]'
                    }`}
                  >
                    {voiceSearchLang === 'TR' ? 'TUR' : 'İNG'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setManualDirection(null);
                    restoreDefaultVoiceLangIfNotManual();
                    setShowSuggestions(false);
                    setActiveSuggestionIndex(-1);
                    setFocusedSelection(null);
                    setOnlineResults([]);
                    setOnlineErrorReason(null);
                    hasCommittedSelectionRef.current = false;
                    isActivelyTypingRef.current = true;
                    inputRef.current?.focus();
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#334155] hover:text-[#0f172a] hover:bg-[#e2e8f0] transition-colors cursor-pointer shrink-0"
                  aria-label="Aramayı temizle"
                  title="Temizle"
                >
                  <X width={16} height={16} fill="none" stroke="#334155" className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => handleExplicitSearch()}
                aria-label="Ara"
                title="Ara"
                style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                className="legacy-btn-green flex items-center justify-center w-9 h-9 rounded-full bg-[#16a34a] hover:bg-[#15803d] active:scale-95 text-[#ffffff] shadow-sm transition cursor-pointer shrink-0"
              >
                <ArrowRight
                  width={18}
                  height={18}
                  fill="none"
                  stroke="#ffffff"
                  className="w-[18px] h-[18px]"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {searchVoiceNotice && (
            <div
              role="status"
              aria-live="polite"
              className={`mt-2 px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
                isDark
                  ? 'bg-[#1e293b] border-[#334155] text-[#f8fafc]'
                  : 'bg-[#fffbeb] border-[#fde68a] text-[#92400e]'
              }`}
            >
              <span className="leading-snug">{searchVoiceNotice}</span>
              <button
                type="button"
                onClick={() => setSearchVoiceNotice(null)}
                aria-label="Bildirimi kapat"
                className="p-0.5 rounded-md opacity-70 hover:opacity-100 cursor-pointer shrink-0"
              >
                <X width={14} height={14} fill="none" stroke="currentColor" className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Live Compact Autocomplete Pop-up (While open, main results & banner behind are strictly hidden) */}
          {isDropdownOpen && (
              <div
                ref={dropdownRef}
                onMouseDown={(e) => e.preventDefault()}
                className={`absolute left-0 right-0 top-full mt-1.5 z-50 rounded-2xl shadow-2xl border overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150 ${
                  isDark
                    ? 'bg-[#1e293b] border-[#334155]'
                    : 'bg-[#ffffff] border-[#cbd5e1]'
                }`}
              >
                {suggestions.length > 0 ? (
                  <>
                    <ul
                      role="listbox"
                      className="max-h-[268px] sm:max-h-[340px] overflow-y-auto"
                    >
                      {suggestions.map((sugItem, index) => {
                        const item = sugItem.entry;
                        const isSelected = activeSuggestionIndex === index;
                        const fullPosText = item.posLabel || getPosTurkishLabel(item.partOfSpeech);
                        const compactPosText = fullPosText.split(/[,;/]/)[0].trim() || fullPosText;

                        if (sugItem.mode === 'tr-en') {
                          const groupEntries = sugItem.group.entries;
                          const distinctPos = new Set(
                            groupEntries.map((e) => {
                              const full = e.posLabel || getPosTurkishLabel(e.partOfSpeech);
                              return full.split(/[,;/]/)[0].trim() || full;
                            })
                          );
                          const uniformPos = distinctPos.size === 1 ? Array.from(distinctPos)[0] : null;
                          const wordsPreview = groupEntries.map((e) => e.word).join(', ');

                          return (
                            <li
                              key={sugItem.rowKey}
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => handleSelectSuggestion(sugItem)}
                              className={`flex items-stretch border-b last:border-b-0 cursor-pointer transition-colors ${
                                isDark ? 'border-[#334155]' : 'border-[#e2e8f0]'
                              } ${
                                isSelected
                                  ? isDark
                                    ? 'bg-[#064e3b] text-[#a7f3d0]'
                                    : 'bg-[#ecfdf5] text-[#065f46]'
                                  : isDark
                                  ? 'hover:bg-[#0f172a] active:bg-[#064e3b]'
                                  : 'hover:bg-[#f8fafc] active:bg-[#ecfdf5]'
                              }`}
                            >
                              <div
                                className={`flex-[1.08] min-w-0 border-r text-left flex flex-wrap items-center content-center gap-x-1.5 gap-y-1 px-2.5 sm:px-3 py-2.5 ${
                                  isDark ? 'border-[#334155]' : 'border-[#e2e8f0]'
                                }`}
                              >
                                <span
                                  className={`font-bold font-['Outfit'] text-sm break-words text-left ${
                                    isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                                  }`}
                                >
                                  {sugItem.matchedSense}
                                </span>
                                {uniformPos && (
                                  <span
                                    className={`text-[11px] font-medium shrink-0 ${
                                      isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'
                                    }`}
                                  >
                                    ({uniformPos})
                                  </span>
                                )}
                              </div>
                              <div className="flex-1 min-w-0 px-2.5 sm:px-3 py-2.5 text-left flex items-center">
                                <span
                                  className={`text-xs sm:text-sm font-semibold break-words text-left min-w-0 ${
                                    isDark ? 'text-[#6ee7b7]' : 'text-[#047857]'
                                  }`}
                                >
                                  {wordsPreview}
                                </span>
                              </div>
                            </li>
                          );
                        }

                        return (
                          <React.Fragment key={sugItem.rowKey}>
                            <li
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => handleSelectSuggestion(sugItem)}
                              className={`flex items-stretch border-b last:border-b-0 cursor-pointer transition-colors ${
                                isDark ? 'border-[#334155]' : 'border-[#e2e8f0]'
                              } ${
                                isSelected
                                  ? isDark
                                    ? 'bg-[#064e3b] text-[#a7f3d0]'
                                    : 'bg-[#ecfdf5] text-[#065f46]'
                                  : isDark
                                  ? 'hover:bg-[#0f172a] active:bg-[#064e3b]'
                                  : 'hover:bg-[#f8fafc] active:bg-[#ecfdf5]'
                              }`}
                            >
                              <div
                                className={`flex-[1.08] min-w-0 border-r text-left flex flex-wrap items-center content-center gap-x-1.5 gap-y-1 px-2.5 sm:px-3 py-2.5 ${
                                  isDark ? 'border-[#334155]' : 'border-[#e2e8f0]'
                                }`}
                              >
                                <span
                                  className={`font-bold font-['Outfit'] text-sm break-words text-left ${
                                    isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                                  }`}
                                >
                                  {item.word}
                                </span>
                                <span
                                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 leading-none ${getPosBadgeClass(
                                    item.partOfSpeech
                                  )}`}
                                >
                                  {compactPosText}
                                </span>
                              </div>
                              <div className="flex-1 min-w-0 px-2.5 sm:px-3 py-2.5 text-left flex items-center">
                                <span
                                  className={`text-xs sm:text-sm font-medium break-words text-left min-w-0 ${
                                    isDark ? 'text-[#cbd5e1]' : 'text-[#334155]'
                                  }`}
                                >
                                  {item.trMeaning}
                                </span>
                              </div>
                            </li>
                            {index === 0 && showHomographTrHint && (
                              <li role="presentation">
                                {renderHomographTrStrip('dropdown')}
                              </li>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </ul>

                    {/* Footer Action: Close dropdown & reveal full list + filters */}
                    <button
                      type="button"
                      onClick={handleShowAllAndFilters}
                      className={`w-full px-4 py-2.5 border-t text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        isDark
                          ? 'bg-[#0f172a] border-[#334155] text-[#34d399] hover:bg-[#064e3b]'
                          : 'bg-[#f8fafc] border-[#e2e8f0] text-[#15803d] hover:bg-[#ecfdf5]'
                      }`}
                    >
                      <Filter width={13} height={13} fill="none" stroke="currentColor" className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Filtreleri ve Tümünü Gör
                        {totalCombinedResultCount > 0 ? ` (${totalCombinedResultCount})` : ''}
                      </span>
                      <ArrowRight width={13} height={13} fill="none" stroke="currentColor" className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </>
                ) : (
                  <div className="p-3.5 bg-[#ecfdf5] dark:bg-[#022c22] space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#065f46] dark:text-[#6ee7b7]">
                      <Sparkles width={14} height={14} fill="none" stroke="#10b981" className="w-3.5 h-3.5 shrink-0" />
                      <span>Bunu mu demek istediniz?</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {didYouMeanSuggestions.map((sug) => (
                        <button
                          key={sug.word}
                          type="button"
                          onClick={() => handleSelectDidYouMean(sug.word)}
                          className="px-3 py-1.5 rounded-xl bg-[#ffffff] dark:bg-[#1e293b] hover:bg-[#16a34a] hover:text-[#ffffff] dark:hover:bg-[#16a34a] dark:hover:text-[#ffffff] text-[#0f172a] dark:text-[#f8fafc] border border-[#10b981] dark:border-[#34d399] text-xs font-bold shadow-2xs transition-all cursor-pointer active:scale-95 inline-flex items-center gap-1"
                        >
                          <span>{sug.word}</span>
                          <ArrowUpRight width={12} height={12} fill="none" stroke="currentColor" className="w-3 h-3 opacity-70" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
        </form>
      </div>

      {/* Main Content Controls & Results (strictly hidden while floating dropdown is open to prevent overlapping lists) */}
      {!isDropdownOpen && (
      <>
      <div className="space-y-3">
        {/* Feedback Card right below the Search Bar when local dictionaries have 0 matches (>= 2 chars) */}
        {!hasLocalResults && onlineResults.length === 0 && searchQuery.trim().length >= 2 && (
          <div className="pt-1 space-y-2.5">
            {/* Offline "Bunu mu demek istediniz?" Levenshtein Suggestion Chips when dropdown is closed */}
            {didYouMeanSuggestions.length > 0 &&
              !isOnlineLoading &&
              !(showSuggestions && isInputFocused && suggestions.length === 0) && (
              <div className="rounded-2xl p-4 bg-[#ecfdf5] dark:bg-[#022c22] border border-[#a7f3d0] dark:border-[#065f46] space-y-2.5 animate-in fade-in duration-150">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#065f46] dark:text-[#6ee7b7]">
                  <Sparkles width={15} height={15} fill="none" stroke="#10b981" className="w-4 h-4 shrink-0" />
                  <span>Bunu mu demek istediniz?</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {didYouMeanSuggestions.map((sug) => (
                    <button
                      key={sug.word}
                      type="button"
                      onClick={() => handleSelectDidYouMean(sug.word)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#ffffff] dark:bg-[#1e293b] hover:bg-[#16a34a] hover:text-[#ffffff] dark:hover:bg-[#16a34a] dark:hover:text-[#ffffff] text-[#0f172a] dark:text-[#f8fafc] border border-[#10b981] dark:border-[#34d399] text-xs sm:text-sm font-bold shadow-2xs transition-all cursor-pointer active:scale-95 inline-flex items-center gap-1.5"
                    >
                      <span>{sug.word}</span>
                      <ArrowUpRight width={13} height={13} fill="none" stroke="currentColor" className="w-3.5 h-3.5 opacity-70" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!isOnline ||
            (typeof navigator !== 'undefined' && navigator.onLine === false) ||
            onlineErrorReason === 'offline' ||
            onlineErrorReason === 'network_error' ? (
              <div className="rounded-2xl p-4 sm:p-5 bg-[#fffbeb] dark:bg-[#451a03] border border-[#fde68a] dark:border-[#92400e] flex flex-col sm:flex-row items-center sm:items-start gap-3 text-center sm:text-left animate-in fade-in duration-150">
                <div className="w-10 h-10 rounded-full bg-[#fef3c7] dark:bg-[#78350f] flex items-center justify-center shrink-0">
                  <WifiOff width={20} height={20} fill="none" stroke="#d97706" className="w-5 h-5" />
                </div>
                <div className="flex-1 space-y-1">
                  <p className="text-sm font-semibold text-[#0f172a] dark:text-[#ffffff] leading-relaxed">
                    &lsquo;{searchQuery.trim()}&rsquo; yerel sözlüklerde bulunamadı. Çevrimiçi sözlükte aramak için internet bağlantınızı açın.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setOnlineResults([]);
                    setOnlineErrorReason(null);
                  }}
                  className="px-3.5 py-2 bg-[#ffffff] dark:bg-[#1e293b] border border-[#fde68a] dark:border-[#92400e] text-[#334155] dark:text-[#e2e8f0] rounded-xl text-xs font-semibold hover:bg-[#fef3c7] dark:hover:bg-[#334155] transition-colors shrink-0 cursor-pointer"
                >
                  Temizle
                </button>
              </div>
            ) : isOnlineLoading || !isGeneralDictLoaded || onlineErrorReason === null ? (
              <div className="rounded-2xl p-4 sm:p-5 bg-[#eef2ff] dark:bg-[#1e1b4b] border border-[#c7d2fe] dark:border-[#3730a3] flex items-center gap-3 animate-in fade-in duration-150">
                <Loader2 width={20} height={20} fill="none" stroke="#4f46e5" className="w-5 h-5 animate-spin shrink-0" />
                <div className="text-left">
                  <p className="text-sm font-bold text-[#0f172a] dark:text-[#ffffff]">
                    Çevrimiçi sözlükte aranıyor...
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#cbd5e1]">
                    &lsquo;{searchQuery.trim()}&rsquo; için Türkçe anlam ve örnek cümle getiriliyor.
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl p-4 sm:p-5 bg-[#f8fafc] dark:bg-[#0f172a] border border-[#e2e8f0] dark:border-[#334155] flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left animate-in fade-in duration-150">
                <div className="flex items-center gap-3">
                  <BookOpen width={20} height={20} fill="none" stroke="#64748b" className="w-5 h-5 shrink-0" />
                  <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                    Kelime bulunamadı.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCefrFilter('Tümü');
                    setPosFilter('all');
                  }}
                  style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                  className="legacy-btn-green px-3.5 py-2 bg-[#16a34a] text-[#ffffff] rounded-xl text-xs font-semibold hover:bg-[#15803d] transition-colors shrink-0 cursor-pointer"
                >
                  Aramayı Temizle
                </button>
              </div>
            )}
          </div>
        )}

        {/* Filter Controls Row: CEFR Level & Part of Speech (shown during active search when not viewing single focused word) */}
        {hasSearchQuery && focusedSelection === null && (
        <div
          className={`rounded-3xl p-3.5 sm:p-4 border shadow-xs transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
            isDark
              ? 'bg-[#1e293b] border-[#334155]'
              : 'bg-[#ffffff] border-[#e2e8f0]'
          }`}
        >
          {/* CEFR Level Segmented Control Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#f1f5f9] dark:bg-[#0f172a] rounded-2xl w-full sm:w-auto">
            {(['Tümü', 'A1-A2', 'B1-B2'] as CefrFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setFocusedSelection(null);
                  setCefrFilter(tab);
                }}
                style={cefrFilter === tab ? { backgroundColor: '#16a34a', color: '#ffffff' } : undefined}
                className={`flex-1 sm:flex-initial px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold text-center whitespace-nowrap transition-all cursor-pointer border ${
                  cefrFilter === tab
                    ? 'legacy-btn-green bg-[#16a34a] text-[#ffffff] border-[#16a34a] shadow-sm'
                    : 'bg-[#ffffff] dark:bg-[#1e293b] text-[#475569] dark:text-[#94a3b8] border-[#86efac] dark:border-[#15803d] hover:bg-[#ecfdf5] dark:hover:bg-[#064e3b]/40 hover:text-[#0f172a] dark:hover:text-[#f8fafc]'
                }`}
              >
                {tab === 'Tümü' ? 'Tüm Seviyeler' : tab}
              </button>
            ))}
          </div>

          {/* Part of Speech Filter - HIGH CONTRAST ACTIVE STATE */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 w-full lg:w-auto">
            <span className="text-[#475569] dark:text-[#94a3b8] font-bold shrink-0 sm:mr-1 text-xs flex items-center gap-1">
              <Filter width={12} height={12} fill="none" stroke="#16a34a" className="w-3 h-3 shrink-0" />
              <span>Tür:</span>
            </span>
            <div className="grid grid-cols-5 gap-1.5 w-full sm:flex sm:flex-wrap sm:items-center sm:w-auto">
              {[
                { id: 'all', label: 'Tümü' },
                { id: 'noun', label: 'İsim' },
                { id: 'verb', label: 'Fiil' },
                { id: 'adjective', label: 'Sıfat' },
                { id: 'adverb', label: 'Zarf' },
              ].map((p) => {
                const isActive = posFilter === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setFocusedSelection(null);
                      setPosFilter(p.id as PosFilter);
                    }}
                    style={isActive ? { backgroundColor: '#16a34a', color: '#ffffff' } : undefined}
                    className={`px-1 sm:px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold text-center whitespace-nowrap tracking-tight transition-all cursor-pointer border ${
                      isActive
                        ? 'legacy-btn-green bg-[#16a34a] text-[#ffffff] border-[#16a34a] shadow-md'
                        : 'bg-[#f1f5f9] dark:bg-[#0f172a] text-[#475569] dark:text-[#94a3b8] border-[#86efac] dark:border-[#15803d] hover:bg-[#ecfdf5] dark:hover:bg-[#064e3b]/50'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        )}

        {/* Source / Loading Status Line (strictly hidden whenever Tier 1 Prep Cards matched or focused single Tier 1 card) */}
        {hasSearchQuery &&
          !isShowingPrepTier &&
          focusedSelection?.mode !== 'prep-single' &&
          (isOnlineLoading || isFromOnlineDict || isFromGeneralDict) && (
          <div className="pt-2 border-t border-[#f1f5f9] dark:border-[#334155] text-xs text-[#475569] dark:text-[#94a3b8]">
            {isOnlineLoading ? (
              <span className="flex items-center gap-1.5 font-medium text-[#16a34a] dark:text-[#34d399]">
                <Loader2 width={14} height={14} fill="none" stroke="#16a34a" className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Çevrimiçi sözlükte aranıyor...</span>
              </span>
            ) : isFromOnlineDict ? (
              <span className="flex items-center gap-1.5 font-medium text-[#0f766e] dark:text-[#5eead4]">
                <Globe width={14} height={14} fill="none" stroke="#14b8a6" className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Yerel listede bulunamadı, <strong className="font-bold">Çevrimiçi Sözlük 🌐</strong> üzerinden sonuç gösteriliyor
                </span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 font-medium text-[#0369a1] dark:text-[#7dd3fc]">
                <span className="w-2 h-2 rounded-full bg-[#0ea5e9] animate-pulse" />
                <span>
                  Hazırlık kartlarında bulunamadı, <strong className="font-bold">Çevrimdışı Sözlük</strong> üzerinden sonuç gösteriliyor
                </span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Return-to-English link when viewing homograph TR->EN results */}
      {hasSearchQuery && !isDropdownOpen && showReturnToEnglishHint && (
        <div
          className={`w-full rounded-2xl px-3.5 py-2 border text-xs sm:text-sm flex items-center justify-between gap-2 ${
            isDark
              ? 'bg-[#1e293b] border-[#334155] text-[#cbd5e1]'
              : 'bg-[#ffffff] border-[#cbd5e1] text-[#334155]'
          }`}
        >
          <span className="min-w-0 truncate">
            Türkçe &ldquo;<span className={`font-bold ${isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'}`}>{homographQueryTrimmed}</span>&rdquo; sonuçları
          </span>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleReturnToEnglishMeaning}
            className={`shrink-0 whitespace-nowrap font-bold hover:underline cursor-pointer text-xs ${
              isDark ? 'text-[#34d399]' : 'text-[#15803d]'
            }`}
          >
            ← İngilizce anlamına dön
          </button>
        </div>
      )}

      {/* Empty Search -> 3 Daily Cards | Focused Selection -> Single Focused Card | Tier 1 -> Prep Cards | Tier 2 -> 50/50 Table */}
      {!hasSearchQuery ? (
        <DailyDictionaryCards
          words={words}
          favoriteWordsLower={resolvedFavoriteWordsLower}
          onToggleFavorite={onToggleFavorite}
          darkMode={isDark}
        />
      ) : focusedSelection !== null ? (
        /* SINGLE FOCUSED WORD VIEW (from clicking a dropdown suggestion or Tier-2 row) */
        <div className="space-y-3 animate-in fade-in duration-150">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFocusedSelection(null)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer active:scale-95 ${
                isDark
                  ? 'bg-[#1e293b] border-[#334155] text-[#34d399] hover:bg-[#0f172a]'
                  : 'bg-[#ffffff] border-[#cbd5e1] text-[#15803d] hover:bg-[#ecfdf5]'
              }`}
            >
              <ArrowLeft width={14} height={14} fill="none" stroke="currentColor" className="w-3.5 h-3.5 shrink-0" />
              <span>Filtreleri ve Tüm Sonuçları Gör</span>
            </button>
          </div>

          {focusedSelection.mode === 'prep-single' ? (
            (() => {
              const item = focusedSelection.entry;
              const itemWordLower = toEnglishLookupLower(item.word.trim());
              const isSpeakingWord = speakingId === `focus-word-${item.id}`;
              const isSpeakingEx = speakingId === `focus-ex-${item.id}`;
              const isFav = Boolean(
                item.isFavorite ||
                  favoriteIds?.has(item.id) ||
                  resolvedFavoriteWordsLower.has(itemWordLower)
              );
              const hasPrepExample = Boolean(item.enExample && item.enExample.trim().length > 0);
              const hasCollocations = Boolean(
                Array.isArray(item.collocations) &&
                  item.collocations.length > 0 &&
                  item.collocations.some((c) => typeof c === 'string' && c.trim().length > 0)
              );
              const hasTip = Boolean(item.academicNote && item.academicNote.trim().length > 0);
              const secondarySenses =
                item.partOfSpeech === 'preposition'
                  ? []
                  : getSecondaryPosMeaningsForPrepWord(
                      item.word,
                      item.partOfSpeech
                    );

              return (
                <article
                  id={`word-card-${item.id}`}
                  className={`rounded-3xl p-5 border shadow-xs transition-all ${
                    isDark
                      ? 'bg-[#1e293b] border-[#34d399]'
                      : 'bg-[#ffffff] border-[#10b981]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2
                          className={`text-xl sm:text-2xl font-bold font-['Outfit'] tracking-tight break-words ${
                            isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                          }`}
                        >
                          {item.word}
                        </h2>
                        <button
                          type="button"
                          onClick={() => handleSpeakEnglish(item.word, `focus-word-${item.id}`)}
                          className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                            isSpeakingWord
                              ? isDark
                                ? 'text-[#818cf8] bg-[#1e1b4b] animate-pulse'
                                : 'text-[#4f46e5] bg-[#eef2ff] animate-pulse'
                              : isDark
                              ? 'text-[#94a3b8] hover:text-[#818cf8] hover:bg-[#0f172a]'
                              : 'text-[#64748b] hover:text-[#4f46e5] hover:bg-[#eef2ff]'
                          }`}
                          title="İngilizce telaffuzu dinle"
                          aria-label={`İngilizce telaffuz: ${item.word}`}
                        >
                          <Volume2 width={18} height={18} fill="none" stroke="currentColor" className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-lg tracking-wide ${getCefrBadgeClass(
                            item.cefrLevel
                          )}`}
                        >
                          {item.cefrLevel}
                        </span>
                        <span
                          className={`text-[11px] px-2.5 py-0.5 rounded-lg ${getPosBadgeClass(
                            item.partOfSpeech
                          )}`}
                        >
                          {item.posLabel || getPosTurkishLabel(item.partOfSpeech)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {renderReportFlagButton({
                        word: item.word,
                        meaning: item.trMeaning || item.meaning || '',
                        layer: getWordReportLayer(item),
                      })}
                      {renderFavoriteHeartButton(isFav, () =>
                        handleSaveToDefterim(item.id, item)
                      )}
                    </div>
                  </div>

                  <VerbConjugationBadge
                    word={item.word}
                    type={item.type}
                    partOfSpeech={item.partOfSpeech}
                    className="mt-2.5"
                  />

                  <p
                    className={`mt-3 text-base font-semibold leading-relaxed ${
                      isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                    }`}
                  >
                    {item.trMeaning}
                  </p>

                  {secondarySenses.length > 0 && (
                    <div
                      className={`mt-2.5 text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border leading-relaxed ${
                        isDark
                          ? 'bg-[#0f172a] border-[#334155] text-[#cbd5e1]'
                          : 'bg-[#f1f5f9] border-[#cbd5e1] text-[#334155]'
                      }`}
                    >
                      <span className={`font-bold ${isDark ? 'text-[#e2e8f0]' : 'text-[#0f172a]'}`}>
                        Diğer Anlamlar
                      </span>{' '}
                      <span>
                        ({secondarySenses.map((s) => `${s.posLabel}: ${s.meanings}`).join(' • ')})
                      </span>
                    </div>
                  )}

                  {hasPrepExample && (
                    <div
                      className={`mt-3.5 rounded-2xl p-3.5 sm:p-4 border space-y-1.5 ${
                        isDark ? 'bg-[#0f172a] border-[#334155]' : 'bg-[#f8fafc] border-[#e2e8f0]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-sm font-semibold leading-relaxed ${isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'}`}>
                          &ldquo;{item.enExample}&rdquo;
                        </p>
                        <button
                          type="button"
                          onClick={() => handleSpeakEnglish(item.enExample, `focus-ex-${item.id}`)}
                          className={`p-1.5 shrink-0 rounded-xl transition-colors cursor-pointer ${
                            isSpeakingEx
                              ? 'text-[#16a34a] animate-pulse'
                              : isDark
                              ? 'text-[#94a3b8] hover:text-[#34d399]'
                              : 'text-[#475569] hover:text-[#16a34a]'
                          }`}
                          title="İngilizce örnek cümleyi dinle"
                        >
                          <Volume2 width={16} height={16} fill="none" stroke="currentColor" className="w-4 h-4" />
                        </button>
                      </div>
                      {item.trExample && item.trExample.trim().length > 0 && (
                        <p className={`text-xs sm:text-sm italic ${isDark ? 'text-[#94a3b8]' : 'text-[#475569]'}`}>
                          &ldquo;{item.trExample}&rdquo;
                        </p>
                      )}
                    </div>
                  )}

                  {hasTip && (
                    <div
                      className={`mt-3 flex items-start gap-2.5 text-xs p-3.5 rounded-2xl border ${
                        isDark
                          ? 'bg-[#451a03] border-[#92400e] text-[#fef3c7]'
                          : 'bg-[#fffbeb] border-[#fde68a] text-[#451a03]'
                      }`}
                    >
                      <Sparkles width={16} height={16} fill="none" stroke="#d97706" className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <strong className={`font-bold block mb-0.5 ${isDark ? 'text-[#fde68a]' : 'text-[#451a03]'}`}>
                          Hazırlık Sınavı İpucu:
                        </strong>
                        {renderAcademicNoteContent(
                          item.academicNote,
                          isDark ? 'text-[#fef3c7]' : 'text-[#78350f]'
                        )}
                      </div>
                    </div>
                  )}

                  {hasCollocations && item.collocations && (
                    <div className="mt-3 text-xs">
                      <span className={`font-bold block mb-1.5 ${isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'}`}>
                        Sık Kullanılan Birlikte Kullanımlar (Collocations):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {item.collocations.filter(Boolean).map((col, colIdx) => (
                          <span
                            key={colIdx}
                            className={`px-2.5 py-1 rounded-xl border font-mono text-[11px] shadow-2xs ${
                              isDark
                                ? 'bg-[#0f172a] border-[#334155] text-[#f8fafc]'
                                : 'bg-[#f8fafc] border-[#e2e8f0] text-[#0f172a]'
                            }`}
                          >
                            {col}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {onPracticeWord && (
                    <div className="mt-3 pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => onPracticeWord(item)}
                        className={`text-xs font-bold hover:underline flex items-center gap-1.5 cursor-pointer ${
                          isDark ? 'text-[#818cf8]' : 'text-[#4f46e5]'
                        }`}
                      >
                        <Mic width={14} height={14} fill="none" stroke="currentColor" className="w-3.5 h-3.5" />
                        <span>Telaffuz Testi Yap</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })()
          ) : focusedSelection.mode === 'en-tr-single' ? (
            (() => {
              const item = focusedSelection.entry;
              const canonicalFavId = item.isGeneralDict
                ? `offline_${toEnglishLookupLower(item.word.trim())}`
                : item.isOnlineDict
                ? `online_${toEnglishLookupLower(item.word.trim())}`
                : item.id;
              const isFav = Boolean(
                item.isFavorite ||
                  favoriteIds?.has(item.id) ||
                  favoriteIds?.has(canonicalFavId) ||
                  resolvedFavoriteWordsLower.has(toEnglishLookupLower(item.word.trim()))
              );
              const isSpeakingWord = speakingId === `focus-word-${item.id}`;
              const fullPosText = item.posLabel || getPosTurkishLabel(item.partOfSpeech);

              return (
                <article
                  id={`word-card-${item.id}`}
                  className={`rounded-3xl p-5 border shadow-xs transition-all ${
                    isDark
                      ? 'bg-[#1e293b] border-[#334155]'
                      : 'bg-[#ffffff] border-[#cbd5e1]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2
                          className={`text-xl sm:text-2xl font-bold font-['Outfit'] tracking-tight break-words ${
                            isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                          }`}
                        >
                          {item.word}
                        </h2>
                        <button
                          type="button"
                          onClick={() => handleSpeakEnglish(item.word, `focus-word-${item.id}`)}
                          className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                            isSpeakingWord
                              ? isDark
                                ? 'text-[#818cf8] bg-[#1e1b4b] animate-pulse'
                                : 'text-[#4f46e5] bg-[#eef2ff] animate-pulse'
                              : isDark
                              ? 'text-[#94a3b8] hover:text-[#818cf8] hover:bg-[#0f172a]'
                              : 'text-[#64748b] hover:text-[#4f46e5] hover:bg-[#eef2ff]'
                          }`}
                          title="İngilizce telaffuzu dinle"
                          aria-label={`İngilizce telaffuz: ${item.word}`}
                        >
                          <Volume2 width={18} height={18} fill="none" stroke="currentColor" className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-[#f0f9ff] dark:bg-[#082f49] text-[#0369a1] dark:text-[#7dd3fc] border border-[#7dd3fc] dark:border-[#075985] inline-flex items-center gap-1">
                          <BookOpen width={12} height={12} fill="none" stroke="currentColor" className="w-3 h-3" />
                          <span>Çevrimdışı Sözlük</span>
                        </span>
                        <span className={`text-[11px] px-2.5 py-0.5 rounded-lg ${getPosBadgeClass(item.partOfSpeech)}`}>
                          {fullPosText}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {renderReportFlagButton({
                        word: item.word,
                        meaning: item.trMeaning || item.meaning || '',
                        layer: getWordReportLayer(item),
                      })}
                      {renderFavoriteHeartButton(isFav, () =>
                        handleSaveToDefterim(canonicalFavId, item)
                      )}
                    </div>
                  </div>

                  <p
                    className={`mt-3.5 pt-3 border-t text-base font-semibold leading-relaxed ${
                      isDark
                        ? 'border-[#334155] text-[#f8fafc]'
                        : 'border-[#e2e8f0] text-[#0f172a]'
                    }`}
                  >
                    {item.trMeaning}
                  </p>
                </article>
              );
            })()
          ) : (
            (() => {
              const group = focusedSelection.group;
              return (
                <article
                  id={`word-card-${group.rowKey}`}
                  className={`rounded-3xl p-5 border shadow-xs space-y-3.5 transition-all ${
                    isDark
                      ? 'bg-[#1e293b] border-[#334155]'
                      : 'bg-[#ffffff] border-[#cbd5e1]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e2e8f0] dark:border-[#334155]">
                    <div className="min-w-0">
                      <h2
                        className={`text-lg sm:text-xl font-bold font-['Outfit'] tracking-tight ${
                          isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                        }`}
                      >
                        {group.matchedSense}
                      </h2>
                      {group.entries[0]?.id.startsWith('homograph_tr_') &&
                        group.entries[0]?.academicNote && (
                          <p
                            className={`text-xs sm:text-sm mt-0.5 ${
                              isDark ? 'text-[#94a3b8]' : 'text-[#475569]'
                            }`}
                          >
                            {group.entries[0].academicNote}
                          </p>
                        )}
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-[#f0f9ff] dark:bg-[#082f49] text-[#0369a1] dark:text-[#7dd3fc] border border-[#7dd3fc] dark:border-[#075985] inline-flex items-center gap-1">
                      <BookOpen width={12} height={12} fill="none" stroke="currentColor" className="w-3 h-3" />
                      <span>
                        {group.entries[0]?.id.startsWith('homograph_tr_')
                          ? 'Eş Yazılışlı (TR→EN)'
                          : 'Çevrimdışı Sözlük'}
                      </span>
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {[
                      ...group.entries.filter((e) => !e.isGeneralDict && !e.isOnlineDict),
                      ...group.entries.filter((e) => e.isGeneralDict || e.isOnlineDict),
                    ].map((entry) => {
                      const cid = entry.id.startsWith('homograph_tr_')
                        ? entry.id
                        : entry.isGeneralDict
                        ? `offline_${toEnglishLookupLower(entry.word.trim())}`
                        : entry.id;
                      const entryIsFav = Boolean(
                        entry.isFavorite ||
                          favoriteIds?.has(entry.id) ||
                          favoriteIds?.has(cid) ||
                          resolvedFavoriteWordsLower.has(toEnglishLookupLower(entry.word.trim()))
                      );
                      const isSpeakingEntry = speakingId === `focus-tr-${group.rowKey}-${entry.id}`;
                      const entryPosText = entry.posLabel || getPosTurkishLabel(entry.partOfSpeech);
                      const fullTrMeaning = (entry.trMeaning || entry.meaning || '').trim();

                      return (
                        <div
                          key={entry.id}
                          className={`rounded-2xl px-3.5 py-3 border flex items-start justify-between gap-2.5 ${
                            isDark
                              ? 'bg-[#0f172a] border-[#334155]'
                              : 'bg-[#f8fafc] border-[#e2e8f0]'
                          }`}
                        >
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span
                                className={`text-base sm:text-lg font-bold font-['Outfit'] tracking-tight break-words ${
                                  isDark ? 'text-[#6ee7b7]' : 'text-[#047857]'
                                }`}
                              >
                                {entry.word}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSpeakEnglish(entry.word, `focus-tr-${group.rowKey}-${entry.id}`);
                                }}
                                className={`p-1.5 rounded-xl transition-colors cursor-pointer shrink-0 ${
                                  isSpeakingEntry
                                    ? isDark
                                      ? 'text-[#818cf8] bg-[#1e1b4b] animate-pulse'
                                      : 'text-[#4f46e5] bg-[#eef2ff] animate-pulse'
                                    : isDark
                                    ? 'text-[#94a3b8] hover:text-[#818cf8] hover:bg-[#1e293b]'
                                    : 'text-[#64748b] hover:text-[#4f46e5] hover:bg-[#eef2ff]'
                                }`}
                                title="İngilizce telaffuzu dinle"
                                aria-label={`İngilizce telaffuz: ${entry.word}`}
                              >
                                <Volume2 width={16} height={16} fill="none" stroke="currentColor" className="w-4 h-4" />
                              </button>
                              <span
                                className={`text-[10px] sm:text-[11px] px-2 py-0.5 rounded-md shrink-0 ${getPosBadgeClass(
                                  entry.partOfSpeech
                                )}`}
                              >
                                {entryPosText}
                              </span>
                            </div>

                            {fullTrMeaning && (
                              <p
                                className={`text-xs sm:text-sm leading-snug break-words min-w-0 text-left ${
                                  isDark ? 'text-[#94a3b8]' : 'text-[#475569]'
                                }`}
                              >
                                {fullTrMeaning}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {renderReportFlagButton({
                              word: entry.word,
                              meaning: entry.trMeaning || group.matchedSense,
                              layer: getWordReportLayer(entry, isHomographTrMode),
                            })}
                            {renderFavoriteHeartButton(entryIsFav, () =>
                              handleSaveToDefterim(cid, entry)
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })()
          )}
          {!isDropdownOpen &&
            showHomographTrHint &&
            focusedSelection.mode !== 'tr-en-single' &&
            renderHomographTrStrip('card')}
        </div>
      ) : isShowingPrepTier ? (
        /* TIER 1 ONLY: Matching Prep Cards (Tier-2 table & offline banner completely hidden) */
        <>
          <div className="space-y-3">
            {activePrepCards.slice(0, visibleBatchCount).map((item, idx) => {
              const trimmedLower = toEnglishLookupLower(searchQuery.trim());
              const itemWordLower = toEnglishLookupLower(item.word.trim());
              const isExactMatch =
                effectiveDirection === 'en-tr' && itemWordLower === trimmedLower;
              const isDefaultOpen =
                activePrepCards.length <= 3 || (idx === 0 && isExactMatch);
              const isManuallyToggled = expandedCardId === item.id;
              const showFullDetails = isDefaultOpen || isManuallyToggled;

              const isSpeakingWord = speakingId === `prep-word-${item.id}`;
              const isSpeakingEx = speakingId === `prep-ex-${item.id}`;
              const isHighlighted = highlightedWordId === item.id;
              const canonicalFavId = item.isGeneralDict
                ? `offline_${itemWordLower}`
                : item.id;
              const isFav = Boolean(
                item.isFavorite ||
                  favoriteIds?.has(item.id) ||
                  favoriteIds?.has(canonicalFavId) ||
                  resolvedFavoriteWordsLower.has(itemWordLower)
              );
              const hasPrepExample = Boolean(
                item.enExample && item.enExample.trim().length > 0
              );
              const hasCollocations = Boolean(
                Array.isArray(item.collocations) &&
                  item.collocations.length > 0 &&
                  item.collocations.some((c) => typeof c === 'string' && c.trim().length > 0)
              );
              const hasTip = Boolean(
                item.academicNote && item.academicNote.trim().length > 0
              );
              const hasExtraDrawer =
                hasPrepExample || hasTip || hasCollocations || Boolean(onPracticeWord);
              const secondarySenses =
                item.isGeneralDict || item.partOfSpeech === 'preposition'
                  ? []
                  : getSecondaryPosMeaningsForPrepWord(
                      item.word,
                      item.partOfSpeech
                    );

              return (
                <React.Fragment key={item.id}>
                  <article
                    id={`word-card-${item.id}`}
                  className={`rounded-3xl p-4 sm:p-5 border shadow-xs transition-all ${
                    isHighlighted
                      ? isDark
                        ? 'bg-[#064e3b] border-[#34d399]'
                        : 'bg-[#ecfdf5] border-[#10b981]'
                      : isDark
                      ? 'bg-[#1e293b] border-[#334155]'
                      : 'bg-[#ffffff] border-[#e2e8f0]'
                  }`}
                >
                  {/* Card Header: English Word + Audio + CEFR & POS Badges + Deftere Ekle */}
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2
                          className={`text-xl sm:text-2xl font-bold font-['Outfit'] tracking-tight break-words ${
                            isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                          }`}
                        >
                          {item.word}
                        </h2>
                        <button
                          type="button"
                          onClick={() => handleSpeakEnglish(item.word, `prep-word-${item.id}`)}
                          className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                            isSpeakingWord
                              ? isDark
                                ? 'text-[#818cf8] bg-[#1e1b4b] animate-pulse'
                                : 'text-[#4f46e5] bg-[#eef2ff] animate-pulse'
                              : isDark
                              ? 'text-[#94a3b8] hover:text-[#818cf8] hover:bg-[#0f172a]'
                              : 'text-[#64748b] hover:text-[#4f46e5] hover:bg-[#eef2ff]'
                          }`}
                          title="İngilizce kelime telaffuzunu dinle"
                          aria-label={`İngilizce telaffuz: ${item.word}`}
                        >
                          <Volume2
                            width={18}
                            height={18}
                            fill="none"
                            stroke="currentColor"
                            className="w-4 h-4"
                          />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-lg tracking-wide ${getCefrBadgeClass(
                            item.cefrLevel
                          )}`}
                        >
                          {item.cefrLevel}
                        </span>
                        <span
                          className={`text-[11px] px-2.5 py-0.5 rounded-lg ${getPosBadgeClass(
                            item.partOfSpeech
                          )}`}
                        >
                          {item.posLabel || getPosTurkishLabel(item.partOfSpeech)}
                        </span>
                        {item.isCustom && (
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                              isDark
                                ? 'bg-[#0f172a] text-[#cbd5e1]'
                                : 'bg-[#e2e8f0] text-[#475569]'
                            }`}
                          >
                            Özel
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {renderReportFlagButton({
                        word: item.word,
                        meaning: item.trMeaning || item.meaning || '',
                        layer: getWordReportLayer(item),
                      })}
                      {renderFavoriteHeartButton(isFav, () =>
                        handleSaveToDefterim(canonicalFavId, item)
                      )}
                    </div>
                  </div>

                  {/* Verb Conjugation (V1 / V2 / V3) */}
                  <VerbConjugationBadge
                    word={item.word}
                    type={item.type}
                    partOfSpeech={item.partOfSpeech}
                    className="mt-2.5"
                  />

                  {/* Primary Turkish Meaning */}
                  <p
                    className={`mt-3 text-sm sm:text-base font-semibold leading-relaxed ${
                      isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                    }`}
                  >
                    {item.trMeaning}
                  </p>

                  {/* Merged Tier-2 Different-POS Meanings inside Tier-1 Card */}
                  {secondarySenses.length > 0 && (
                    <div
                      className={`mt-2.5 text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border leading-relaxed ${
                        isDark
                          ? 'bg-[#0f172a] border-[#334155] text-[#cbd5e1]'
                          : 'bg-[#f1f5f9] border-[#cbd5e1] text-[#334155]'
                      }`}
                    >
                      <span
                        className={`font-bold ${
                          isDark ? 'text-[#e2e8f0]' : 'text-[#0f172a]'
                        }`}
                      >
                        Diğer Anlamlar
                      </span>{' '}
                      <span>
                        ({secondarySenses.map((s) => `${s.posLabel}: ${s.meanings}`).join(' • ')})
                      </span>
                    </div>
                  )}

                  {/* Toggle Button for collapsed cards in longer prefix lists */}
                  {hasExtraDrawer && !isDefaultOpen && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCardId(isManuallyToggled ? null : item.id)
                      }
                      className={`mt-3 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        isDark
                          ? 'text-[#34d399] hover:text-[#6ee7b7]'
                          : 'text-[#16a34a] hover:text-[#15803d]'
                      }`}
                    >
                      <span>
                        {showFullDetails
                          ? 'Detayları Gizle'
                          : 'Örnek Cümle ve Sınav İpucunu Gör'}
                      </span>
                      {showFullDetails ? (
                        <ChevronUp width={14} height={14} fill="none" stroke="currentColor" className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown width={14} height={14} fill="none" stroke="currentColor" className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}

                  {/* Rich Prep Details: Example Sentence + Exam Tip + Collocations + Pronunciation */}
                  {showFullDetails && hasExtraDrawer && (
                    <div
                      data-swipe-lock="true"
                      className="mt-3.5 space-y-3 animate-in fade-in duration-150"
                    >
                      {hasPrepExample && (
                        <div
                          className={`rounded-2xl p-3.5 sm:p-4 border space-y-1.5 ${
                            isDark
                              ? 'bg-[#0f172a] border-[#334155]'
                              : 'bg-[#f8fafc] border-[#e2e8f0]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p
                              className={`text-sm font-semibold leading-relaxed ${
                                isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                              }`}
                            >
                              &ldquo;{item.enExample}&rdquo;
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                handleSpeakEnglish(item.enExample, `prep-ex-${item.id}`)
                              }
                              className={`p-1.5 shrink-0 rounded-xl transition-colors cursor-pointer ${
                                isSpeakingEx
                                  ? 'text-[#16a34a] animate-pulse'
                                  : isDark
                                  ? 'text-[#94a3b8] hover:text-[#34d399]'
                                  : 'text-[#475569] hover:text-[#16a34a]'
                              }`}
                              title="İngilizce örnek cümleyi dinle"
                            >
                              <Volume2
                                width={16}
                                height={16}
                                fill="none"
                                stroke="currentColor"
                                className="w-4 h-4"
                              />
                            </button>
                          </div>
                          {item.trExample && item.trExample.trim().length > 0 && (
                            <p
                              className={`text-xs sm:text-sm italic ${
                                isDark ? 'text-[#94a3b8]' : 'text-[#475569]'
                              }`}
                            >
                              &ldquo;{item.trExample}&rdquo;
                            </p>
                          )}
                        </div>
                      )}

                      {hasTip && (
                        <div
                          className={`flex items-start gap-2.5 text-xs p-3.5 rounded-2xl border ${
                            isDark
                              ? 'bg-[#451a03] border-[#92400e] text-[#fef3c7]'
                              : 'bg-[#fffbeb] border-[#fde68a] text-[#451a03]'
                          }`}
                        >
                          <Sparkles width={16} height={16} fill="none" stroke="#d97706" className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <strong
                              className={`font-bold block mb-0.5 ${
                                isDark ? 'text-[#fde68a]' : 'text-[#451a03]'
                              }`}
                            >
                              Hazırlık Sınavı İpucu:
                            </strong>
                            {renderAcademicNoteContent(
                              item.academicNote,
                              isDark ? 'text-[#fef3c7]' : 'text-[#78350f]'
                            )}
                          </div>
                        </div>
                      )}

                      {hasCollocations && item.collocations && (
                        <div className="text-xs">
                          <span
                            className={`font-bold block mb-1.5 ${
                              isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                            }`}
                          >
                            Sık Kullanılan Birlikte Kullanımlar (Collocations):
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {item.collocations.filter(Boolean).map((col, colIdx) => (
                              <span
                                key={colIdx}
                                className={`px-2.5 py-1 rounded-xl border font-mono text-[11px] shadow-2xs ${
                                  isDark
                                    ? 'bg-[#0f172a] border-[#334155] text-[#f8fafc]'
                                    : 'bg-[#f8fafc] border-[#e2e8f0] text-[#0f172a]'
                                }`}
                              >
                                {col}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {onPracticeWord && (
                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => onPracticeWord(item)}
                            className={`text-xs font-bold hover:underline flex items-center gap-1.5 cursor-pointer ${
                              isDark ? 'text-[#818cf8]' : 'text-[#4f46e5]'
                            }`}
                          >
                            <Mic width={14} height={14} fill="none" stroke="currentColor" className="w-3.5 h-3.5" />
                            <span>Telaffuz Testi Yap</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
                {idx === 0 && !isDropdownOpen && showHomographTrHint && renderHomographTrStrip('card')}
                </React.Fragment>
              );
            })}
          </div>

          {activePrepCards.length > visibleBatchCount && (
            <div className="pt-2 pb-4 text-center">
              <button
                type="button"
                onClick={() => setVisibleBatchCount((prev) => prev + 30)}
                className={`w-full sm:w-auto px-8 py-3.5 rounded-2xl border text-sm font-bold shadow-xs hover:shadow-md transition-all cursor-pointer inline-flex items-center justify-center gap-2 ${
                  isDark
                    ? 'bg-[#1e293b] border-[#334155] text-[#34d399] hover:bg-[#334155]'
                    : 'bg-[#ffffff] border-[#e2e8f0] text-[#16a34a] hover:bg-[#f8fafc]'
                }`}
              >
                <span>Daha Fazla Sonuç Göster</span>
              </button>
            </div>
          )}

          {/* Tier 2 (Offline General Dictionary) deduplicated continuation right below Tier 1 Prep Cards */}
          {tier2EnMatches.length > 0 && (
            <div className="pt-3 space-y-3">
              <div
                className={`flex items-center gap-3 pt-4 border-t ${
                  isDark ? 'border-[#334155]' : 'border-[#e2e8f0]'
                }`}
              >
                <span
                  className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold ${
                    isDark ? 'text-[#7dd3fc]' : 'text-[#0369a1]'
                  }`}
                >
                  <BookOpen
                    width={15}
                    height={15}
                    fill="none"
                    stroke="currentColor"
                    className="w-4 h-4 shrink-0"
                  />
                  <span>Çevrimdışı Sözlük ({tier2EnMatches.length})</span>
                </span>
                <div
                  className={`flex-1 h-px ${
                    isDark ? 'bg-[#334155]' : 'bg-[#e2e8f0]'
                  }`}
                />
              </div>

              {renderEnTrOfflineTable(
                tier2EnMatches,
                visibleOfflineBatchCount,
                () => setVisibleOfflineBatchCount((prev) => prev + 30),
                false
              )}
            </div>
          )}
        </>
      ) : effectiveDirection === 'tr-en' ? (
        trToEnMatches.length === 0 ? (
          searchQuery.trim().length >= 2 ? null : (
            <div className="bg-[#ffffff] dark:bg-[#1e293b] rounded-3xl p-8 text-center border border-[#e2e8f0] dark:border-[#334155] transition-colors">
              <BookOpen width={48} height={48} fill="none" stroke="#94a3b8" className="w-12 h-12 mx-auto mb-3" />
              <h3 className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Türkçe karşılık bulunamadı
              </h3>
              <p className="text-sm text-[#475569] dark:text-[#94a3b8] mt-1 max-w-sm mx-auto">
                Farklı harflerle aramayı deneyebilir veya arama yönünü EN→TR olarak değiştirebilirsiniz.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setManualDirection(null);
                  setCefrFilter('Tümü');
                  setPosFilter('all');
                }}
                style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                className="legacy-btn-green mt-4 px-4 py-2 bg-[#16a34a] text-[#ffffff] rounded-xl text-xs font-semibold hover:bg-[#15803d] transition-colors cursor-pointer"
              >
                Tüm Filtreleri Temizle
              </button>
            </div>
          )
        ) : (
          <>
            <div
              className={`rounded-3xl border overflow-hidden shadow-xs transition-colors ${
                isDark
                  ? 'bg-[#1e293b] border-[#334155]'
                  : 'bg-[#ffffff] border-[#e2e8f0]'
              }`}
            >
              {/* 50/50 Table Column Header (TR -> EN) */}
              <div
                className={`grid grid-cols-2 border-b text-[11px] font-bold tracking-wide ${
                  isDark
                    ? 'bg-[#0f172a] border-[#334155] text-[#94a3b8]'
                    : 'bg-[#f8fafc] border-[#e2e8f0] text-[#64748b]'
                }`}
              >
                <div
                  className={`py-2.5 pl-4 pr-3 sm:pl-5 sm:pr-4 border-r text-left ${
                    isDark ? 'border-[#334155]' : 'border-[#e2e8f0]'
                  }`}
                >
                  Türkçe
                </div>
                <div className="py-2.5 pl-3 pr-3 sm:pl-4 sm:pr-4 text-left">
                  İngilizce
                </div>
              </div>

              {trToEnMatches.slice(0, visibleBatchCount).map((group) => {
                const isHighlighted = highlightedWordId === group.rowKey;
                const primaryEntry = group.entries[0];

                const distinctPosSet = new Set(
                  group.entries.map((e) => {
                    const full = e.posLabel || getPosTurkishLabel(e.partOfSpeech);
                    if (e.id.startsWith('homograph_tr_')) return full;
                    return full.split(/[,;/]/)[0].trim() || full;
                  })
                );
                const uniformPosText =
                  distinctPosSet.size === 1 ? Array.from(distinctPosSet)[0] : null;
                const manualHomographNote = primaryEntry.id.startsWith('homograph_tr_')
                  ? primaryEntry.academicNote || ''
                  : '';

                const getCanonicalFavId = (entry: WordEntry) =>
                  entry.id.startsWith('homograph_tr_')
                    ? entry.id
                    : entry.isGeneralDict
                    ? `offline_${toEnglishLookupLower(entry.word.trim())}`
                    : entry.isOnlineDict
                    ? `online_${toEnglishLookupLower(entry.word.trim())}`
                    : entry.id;

                const isEntryFavorite = (entry: WordEntry) => {
                  const cid = getCanonicalFavId(entry);
                  return Boolean(
                    entry.isFavorite ||
                      favoriteIds?.has(entry.id) ||
                      favoriteIds?.has(cid) ||
                      resolvedFavoriteWordsLower.has(toEnglishLookupLower(entry.word.trim()))
                  );
                };

                const primaryCanonicalFavId = getCanonicalFavId(primaryEntry);
                const primaryIsFav = isEntryFavorite(primaryEntry);

                const handleFocusGroupRow = () => {
                  setFocusedSelection({ mode: 'tr-en-single', group });
                  setSelectedGroupEntryId(primaryEntry.id);
                  setHighlightedWordId(group.rowKey);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                };

                const handleFocusSingleEnglishEntry = (entry: WordEntry) => {
                  if (entry.id.startsWith('homograph_tr_')) {
                    handleFocusGroupRow();
                    return;
                  }
                  const richTier1 = tier1ByLowerMap.get(entry.word.trim().toLowerCase());
                  const targetEntry = richTier1 ?? entry;
                  if (!targetEntry.isGeneralDict && !targetEntry.isOnlineDict) {
                    setFocusedSelection({ mode: 'prep-single', entry: targetEntry });
                    setExpandedCardId(targetEntry.id);
                  } else {
                    setFocusedSelection({ mode: 'en-tr-single', entry: targetEntry });
                    setExpandedCardId(null);
                  }
                  setSelectedGroupEntryId(null);
                  setHighlightedWordId(targetEntry.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                };

                return (
                  <article
                    key={group.rowKey}
                    id={`word-card-${group.rowKey}`}
                    className={`border-b last:border-b-0 transition-colors ${
                      isDark ? 'border-[#334155]' : 'border-[#e2e8f0]'
                    }`}
                  >
                    {/* Tier-2 50/50 Grouped Row: No duplicate accordion/chevron, clickable row, inline speaker & compact '+' */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={handleFocusGroupRow}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleFocusGroupRow();
                        }
                      }}
                      className={`grid grid-cols-2 items-stretch cursor-pointer select-none transition-colors ${
                        isHighlighted
                          ? isDark
                            ? 'bg-[#064e3b]'
                            : 'bg-[#ecfdf5]'
                          : isDark
                          ? 'hover:bg-[#0f172a] active:bg-[#064e3b]'
                          : 'hover:bg-[#f8fafc] active:bg-[#ecfdf5]'
                      }`}
                    >
                      {/* Left Column (50%): Normalized Turkish sense shown ONCE */}
                      <div
                        className={`py-3.5 pl-4 pr-3 sm:pl-5 sm:pr-4 border-r text-left flex flex-col justify-center gap-0.5 min-w-0 ${
                          isDark ? 'border-[#334155]' : 'border-[#e2e8f0]'
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0">
                          <h2
                            className={`text-sm sm:text-base font-bold font-['Outfit'] tracking-tight break-words text-left ${
                              isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'
                            }`}
                          >
                            {group.matchedSense}
                          </h2>
                          {uniformPosText && (
                            <span
                              className={`text-[11px] sm:text-xs font-medium shrink-0 ${
                                isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'
                              }`}
                            >
                              ({uniformPosText})
                            </span>
                          )}
                        </div>
                        {manualHomographNote && (
                          <p
                            className={`text-[11px] sm:text-xs leading-snug break-words text-left ${
                              isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'
                            }`}
                          >
                            {manualHomographNote}
                          </p>
                        )}
                      </div>

                      {/* Right Column (50%): Clickable English words (no inline speaker) + compact actions */}
                      <div className="py-3.5 pl-3 pr-2.5 sm:pl-4 sm:pr-3.5 text-left flex items-center gap-2 min-w-0">
                        <div className="flex-1 min-w-0 text-left leading-relaxed break-words flex flex-wrap items-center gap-x-1 gap-y-1">
                          {group.entries.map((entry, idx) => (
                            <span key={entry.id} className="inline-flex items-center">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleFocusSingleEnglishEntry(entry);
                                }}
                                className={`text-sm sm:text-base font-bold font-['Outfit'] tracking-tight hover:underline underline-offset-2 focus:outline-none focus-visible:underline cursor-pointer text-left transition-colors ${
                                  isDark
                                    ? 'text-[#6ee7b7] hover:text-[#a7f3d0]'
                                    : 'text-[#047857] hover:text-[#065f46]'
                                }`}
                              >
                                {entry.word}
                              </button>
                              {idx < group.entries.length - 1 && (
                                <span
                                  className={`text-sm font-semibold mr-0.5 ${
                                    isDark ? 'text-[#64748b]' : 'text-[#94a3b8]'
                                  }`}
                                >
                                  ,
                                </span>
                              )}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {renderReportFlagButton(
                            {
                              word:
                                group.entries.length === 1
                                  ? primaryEntry.word
                                  : `${group.matchedSense} (${primaryEntry.word})`,
                              meaning: primaryEntry.trMeaning || group.matchedSense,
                              layer: getWordReportLayer(primaryEntry, isHomographTrMode),
                            },
                            'compact'
                          )}
                          {renderFavoriteHeartButton(primaryIsFav, () =>
                            handleSaveToDefterim(primaryCanonicalFavId, primaryEntry)
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {trToEnMatches.length > visibleBatchCount && (
              <div className="pt-2 pb-4 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleBatchCount((prev) => prev + 30)}
                  className={`w-full sm:w-auto px-8 py-3.5 rounded-2xl border text-sm font-bold shadow-xs hover:shadow-md transition-all cursor-pointer inline-flex items-center justify-center gap-2 ${
                    isDark
                      ? 'bg-[#1e293b] border-[#334155] text-[#34d399] hover:bg-[#334155]'
                      : 'bg-[#ffffff] border-[#e2e8f0] text-[#16a34a] hover:bg-[#f8fafc]'
                  }`}
                >
                  <span>Daha Fazla Sonuç Göster</span>
                </button>
              </div>
            )}
          </>
        )
      ) : activeOfflineEnWords.length === 0 ? (
        searchQuery.trim().length >= 2 ? null : (
          <div className="bg-[#ffffff] dark:bg-[#1e293b] rounded-3xl p-8 text-center border border-[#e2e8f0] dark:border-[#334155] transition-colors">
            <BookOpen width={48} height={48} fill="none" stroke="#94a3b8" className="w-12 h-12 mx-auto mb-3" />
            <h3 className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Kelime bulunamadı
            </h3>
            <p className="text-sm text-[#475569] dark:text-[#94a3b8] mt-1 max-w-sm mx-auto">
              Farklı harflerle aramayı deneyebilir veya filtreyi &quot;Tümü&quot; olarak sıfırlayabilirsiniz.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setManualDirection(null);
                setCefrFilter('Tümü');
                setPosFilter('all');
              }}
              style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
              className="legacy-btn-green mt-4 px-4 py-2 bg-[#16a34a] text-[#ffffff] rounded-xl text-xs font-semibold hover:bg-[#15803d] transition-colors cursor-pointer"
            >
              Tüm Filtreleri Temizle
            </button>
          </div>
        )
      ) : (
        renderEnTrOfflineTable(
          activeOfflineEnWords,
          visibleOfflineBatchCount,
          () => setVisibleOfflineBatchCount((prev) => prev + 30),
          true
        )
      )}
      </>
      )}
      <ErrorReportModal
        target={errorReportTarget}
        darkMode={isDark}
        onClose={() => setErrorReportTarget(null)}
      />
    </div>
  );
};
