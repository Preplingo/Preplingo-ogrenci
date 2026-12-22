import { WordEntry } from '../types';

export type SearchDirection = 'en-tr' | 'tr-en';

export interface TurkishSenseItem {
  raw: string;
  lower: string;
  tokens: string[];
}

export type TurkishMatchKind = 'exact' | 'startsWith' | 'tokenStart' | 'substring';

export interface TrToEnMatch {
  rowKey: string;
  entry: WordEntry;
  matchedSense: string;
  matchedSenseLower: string;
  tier: 1 | 2 | 3 | 4;
  isExactFirstWord: boolean;
  /** True when the entry originates from /sozluk-yama.json (patch.add or patch.update) */
  isPatched?: boolean;
  /** Position of this sense in entry.trMeaning (0 = primary/first meaning, 1+ = secondary meaning) */
  senseIndex?: number;
  /** Total number of distinct Turkish senses on entry.trMeaning */
  totalSenses?: number;
}

export interface TrToEnGroup {
  rowKey: string;
  matchedSense: string;
  matchedSenseLower: string;
  tier: 1 | 2 | 3 | 4;
  isExactFirstWord: boolean;
  /** True when at least one English equivalent comes from the 2,500+ core/academic word pool */
  hasCoreWord: boolean;
  bestCefrRank: number;
  bestSenseIndex: number;
  /** Deduplicated, core-prioritized English words for this Turkish sense */
  entries: WordEntry[];
}

const TURKISH_SPECIFIC_CHAR_REGEX = /[çğıİöşüÇĞÖŞÜ]/;
const STRICT_TURKISH_CHAR_REGEX = /[çğıöşüÇĞÖŞÜ]/;
const CLEAN_SINGLE_EN_WORD_REGEX = /^[a-z]+$/;

/**
 * Turkish-locale lowercase conversion preserving exact İ->i and I->ı behavior.
 */
export function toTurkishLower(text: string): string {
  if (!text) return '';
  return text.toLocaleLowerCase('tr-TR');
}

/**
 * Normalizes a Turkish sense for grouping identical meanings into one row
 * using Turkish-locale lowercasing (.toLocaleLowerCase('tr-TR')).
 */
