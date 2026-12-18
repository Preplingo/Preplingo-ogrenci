import { WordEntry } from '../types';
import { IndexedOfflineWord } from '../data/generalDictionaryLoader';
import { normalizeForSearch } from './turkishSearch';

export interface FuzzySuggestion {
  word: string;
  trMeaning: string;
  isGeneralDict: boolean;
  distance: number;
}

// Reusable typed arrays for zero-allocation bounded Levenshtein calculation
let prevRow = new Int16Array(64);
let currRow = new Int16Array(64);

function ensureRowCapacity(size: number) {
  if (prevRow.length < size) {
    const nextSize = Math.max(size, prevRow.length * 2);
    prevRow = new Int16Array(nextSize);
    currRow = new Int16Array(nextSize);
  }
}

/**
 * Lightweight bounded Levenshtein distance with early-exit optimization.
 * Returns `maxDist + 1` as soon as the minimum possible edit distance exceeds `maxDist`.
 */
export function boundedLevenshtein(a: string, b: string, maxDist: number): number {
  const m = a.length;
  const n = b.length;

  if (Math.abs(m - n) > maxDist) return maxDist + 1;
  if (a === b) return 0;
  if (m === 0) return n <= maxDist ? n : maxDist + 1;
  if (n === 0) return m <= maxDist ? m : maxDist + 1;

  ensureRowCapacity(n + 1);

  for (let j = 0; j <= n; j++) {
    prevRow[j] = j;
  }

  for (let i = 1; i <= m; i++) {
    currRow[0] = i;
    let rowMin = i;
    const chA = a.charCodeAt(i - 1);

    for (let j = 1; j <= n; j++) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      const del = prevRow[j] + 1;
      const ins = currRow[j - 1] + 1;
      const sub = prevRow[j - 1] + cost;
      const val = del < ins ? (del < sub ? del : sub) : ins < sub ? ins : sub;
      currRow[j] = val;
      if (val < rowMin) rowMin = val;
    }

    if (rowMin > maxDist) {
      return maxDist + 1;
    }

    // Swap rows
    const tmp = prevRow;
    prevRow = currRow;
    currRow = tmp;
  }

  return prevRow[n];
}

/**
 * Offline "Bunu mu demek istediniz?" suggestion engine.
 * Runs ONLY when local search returns 0 results and query has at least 3 letters.
 *
 * Scans both:
 *  1) 2,575 Prep Cards pool (`prepWords`)
 *  2) External `public/sozluk.json` pool (`offlineWords`)
 *
 * Criteria:
 *  - Length difference <= 2
 *  - Edit distance <= 2 (or <= 3 for queries with 7+ characters)
 *  - Returns top 4 closest unique words
 */
export function findDidYouMeanSuggestions(
  rawQuery: string,
  prepWords: WordEntry[],
  offlineWords: IndexedOfflineWord[],
  maxSuggestions = 4
): FuzzySuggestion[] {
  const queryNorm = normalizeForSearch(rawQuery);
  if (queryNorm.length < 3) return [];

  const qLen = queryNorm.length;
  const maxLenDiff = 2;
  const maxDist = qLen >= 7 ? 3 : 2;
  const qFirst = queryNorm[0];

  interface ScoredCandidate extends FuzzySuggestion {
    sameStart: boolean;
    lenDiff: number;
  }

  const seenLower = new Set<string>();
  const candidates: ScoredCandidate[] = [];

  // 1. Scan 2,575 Prep Cards
  for (let i = 0; i < prepWords.length; i++) {
    const entry = prepWords[i];
    if (!entry || entry.isGeneralDict || entry.isOnlineDict) continue;
    const wTrim = entry.word.trim();
    const wLower = wTrim.toLowerCase();
    if (!wLower || seenLower.has(wLower)) continue;

    const wNorm = normalizeForSearch(wTrim);
    const lenDiff = Math.abs(wNorm.length - qLen);
    if (lenDiff > maxLenDiff) continue;

    const dist = boundedLevenshtein(queryNorm, wNorm, maxDist);
    if (dist > 0 && dist <= maxDist) {
      seenLower.add(wLower);
      candidates.push({
        word: wTrim,
        trMeaning: entry.trMeaning,
        isGeneralDict: false,
        distance: dist,
        sameStart: wNorm[0] === qFirst,
        lenDiff,
      });
    }
  }

  // 2. Scan external offline dictionary entries
  for (let i = 0; i < offlineWords.length; i++) {
    const entry = offlineWords[i];
    if (seenLower.has(entry.wLower)) continue;

    const firstCharCode = entry.wNorm.charCodeAt(0);
    if (firstCharCode < 97 || firstCharCode > 122) continue;

    const lenDiff = Math.abs(entry.wNorm.length - qLen);
    if (lenDiff > maxLenDiff) continue;

    const dist = boundedLevenshtein(queryNorm, entry.wNorm, maxDist);
    if (dist > 0 && dist <= maxDist) {
      seenLower.add(entry.wLower);
      candidates.push({
        word: entry.w,
        trMeaning: entry.t,
        isGeneralDict: true,
        distance: dist,
        sameStart: entry.wNorm[0] === qFirst,
        lenDiff,
      });
    }
  }

  candidates.sort((a, b) => {
    // 1. Closest edit distance first
    if (a.distance !== b.distance) return a.distance - b.distance;
    // 2. Same starting letter bonus
    if (a.sameStart !== b.sameStart) return a.sameStart ? -1 : 1;
    // 3. Prep Cards slightly prioritized on exact tie
    if (a.isGeneralDict !== b.isGeneralDict) return a.isGeneralDict ? 1 : -1;
    // 4. Closer length first
    if (a.lenDiff !== b.lenDiff) return a.lenDiff - b.lenDiff;
    // 5. Alphabetical tie-breaker
    return a.word.localeCompare(b.word, 'en', { sensitivity: 'base' });
  });

  return candidates.slice(0, maxSuggestions).map(({ word, trMeaning, isGeneralDict, distance }) => ({
    word,
    trMeaning,
    isGeneralDict,
    distance,
  }));
}