export function normalizeTrGroupKey(text: string): string {
  if (!text) return '';
  return toTurkishLower(text)
    .replace(/\s+/g, ' ')
    .replace(/^[.,;:!?'"“”‘’]+|[.,;:!?'"“”‘’]+$/g, '')
    .trim();
}

/**
 * English-safe lowercase conversion handling Turkish mobile auto-capitalized
 * dotted 'İ' (\u0130), decomposed 'I\u0307', and plain 'I' -> ASCII 'i'.
 */
export function toEnglishLower(text: string): string {
  if (!text) return '';
  return text
    .replace(/\u0130/g, 'i')
    .replace(/I/g, 'i')
    .toLocaleLowerCase('en-US')
    .replace(/\u0307/g, '');
}

/**
 * English headword lookup lowercasing built on toEnglishLower
 * while also folding lowercase dotless 'ı' back to ASCII 'i'.
 */
export function toEnglishLookupLower(text: string): string {
  if (!text) return '';
  return toEnglishLower(text).replace(/ı/g, 'i');
}

/**
 * Returns true if the input contains Turkish-specific characters (ç, ğ, ı, İ, ö, ş, ü).
 */
export function hasTurkishSpecificChar(text: string): boolean {
  if (!text) return false;
  return TURKISH_SPECIFIC_CHAR_REGEX.test(text);
}

/**
 * Returns true if the input contains unambiguous Turkish-specific characters
 * excluding capital dotted 'İ' (which Turkish mobile keyboards auto-capitalize on English words).
 */
export function hasStrictTurkishChar(text: string): boolean {
  if (!text) return false;
  return STRICT_TURKISH_CHAR_REGEX.test(text);
}

/**
 * Splits a Turkish meaning string by commas, semicolons, and slashes into clean, deduplicated sense items,
 * stripping leading parenthetical notes or numbering and using Turkish-locale lowercasing (.toLocaleLowerCase('tr-TR')).
 */
export function splitTurkishSenses(rawMeaning: string): TurkishSenseItem[] {
  if (!rawMeaning) return [];
  const parts = rawMeaning.split(/[,;/]/);
  const result: TurkishSenseItem[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < parts.length; i++) {
    const raw = parts[i]
      .replace(/^\s*(?:\([^)]*\)\s*|\d+[.)]\s*)+/g, '')
      .trim()
      .replace(/\s+/g, ' ');
    if (!raw) continue;
    const lower = toTurkishLower(raw).trim();
    if (!lower || seen.has(lower)) continue;
    seen.add(lower);

    const tokens = lower
      .replace(/[()[\]{}"'“”‘’.,!?:/\\–—-]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);

    result.push({ raw, lower, tokens });
  }

  return result;
}

/**
 * Evaluates a single Turkish sense against a Turkish-lowercased query:
 *  - Tier 1 (exact): Exact full sense match (e.g. "defter" === "defter")
 *  - Tier 2 (startsWith): Direct sense start match (e.g. "defterdar", "çeki demiri")
 *  - Tier 3 (tokenStart): A word token inside the sense starts with query (e.g. "not defteri" for "defter", "-e özgü" for "özgü")
 *  - Tier 4 (substring): Fallback mid-word substring match (only when query length >= 3)
 */
export function evaluateTurkishSenseMatch(
  sense: TurkishSenseItem,
  trQueryLower: string
): { tier: 1 | 2 | 3 | 4; kind: TurkishMatchKind; isExactFirstWord: boolean } | null {
  if (!trQueryLower || !sense.lower) return null;

  if (sense.lower === trQueryLower) {
    return { tier: 1, kind: 'exact', isExactFirstWord: true };
  }

  if (sense.lower.startsWith(trQueryLower)) {
    const isExactFirstWord =
      sense.lower.startsWith(`${trQueryLower} `) ||
      (sense.tokens.length > 0 && sense.tokens[0] === trQueryLower);
    return { tier: 2, kind: 'startsWith', isExactFirstWord };
  }

  // Token-start match: catches multi-word senses ("not defteri" -> "defter")
  // and punctuation-prefixed senses ("-e özgü" -> "özgü") without demoting to substring.
  if (sense.tokens.length > 0) {
    for (let i = 0; i < sense.tokens.length; i++) {
      if (sense.tokens[i].startsWith(trQueryLower)) {
        return { tier: 3, kind: 'tokenStart', isExactFirstWord: false };
      }
    }
  }

  if (trQueryLower.length >= 3 && sense.lower.includes(trQueryLower)) {
    return { tier: 4, kind: 'substring', isExactFirstWord: false };
  }

  return null;
}

function getCefrPriorityRank(entry: WordEntry): number {
  if (entry.isGeneralDict) return 10;
  if (entry.isOnlineDict) return 9;
  switch (entry.cefrLevel) {
    case 'A1':
      return 1;
    case 'A2':
      return 2;
    case 'B1':
      return 3;
    case 'B2':
      return 4;
    default:
      return 5;
  }
}

/**
 * Compares two TR->EN matches for English word prominence:
 *  1) 2,500+ core/academic pool FIRST, 85,000+ general dictionary LAST
 *  2) Primary sense (senseIndex === 0) before buried secondary meanings
 *  3) CEFR level priority (A1 -> A2 -> B1 -> B2 -> C1)
 *  4) Exact sense index (lower first)
 *  5) Clean single lowercase English word before multi-word/hyphenated/punctuation entries
 *  6) Fewer total senses (direct 1-to-1 meaning before polysemous/rare entries)
 *  7) English alphabetical tie-breaker
 */
export function compareTrToEnEntryPriority(a: TrToEnMatch, b: TrToEnMatch): number {
  const patchA = a.isPatched ? 0 : 1;
  const patchB = b.isPatched ? 0 : 1;
  if (patchA !== patchB) return patchA - patchB;

  const coreA = !a.entry.isGeneralDict && !a.entry.isOnlineDict ? 0 : a.entry.isGeneralDict ? 1 : 2;
  const coreB = !b.entry.isGeneralDict && !b.entry.isOnlineDict ? 0 : b.entry.isGeneralDict ? 1 : 2;
  if (coreA !== coreB) return coreA - coreB;

  const senseIdxA = a.senseIndex ?? 0;
  const senseIdxB = b.senseIndex ?? 0;
  const primaryA = senseIdxA === 0 ? 0 : 1;
  const primaryB = senseIdxB === 0 ? 0 : 1;
  if (primaryA !== primaryB) return primaryA - primaryB;

  const cefrDiff = getCefrPriorityRank(a.entry) - getCefrPriorityRank(b.entry);
  if (cefrDiff !== 0) return cefrDiff;

  if (senseIdxA !== senseIdxB) return senseIdxA - senseIdxB;

  const wordA = a.entry.word.trim();
  const wordB = b.entry.word.trim();
  const cleanA = CLEAN_SINGLE_EN_WORD_REGEX.test(wordA) ? 0 : 1;
  const cleanB = CLEAN_SINGLE_EN_WORD_REGEX.test(wordB) ? 0 : 1;
  if (cleanA !== cleanB) return cleanA - cleanB;

  const totalA = a.totalSenses ?? 1;
  const totalB = b.totalSenses ?? 1;
  if (totalA !== totalB) return totalA - totalB;

  return wordA.localeCompare(wordB, 'en', { sensitivity: 'base' });
}

/**
 * Sorts flat TR->EN matched sense rows:
 *  1) Exact Turkish match (tier 1) first, then startsWith (tier 2), then tier 3
 *  2) Shorter Turkish heading to longer
 *  3) Turkish locale alphabetical order (tr-TR)
 *  4) Core/academic English word priority within the same Turkish heading
 */
export function sortTrToEnMatches(matches: TrToEnMatch[]): TrToEnMatch[] {
  return [...matches].sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;

    const lenDiff = a.matchedSenseLower.length - b.matchedSenseLower.length;
    if (lenDiff !== 0) return lenDiff;

    const trCmp = a.matchedSenseLower.localeCompare(b.matchedSenseLower, 'tr-TR');
    if (trCmp !== 0) return trCmp;

    return compareTrToEnEntryPriority(a, b);
  });
}

/**
 * Groups TR->EN matches that share the exact same normalized Turkish meaning into a single row,
 * deduplicates English words within each group, orders English equivalents with 2,500+ core/academic
 * words first (demoting rare 85,000+ general-dict / secondary meanings), and ranks the final rows.
 */
export function groupAndSortTrToEnMatches(matches: TrToEnMatch[]): TrToEnGroup[] {
  interface MutableGroup {
    groupKey: string;
    tier: 1 | 2 | 3 | 4;
    isExactFirstWord: boolean;
    byWordLower: Map<string, TrToEnMatch>;
  }

  const groupMap = new Map<string, MutableGroup>();

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const groupKey = normalizeTrGroupKey(m.matchedSense) || m.matchedSenseLower;
    if (!groupKey) continue;

    const wordLower = toEnglishLookupLower(m.entry.word.trim());
    if (!wordLower) continue;

    let grp = groupMap.get(groupKey);
    if (!grp) {
      grp = {
        groupKey,
        tier: m.tier,
        isExactFirstWord: m.isExactFirstWord,
        byWordLower: new Map<string, TrToEnMatch>(),
      };
      groupMap.set(groupKey, grp);
    } else {
      if (m.tier < grp.tier) grp.tier = m.tier;
      if (m.isExactFirstWord) grp.isExactFirstWord = true;
    }

    // Deduplicate identical English word under the same Turkish meaning, keeping higher-priority entry
    const existing = grp.byWordLower.get(wordLower);
    if (!existing || compareTrToEnEntryPriority(m, existing) < 0) {
      grp.byWordLower.set(wordLower, m);
    }
  }

  const groups: TrToEnGroup[] = [];

  for (const grp of groupMap.values()) {
    const sortedMatches = Array.from(grp.byWordLower.values()).sort(compareTrToEnEntryPriority);
    if (sortedMatches.length === 0) continue;

    const topMatch = sortedMatches[0];
    const hasCoreWord = sortedMatches.some((m) => !m.entry.isGeneralDict && !m.entry.isOnlineDict);
    const bestCefrRank = getCefrPriorityRank(topMatch.entry);
    const bestSenseIndex = Math.min(...sortedMatches.map((m) => m.senseIndex ?? 0));

    // Keep up to 16 strictly deduplicated English equivalents, with patched & Tier-1 entries first,
    // and never truncate isPatched entries at the 16-entry cap.
    const seenEnInRow = new Set<string>();
    const finalEntries: WordEntry[] = [];
    for (let i = 0; i < sortedMatches.length; i++) {
      const m = sortedMatches[i];
      if (finalEntries.length >= 16 && !m.isPatched) continue;
      const enKey = toEnglishLookupLower((m.entry.word || '').trim());
      if (!enKey || seenEnInRow.has(enKey)) continue;
      seenEnInRow.add(enKey);
      finalEntries.push(m.entry);
    }

    groups.push({
      rowKey: `trgrp_${grp.groupKey}`,
      matchedSense: topMatch.matchedSense,
      matchedSenseLower: grp.groupKey,
      tier: grp.tier,
      isExactFirstWord: grp.isExactFirstWord,
      hasCoreWord,
      bestCefrRank,
      bestSenseIndex,
      entries: finalEntries,
    });
  }

  return groups.sort((a, b) => {
    // 1) Exact (tier 1) -> startsWith (tier 2) -> tokenStart (tier 3) -> substring (tier 4)
    if (a.tier !== b.tier) return a.tier - b.tier;

    // 2) Within tokenStart (tier 3), keep Tier-1 core word senses (e.g. "not defteri") ahead of Tier-2 senses
    if (a.tier === 3 && a.hasCoreWord !== b.hasCoreWord) {
      return a.hasCoreWord ? -1 : 1;
    }

    // 3) Shorter Turkish heading first (e.g. tasa -> tasalı -> tasarı -> tasarım -> tasarlamak)
    const lenDiff = a.matchedSenseLower.length - b.matchedSenseLower.length;
    if (lenDiff !== 0) return lenDiff;

    // 4) Turkish locale alphabetical order (tr-TR)
    return a.matchedSenseLower.localeCompare(b.matchedSenseLower, 'tr-TR');
  });
}

/**
 * Fast LRU-style cache for string normalization to avoid re-running regexes on 1000+ words.
 */
const normCache = new Map<string, string>();
const MAX_CACHE_SIZE = 6000;

/**
 * Utility to normalize Turkish and English strings for ASCII fallback search & fuzzy suggestions.
 * Uses .toLocaleLowerCase('tr-TR') first so 'İ' and 'I' never corrupt.
 */
export function normalizeForSearch(text: string): string {
  if (!text) return '';
  const cached = normCache.get(text);
  if (cached !== undefined) return cached;

  const normalized = text
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[àáâä]/g, 'a')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (normCache.size > MAX_CACHE_SIZE) {
    normCache.clear();
  }
  normCache.set(text, normalized);
  return normalized;
}

/**
 * Splits a normalized space-separated string into non-empty word tokens.
 */
export function splitNormalizedTokens(normText: string): string[] {
  if (!normText) return [];
  return normText.split(' ').filter(Boolean);
}

/**
 * Strict word-start / word-boundary matcher (never matches mid-word substrings!).
 * Example: query "plum" will NOT match "toplum" because "toplum" does not start with "plum".
 */
export function matchesWordStartOrBoundary(
  targetNorm: string,
  targetTokens: string[],
  normQuery: string,
  queryTokens: string[]
): boolean {
  if (!normQuery) return true;
  if (!targetNorm) return false;

  // Single-word query: match full string start OR any word boundary token start
  if (queryTokens.length <= 1) {
    if (targetNorm.startsWith(normQuery)) return true;
    for (let i = 0; i < targetTokens.length; i++) {
      if (targetTokens[i].startsWith(normQuery)) return true;
    }
    return false;
  }

  // Multi-word query: match phrase start at a word boundary, or every query token starting a word boundary token
  if (targetNorm.startsWith(normQuery) || targetNorm.includes(` ${normQuery}`)) {
    return true;
  }

  for (let q = 0; q < queryTokens.length; q++) {
    const qTok = queryTokens[q];
    let matchedToken = false;
    for (let t = 0; t < targetTokens.length; t++) {
      if (targetTokens[t].startsWith(qTok)) {
        matchedToken = true;
        break;
      }
    }
    if (!matchedToken) return false;
  }
  return true;
}

/**
 * Checks if search query matches target text at word start / word boundary.
 */
export function matchesQuery(target: string, query: string): boolean {
  if (!query) return true;
  if (!target) return false;

  const normTarget = normalizeForSearch(target);
  const normQuery = normalizeForSearch(query);
  if (!normQuery) return true;

  return matchesWordStartOrBoundary(
    normTarget,
    splitNormalizedTokens(normTarget),
    normQuery,
    splitNormalizedTokens(normQuery)
  );
}

/**
 * High-performance precomputed index for a WordEntry.
 * Indexes English main word and pre-split Turkish meaning senses using .toLocaleLowerCase('tr-TR').
 */
export interface WordSearchIndex {
  id: string;
  wordLower: string;
  wordNorm: string;
  wordTokens: string[];
  meaningLower: string;
  meaningNorm: string;
  meaningTokens: string[];
  meaningSenses: TurkishSenseItem[];
}

const wordIndexCache = new WeakMap<WordEntry, WordSearchIndex>();

export function getWordSearchIndex(word: WordEntry): WordSearchIndex {
  let index = wordIndexCache.get(word);
  if (!index) {
    const wordLower = toEnglishLookupLower(word.word.trim());
    const wordNorm = normalizeForSearch(word.word);
    const wordTokens = splitNormalizedTokens(wordNorm);

    const meaningLower = toTurkishLower((word.trMeaning || '').trim());
    const meaningNorm = normalizeForSearch(word.trMeaning || '');
    const meaningTokens = splitNormalizedTokens(meaningNorm);
    const meaningSenses = splitTurkishSenses(word.trMeaning || '');

    index = {
      id: word.id,
      wordLower,
      wordNorm,
      wordTokens,
      meaningLower,
      meaningNorm,
      meaningTokens,
      meaningSenses,
    };
    wordIndexCache.set(word, index);
  }
  return index;
}

/**
 * Tests a WordEntry against a search query strictly on English headword (EN->TR)
 * using word-start / word-boundary matching.
 */
export function fastMatchEnglishWord(word: WordEntry, rawQuery: string): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;

  const index = getWordSearchIndex(word);
  const queryEnLower = toEnglishLookupLower(trimmed);
  if (index.wordLower.startsWith(queryEnLower)) return true;

  const normQuery = normalizeForSearch(trimmed);
  if (!normQuery) return false;

  const queryTokens = splitNormalizedTokens(normQuery);
  return matchesWordStartOrBoundary(index.wordNorm, index.wordTokens, normQuery, queryTokens);
}

/**
 * Tests a WordEntry against a search query strictly on English main word and short Turkish meaning
 * using word-start (`startsWith`) and word-boundary token matching (zero mid-word `.includes` hits).
 */
export function fastMatchWord(word: WordEntry, rawQuery: string): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;

  const index = getWordSearchIndex(word);
  const trQueryLower = toTurkishLower(trimmed);

  if (fastMatchEnglishWord(word, trimmed)) return true;

  for (let i = 0; i < index.meaningSenses.length; i++) {
    if (evaluateTurkishSenseMatch(index.meaningSenses[i], trQueryLower)) {
      return true;
    }
  }

  return false;
}
