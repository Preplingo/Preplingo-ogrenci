import { WordEntry, CefrLevel, PartOfSpeech, CompactGeneralWord } from '../types';
import { INITIAL_WORDS, PREP_WORDS_LOWER_SET } from './initialWords';
import { ERROR_REPORT_ENDPOINT } from '../components/ErrorReportModal';
import {
  normalizeForSearch,
  splitNormalizedTokens,
  matchesWordStartOrBoundary,
  toTurkishLower,
  toEnglishLower,
  toEnglishLookupLower,
  splitTurkishSenses,
  evaluateTurkishSenseMatch,
  sortTrToEnMatches,
  TurkishSenseItem,
  TrToEnMatch,
} from '../utils/turkishSearch';

export const REMOTE_SOZLUK_URL =
  'https://raw.githubusercontent.com/Preplingo/PrepLingo-v2.0/refs/heads/main/public/sozluk.json';

// Cache key / version bumped to "sozluk_clean_v3" to store deduplicated Tier-2 dict + different-POS extras for Tier-1 cards
export const REMOTE_DICT_CACHE_NAME = 'sozluk_clean_v3';
const LEGACY_REMOTE_DICT_CACHE_NAMES = ['preplingo-remote-dict-v1', 'sozluk_clean_v2'];

const LOCAL_FALLBACK_SOZLUK_URL = '/sozluk.json';
const LOCAL_SOZLUK_YAMA_URL = '/sozluk-yama.json';
const WORD_PATCHES_STORAGE_KEY = 'preplingo_word_patches_v1';
const SHEETS_PATCH_TIMEOUT_MS = 8000;
const IDB_NAME = 'preplingo_offline_dict_db';
const IDB_STORE = 'dictionaries';
const IDB_KEY = 'sozluk_clean_v3';
const LEGACY_IDB_KEYS = ['github_sozluk_v1', 'sozluk_clean_v2'];

interface DictionaryPatchUpdateItem {
  w: string;
  t: string;
  p?: string;
  fromSheets?: boolean;
}

interface DictionaryPatchData {
  hide: string[];
  update: DictionaryPatchUpdateItem[];
  add: CompactGeneralWord[];
}

interface SheetPatchRow {
  word: string;
  meaning: string;
  type: string;
  hide: boolean;
}

let cachedDictionaryPatchPromise: Promise<DictionaryPatchData> | null = null;

/**
 * Exact lowercase patch key that preserves punctuation such as trailing hyphens (e.g. "eigen-").
 */
function normalizePatchWordKey(word: string): string {
  return toEnglishLower((word || '').trim());
}

function sanitizeSheetPatchRows(rawList: unknown): SheetPatchRow[] {
  if (!Array.isArray(rawList)) return [];
  const result: SheetPatchRow[] = [];
  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object' || typeof item.word !== 'string') continue;
    const word = item.word.trim();
    if (!word) continue;
    const meaning = typeof item.meaning === 'string' ? item.meaning.trim() : '';
    const type = typeof item.type === 'string' ? item.type.trim() : '';
    const hide = item.hide === true;
    result.push({ word, meaning, type, hide });
  }
  return result;
}

function readCachedSheetsPatches(): SheetPatchRow[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(WORD_PATCHES_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeSheetPatchRows(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeCachedSheetsPatches(patches: SheetPatchRow[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(WORD_PATCHES_STORAGE_KEY, JSON.stringify(patches));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

async function fetchLocalDictionaryPatch(): Promise<DictionaryPatchData> {
  try {
    const response = await fetch(LOCAL_SOZLUK_YAMA_URL, { cache: 'no-cache' });
    if (!response.ok) {
      return { hide: [], update: [], add: [] };
    }
    const parsed = await response.json();
    if (!parsed || typeof parsed !== 'object') {
      return { hide: [], update: [], add: [] };
    }
    const hide = Array.isArray(parsed.hide)
      ? parsed.hide.filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0)
      : [];
    const update = Array.isArray(parsed.update)
      ? parsed.update.filter(
          (x: unknown): x is DictionaryPatchUpdateItem =>
            Boolean(x) &&
            typeof x === 'object' &&
            typeof (x as DictionaryPatchUpdateItem).w === 'string' &&
            typeof (x as DictionaryPatchUpdateItem).t === 'string'
        )
      : [];
    const add = Array.isArray(parsed.add)
      ? parsed.add.filter(
          (x: unknown): x is CompactGeneralWord =>
            Boolean(x) &&
            typeof x === 'object' &&
            typeof (x as CompactGeneralWord).w === 'string' &&
            typeof (x as CompactGeneralWord).t === 'string'
        )
      : [];
    return { hide, update, add };
  } catch {
    return { hide: [], update: [], add: [] };
  }
}

async function fetchRemoteSheetsPatches(): Promise<SheetPatchRow[]> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return readCachedSheetsPatches();
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = setTimeout(() => {
    controller?.abort();
  }, SHEETS_PATCH_TIMEOUT_MS);

  try {
    // Simple GET without custom headers so Google Apps Script needs no CORS preflight
    const response = await fetch(ERROR_REPORT_ENDPOINT, {
      cache: 'no-store',
      signal: controller?.signal,
    });
    if (!response.ok) {
      return readCachedSheetsPatches();
    }
    const parsed = await response.json();
    if (!parsed || parsed.ok !== true || !Array.isArray(parsed.patches)) {
      return readCachedSheetsPatches();
    }
    const sanitized = sanitizeSheetPatchRows(parsed.patches);
    writeCachedSheetsPatches(sanitized);
    return sanitized;
  } catch {
    return readCachedSheetsPatches();
  } finally {
    clearTimeout(timeoutId);
  }
}

function mergeDictionaryPatches(
  localPatch: DictionaryPatchData,
  sheetsPatches: SheetPatchRow[]
): DictionaryPatchData {
  const hideMap = new Map<string, string>();
  for (let i = 0; i < localPatch.hide.length; i++) {
    const raw = localPatch.hide[i].trim();
    const key = normalizePatchWordKey(raw);
    if (key) hideMap.set(key, raw);
  }

  const updateMap = new Map<string, DictionaryPatchUpdateItem>();
  for (let i = 0; i < localPatch.update.length; i++) {
    const upd = localPatch.update[i];
    const key = normalizePatchWordKey(upd.w);
    if (key && upd.t.trim()) {
      updateMap.set(key, {
        w: upd.w.trim(),
        t: upd.t.trim(),
        ...(upd.p ? { p: upd.p.trim() } : {}),
      });
    }
  }

  const addMap = new Map<string, CompactGeneralWord>();
  for (let i = 0; i < localPatch.add.length; i++) {
    const item = localPatch.add[i];
    const key = normalizePatchWordKey(item.w);
    if (key && item.t.trim()) {
      addMap.set(key, {
        w: item.w.trim(),
        p: (item.p || '').trim(),
        t: item.t.trim(),
      });
    }
  }

  // Sheets overrides matching keys over local /sozluk-yama.json while keeping non-overlapping local entries
  for (let i = 0; i < sheetsPatches.length; i++) {
    const row = sheetsPatches[i];
    const key = normalizePatchWordKey(row.word);
    if (!key) continue;

    if (row.hide === true) {
      hideMap.set(key, row.word);
      updateMap.delete(key);
      addMap.delete(key);
      continue;
    }

    if (row.meaning) {
      hideMap.delete(key);
      const existingUpdate = updateMap.get(key);
      const existingAdd = addMap.get(key);
      const resolvedP = row.type || existingUpdate?.p || existingAdd?.p || undefined;

      if (existingAdd) {
        addMap.set(key, {
          w: row.word,
          p: resolvedP || existingAdd.p || '',
          t: row.meaning,
        });
      }

      updateMap.set(key, {
        w: row.word,
        t: row.meaning,
        ...(resolvedP ? { p: resolvedP } : {}),
        fromSheets: true,
      });
    }
  }

  return {
    hide: Array.from(hideMap.values()),
    update: Array.from(updateMap.values()),
    add: Array.from(addMap.values()),
  };
}

function fetchDictionaryPatch(): Promise<DictionaryPatchData> {
  if (cachedDictionaryPatchPromise) return cachedDictionaryPatchPromise;
  cachedDictionaryPatchPromise = (async () => {
    const [localPatch, sheetsPatches] = await Promise.all([
      fetchLocalDictionaryPatch(),
      fetchRemoteSheetsPatches(),
    ]);
    return mergeDictionaryPatches(localPatch, sheetsPatches);
  })();
  return cachedDictionaryPatchPromise;
}

export interface SecondaryPosMeaning {
  pos: PartOfSpeech;
  posLabel: string;
  meanings: string;
}

interface PersistedDictBundle {
  dict: CompactGeneralWord[];
  prepExtras: Record<string, SecondaryPosMeaning[]>;
}

export interface IndexedOfflineWord {
  w: string; // Original English word
  wLower: string; // Lowercase trimmed English word
  wNorm: string; // Normalized English word
  p: string; // Deduplicated Turkish POS labels (e.g. 'Fiil, Sıfat')
  pos: PartOfSpeech; // Mapped primary PartOfSpeech for filtering & badge colors
  t: string; // Deduplicated short Turkish meanings
  tLower: string; // Turkish-locale lowercase meaning
  tNorm: string; // ASCII-normalized Turkish meaning
  trSenses: TurkishSenseItem[]; // Comma/semicolon-split Turkish senses (tr-TR lowercase)
  isPatched?: boolean; // True when added or updated via /sozluk-yama.json
}

const NON_ASCII_REGEX = /[^\x00-\x7F]/;

/**
 * Ultra-fast Turkish-aware lowercase conversion (~20x faster than ICU toLocaleLowerCase('tr-TR')
 * across 120,000+ entries while preserving İ->i and I->ı accuracy).
 */
function fastTrLower(str: string): string {
  let hasSpecialI = false;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c === 73 || c === 304) {
      hasSpecialI = true;
      break;
    }
  }
  if (!hasSpecialI) return str.toLowerCase();
  return str.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
}

function fastTrCapitalize(str: string): string {
  const lower = fastTrLower(str.trim());
  if (!lower) return '';
  const first = lower.charAt(0);
  const upperFirst = first === 'i' ? 'İ' : first === 'ı' ? 'I' : first.toUpperCase();
  return upperFirst + lower.slice(1);
}

function fastNormalizeEnglish(wLower: string): string {
  return NON_ASCII_REGEX.test(wLower) ? normalizeForSearch(wLower) : wLower;
}

/**
 * Splits Turkish meanings by comma/semicolon, trims whitespace, and removes exact duplicate senses
 * while preserving original order.
 * Example: "küçültmek, küçültmek, alçalmak" -> ["küçültmek", "alçalmak"]
 */
function deduplicateTurkishMeanings(rawMeaning: string, existing?: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  if (existing) {
    for (let i = 0; i < existing.length; i++) {
      const clean = existing[i].trim();
      if (!clean) continue;
      const key = fastTrLower(clean);
      if (!seen.has(key)) {
        seen.add(key);
        result.push(clean);
      }
    }
  }

  const parts = rawMeaning.split(/[,;]/);
  for (let i = 0; i < parts.length; i++) {
    const clean = parts[i].trim().replace(/\s+/g, ' ');
    if (!clean) continue;
    const key = fastTrLower(clean);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  }

  return result;
}

/**
 * Splits POS labels by comma/semicolon/slash, trims whitespace, normalizes capitalization,
 * and removes duplicate labels while preserving order.
 * Example: "fiil, sıfat, fiil, sıfat" -> ["Fiil", "Sıfat"]
 */
function deduplicatePosLabels(rawPos: string | undefined, existing?: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  if (existing) {
    for (let i = 0; i < existing.length; i++) {
      const clean = fastTrCapitalize(existing[i]);
      if (!clean) continue;
      const key = fastTrLower(clean);
      if (!seen.has(key)) {
        seen.add(key);
        result.push(clean);
      }
    }
  }

  if (rawPos) {
    const parts = rawPos.split(/[,;/]/);
    for (let i = 0; i < parts.length; i++) {
      const clean = fastTrCapitalize(parts[i]);
      if (!clean) continue;
      const key = fastTrLower(clean);
      if (!seen.has(key)) {
        seen.add(key);
        result.push(clean);
      }
    }
  }

  return result;
}

function mapRawPosToPartOfSpeech(rawPos?: string): PartOfSpeech {
  const firstRaw = (rawPos || '').split(/[,;/]/)[0] || '';
  const clean = fastTrLower(firstRaw.trim());
  if (clean === 'fiil' || clean === 'verb' || clean === 'v') return 'verb';
  if (clean === 'sıfat' || clean === 'sifat' || clean === 'adjective' || clean === 'adj') return 'adjective';
  if (clean === 'zarf' || clean === 'adverb' || clean === 'adv') return 'adverb';
  if (clean === 'edat' || clean === 'preposition' || clean === 'prep') return 'preposition';
  if (clean === 'bağlaç' || clean === 'baglac' || clean === 'conjunction' || clean === 'conj') return 'conjunction';
  return 'noun';
}

function getDefaultTurkishPosLabel(pos: PartOfSpeech, rawPos?: string): string {
  const trimmed = (rawPos || '').trim();
  if (trimmed) return trimmed;
  switch (pos) {
    case 'verb': return 'Fiil';
    case 'adjective':
    case 'adj': return 'Sıfat';
    case 'adverb':
    case 'adv': return 'Zarf';
    case 'preposition': return 'Edat';
    case 'conjunction': return 'Bağlaç';
    default: return 'İsim';
  }
}

// ---------------------------------------------------------------------------
// Smart Inflectional Suffix Deduplication Filter
// ---------------------------------------------------------------------------

function normalizeTrSenseForOverlap(sense: string): string {
  let s = fastTrLower(sense);
  if (s.includes('(')) {
    s = s.replace(/\([^)]*\)/g, '');
  }
  return s.replace(/\s+/g, ' ').trim();
}

function stripTrInflectionBase(normSense: string): string {
  let b = normSense;
  if (b.startsWith('daha ')) b = b.slice(5).trim();
  else if (b.startsWith('en ')) b = b.slice(3).trim();

  if (b.length >= 6 && (b.endsWith('lar') || b.endsWith('ler'))) {
    b = b.slice(0, -3);
  }
  if (b.length >= 5 && (b.endsWith('mak') || b.endsWith('mek'))) {
    b = b.slice(0, -3);
  } else if (b.length >= 5 && (b.endsWith('ma') || b.endsWith('me'))) {
    b = b.slice(0, -2);
  }
  return b.trim();
}

/**
 * Generates possible English root word candidates for common regular inflectional suffixes:
 * -ies, -ied, -ier, -iest, -es, -s, -ed, -d, -ing, -er, -est
 */
function getCandidateRoots(wLower: string): string[] {
  const len = wLower.length;
  if (len < 4 || wLower.includes(' ')) return [];

  const out: string[] = [];
  const add = (cand: string) => {
    if (cand.length >= 2 && cand !== wLower && !out.includes(cand)) {
      out.push(cand);
    }
  };

  if (len >= 5 && wLower.endsWith('ies')) add(wLower.slice(0, -3) + 'y');
  if (len >= 5 && wLower.endsWith('ied')) add(wLower.slice(0, -3) + 'y');
  if (len >= 5 && wLower.endsWith('ier')) add(wLower.slice(0, -3) + 'y');
  if (len >= 6 && wLower.endsWith('iest')) add(wLower.slice(0, -4) + 'y');

  if (len >= 4 && wLower.endsWith('es')) {
    add(wLower.slice(0, -2));
    add(wLower.slice(0, -1));
  }
  if (
    len >= 4 &&
    wLower.endsWith('s') &&
    !wLower.endsWith('ss') &&
    !wLower.endsWith('us') &&
    !wLower.endsWith('is')
  ) {
    add(wLower.slice(0, -1));
  }

  if (len >= 5 && wLower.endsWith('ed')) {
    const base = wLower.slice(0, -2);
    add(base);
    add(wLower.slice(0, -1)); // derogated -> derogate
    if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
      add(base.slice(0, -1)); // stopped -> stop
    }
  } else if (len >= 4 && wLower.endsWith('d')) {
    add(wLower.slice(0, -1));
  }

  if (len >= 5 && wLower.endsWith('ing')) {
    const base = wLower.slice(0, -3);
    add(base);
    add(base + 'e');
    if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
      add(base.slice(0, -1)); // running -> run
    }
    if (base.length >= 2 && base.endsWith('y')) {
      add(base.slice(0, -1) + 'ie'); // lying -> lie
    }
  }

  if (len >= 4 && wLower.endsWith('er')) {
    const base = wLower.slice(0, -2);
    add(base);
    add(base + 'e');
    if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
      add(base.slice(0, -1)); // bigger -> big
    }
  }

  if (len >= 5 && wLower.endsWith('est')) {
    const base = wLower.slice(0, -3);
    add(base);
    add(base + 'e');
    if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
      add(base.slice(0, -1)); // biggest -> big
    }
  }

  return out;
}

interface RootSenseSignature {
  exact: Set<string>;
  stems: Set<string>;
}

function buildRootSignature(senses: string[]): RootSenseSignature {
  const exact = new Set<string>();
  const stems = new Set<string>();
  for (let i = 0; i < senses.length; i++) {
    const norm = normalizeTrSenseForOverlap(senses[i]);
    if (!norm) continue;
    exact.add(norm);
    const base = stripTrInflectionBase(norm);
    if (base.length >= 2) {
      stems.add(base);
    }
  }
  return { exact, stems };
}

/**
 * Full 2-Stage Cleaning & Filtering Layer for external sozluk.json:
 *  1. Deduplicates Turkish meanings, deduplicates POS labels, and merges duplicate English rows.
 *  2. Builds a fast root Map (from merged sozluk.json + 2,575 Prep Cards) and removes inflected
 *     duplicates (-ed, -d, -s, -es, -ies, -ing, -er, -est) whose meanings overlap the existing root,
 *     while strictly preserving inflected words with distinct meanings (e.g. "glasses: gözlük").
 *  3. Excludes any word already present in the 2,575 Prep Cards set (zero-collision guarantee).
 */
export function cleanRawOfflineDictionary(rawData: CompactGeneralWord[]): CompactGeneralWord[] {
  interface MergedRecord {
    w: string;
    senses: string[];
    posLabels: string[];
  }

  const mergedMap = new Map<string, MergedRecord>();

  // Stage 1: Merge duplicate rows + deduplicate Turkish meanings & POS labels
  for (let i = 0; i < rawData.length; i++) {
    const item = rawData[i];
    if (!item || typeof item.w !== 'string' || typeof item.t !== 'string') continue;

    const w = item.w.trim();
    const t = item.t.trim();
    if (!w || !t) continue;

    const wLower = w.toLowerCase();
    const existing = mergedMap.get(wLower);

    if (existing) {
      // Prefer natural non-ALL-CAPS casing if current stored display is ALL CAPS
      if (existing.w === existing.w.toUpperCase() && w !== w.toUpperCase()) {
        existing.w = w;
      }
      existing.senses = deduplicateTurkishMeanings(t, existing.senses);
      existing.posLabels = deduplicatePosLabels(item.p, existing.posLabels);
    } else {
      const senses = deduplicateTurkishMeanings(t);
      if (senses.length === 0) continue;
      const posLabels = deduplicatePosLabels(item.p);
      mergedMap.set(wLower, { w, senses, posLabels });
    }
  }

  // Stage 2: Build root lookup Map (preferring sozluk.json's own root meanings first,
  // then adding Prep Card roots that aren't in sozluk.json while skipping "(çoğul)" plural notes)
  const rootSignatureCache = new Map<string, RootSenseSignature>();
  const prepRootSenses = new Map<string, string[]>();

  for (let i = 0; i < INITIAL_WORDS.length; i++) {
    const pw = INITIAL_WORDS[i];
    const pwLower = pw.word.trim().toLowerCase();
    if (!pwLower || mergedMap.has(pwLower)) continue;
    const rawSenses = deduplicateTurkishMeanings(pw.trMeaning || '').filter(
      (s) => !fastTrLower(s).includes('(çoğul)')
    );
    if (rawSenses.length > 0) {
      prepRootSenses.set(pwLower, rawSenses);
    }
  }

  const getRootSignature = (rootLower: string): RootSenseSignature | null => {
    const cached = rootSignatureCache.get(rootLower);
    if (cached) return cached;

    const mergedRoot = mergedMap.get(rootLower);
    if (mergedRoot) {
      const sig = buildRootSignature(mergedRoot.senses);
      rootSignatureCache.set(rootLower, sig);
      return sig;
    }

    const prepSenses = prepRootSenses.get(rootLower);
    if (prepSenses) {
      const sig = buildRootSignature(prepSenses);
      rootSignatureCache.set(rootLower, sig);
      return sig;
    }

    return null;
  };

  const cleanedOutput: CompactGeneralWord[] = [];

  for (const [wLower, rec] of mergedMap) {
    // Strict zero-collision shield against the 2,575 Prep Cards
    if (PREP_WORDS_LOWER_SET.has(wLower)) continue;

    // Smart inflectional suffix check against existing roots
    const candidateRoots = getCandidateRoots(wLower);
    let isRedundantInflection = false;

    for (let c = 0; c < candidateRoots.length; c++) {
      const rootSig = getRootSignature(candidateRoots[c]);
      if (!rootSig) continue;

      let matchedCount = 0;
      let primarySenseMatched = false;

      for (let s = 0; s < rec.senses.length; s++) {
        const norm = normalizeTrSenseForOverlap(rec.senses[s]);
        if (!norm) continue;
        const base = stripTrInflectionBase(norm);
        const overlaps =
          rootSig.exact.has(norm) || (base.length >= 2 && rootSig.stems.has(base));

        if (overlaps) {
          matchedCount++;
          if (s === 0) primarySenseMatched = true;
        }
      }

      if (matchedCount > 0) {
        const overlapRatio = matchedCount / rec.senses.length;
        // Remove only when the inflection repeats the root's meaning:
        // - Primary sense overlaps AND at least half of senses overlap, OR
        // - Overwhelming majority (>= 65%) of senses overlap
        // Preserves semantically distinct inflections like "glasses: gözlük, bardaklar"
        if ((primarySenseMatched && overlapRatio >= 0.5) || overlapRatio >= 0.65) {
          isRedundantInflection = true;
          break;
        }
      }
    }

    if (isRedundantInflection) continue;

    cleanedOutput.push({
      w: rec.w,
      p: rec.posLabels.length > 0 ? rec.posLabels.join(', ') : 'İsim',
      t: rec.senses.join(', '),
    });
  }

  return cleanedOutput;
}

function canonicalizePos(pos?: PartOfSpeech): PartOfSpeech {
  if (pos === 'adj' || pos === 'adjective') return 'adjective';
  if (pos === 'adv' || pos === 'adverb') return 'adverb';
  if (pos === 'verb') return 'verb';
  if (pos === 'preposition') return 'preposition';
  if (pos === 'conjunction') return 'conjunction';
  return 'noun';
}

// Built-in offline fallback for common dual-POS Prep words (e.g., curb: verb in Tier 1, noun in Tier 2)
// Used only when remote sozluk.json hasn't supplied an entry for that word + secondary POS yet.
const BUILTIN_PREP_SECONDARY_POS_FALLBACK: Record<string, SecondaryPosMeaning[]> = {
  curb: [{ pos: 'noun', posLabel: 'İsim', meanings: 'kaldırım kenarı, gem' }],
  address: [{ pos: 'noun', posLabel: 'İsim', meanings: 'adres, hitap, konuşma' }],
  plant: [{ pos: 'verb', posLabel: 'Fiil', meanings: 'dikmek, ekmek, yerleştirmek' }],
  book: [{ pos: 'verb', posLabel: 'Fiil', meanings: 'yer ayırtmak, rezervasyon yaptırmak' }],
  fine: [{ pos: 'noun', posLabel: 'İsim', meanings: 'para cezası' }],
  object: [{ pos: 'verb', posLabel: 'Fiil', meanings: 'itiraz etmek, karşı çıkmak' }],
  present: [{ pos: 'verb', posLabel: 'Fiil', meanings: 'sunmak, takdim etmek' }],
  record: [{ pos: 'verb', posLabel: 'Fiil', meanings: 'kaydetmek, kayda geçirmek' }],
  conduct: [{ pos: 'noun', posLabel: 'İsim', meanings: 'davranış, tutum, yönetim' }],
  content: [{ pos: 'adjective', posLabel: 'Sıfat', meanings: 'memnun, hoşnut' }],
  novel: [{ pos: 'adjective', posLabel: 'Sıfat', meanings: 'yeni, özgün, alışılmadık' }],
  minute: [{ pos: 'adjective', posLabel: 'Sıfat', meanings: 'çok küçük, ayrıntılı' }],
  project: [{ pos: 'verb', posLabel: 'Fiil', meanings: 'yansıtmak, öngörmek, tasarlamak' }],
  subject: [{ pos: 'adjective', posLabel: 'Sıfat', meanings: 'tabi, maruz, bağlı' }],
};

/**
 * Extracts ONLY different-POS meanings from raw Tier-2 sozluk.json rows for words that exist
 * in Tier-1 (Prep Cards), completely discarding any Tier-2 row matching the Tier-1 POS.
 */
function extractPrepDifferentPosMeanings(
  rawData: CompactGeneralWord[]
): Record<string, SecondaryPosMeaning[]> {
  const prepInfoMap = new Map<
    string,
    { pos: PartOfSpeech; existingSenseKeys: Set<string> }
  >();

  for (let i = 0; i < INITIAL_WORDS.length; i++) {
    const pw = INITIAL_WORDS[i];
    const wLower = toEnglishLookupLower((pw.word || '').trim());
    if (!wLower) continue;
    const primaryPos = canonicalizePos(pw.partOfSpeech || pw.type);
    const existingKeys = new Set<string>();
    const rawSenses = deduplicateTurkishMeanings(pw.trMeaning || pw.meaning || '');
    for (let s = 0; s < rawSenses.length; s++) {
      existingKeys.add(fastTrLower(rawSenses[s]));
    }
    prepInfoMap.set(wLower, { pos: primaryPos, existingSenseKeys: existingKeys });
  }

  const acc = new Map<string, Map<PartOfSpeech, string[]>>();

  for (let i = 0; i < rawData.length; i++) {
    const item = rawData[i];
    if (!item || typeof item.w !== 'string' || typeof item.t !== 'string') continue;
    const wLower = toEnglishLookupLower(item.w.trim());
    if (!wLower) continue;

    const prepInfo = prepInfoMap.get(wLower);
    if (!prepInfo) continue;

    const rawPosParts = (item.p || '')
      .split(/[,;/]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (rawPosParts.length === 0) continue;

    const mappedPosSet = new Set<PartOfSpeech>(
      rawPosParts.map((part) => canonicalizePos(mapRawPosToPartOfSpeech(part)))
    );

    // Strictly skip if this Tier-2 row shares the same POS as Tier 1 (or is an ambiguous multi-POS row containing Tier-1 POS)
    if (mappedPosSet.has(prepInfo.pos) || mappedPosSet.size !== 1) continue;

    const secondaryPos = Array.from(mappedPosSet)[0];
    const candidateSenses = deduplicateTurkishMeanings(item.t).filter(
      (s) => !prepInfo.existingSenseKeys.has(fastTrLower(s))
    );
    if (candidateSenses.length === 0) continue;

    let byPos = acc.get(wLower);
    if (!byPos) {
      byPos = new Map<PartOfSpeech, string[]>();
      acc.set(wLower, byPos);
    }

    const prevSenses = byPos.get(secondaryPos) || [];
    const mergedSenses = deduplicateTurkishMeanings(candidateSenses.join(', '), prevSenses);
    byPos.set(secondaryPos, mergedSenses);
  }

  const result: Record<string, SecondaryPosMeaning[]> = {};
  for (const [wLower, byPos] of acc) {
    const list: SecondaryPosMeaning[] = [];
    for (const [pos, senses] of byPos) {
      if (senses.length === 0) continue;
      list.push({
        pos,
        posLabel: getDefaultTurkishPosLabel(pos),
        meanings: senses.slice(0, 5).join(', '),
      });
    }
    if (list.length > 0) {
      result[wLower] = list;
    }
  }

  return result;
}

function cleanRawOfflineDictionaryWithExtras(
  rawData: CompactGeneralWord[]
): PersistedDictBundle {
  return {
    dict: cleanRawOfflineDictionary(rawData),
    prepExtras: extractPrepDifferentPosMeanings(rawData),
  };
}

/**
 * Converts a compact external offline dictionary entry (`sozluk.json`)
 * into a clean WordEntry carrying ONLY word, part of speech, and Turkish meaning.
 */
export function createGeneralWordEntry(entry: IndexedOfflineWord): WordEntry {
  return {
    id: `off_${entry.wLower.replace(/[^a-z0-9]/g, '_')}`,
    word: entry.w,
    partOfSpeech: entry.pos,
    type: entry.pos === 'adjective' ? 'adj' : entry.pos === 'adverb' ? 'adv' : entry.pos,
    posLabel: entry.p,
    cefrLevel: 'Genel' as CefrLevel,
    level: 'Genel' as CefrLevel,
    trMeaning: entry.t,
    meaning: entry.t,
    enExample: '',
    exampleEn: '',
    trExample: '',
    exampleTr: '',
    academicNote: '',
    prepExamTip: '',
    collocations: undefined,
    isCustom: false,
    isFavorite: false,
    isGeneralDict: true,
    isOnlineDict: false,
    status: 'calisiliyor',
  };
}

// ---------------------------------------------------------------------------
// Persistent Storage Helpers (Cache API primary + IndexedDB fallback)
// Cache key / version: "sozluk_clean_v3"
// ---------------------------------------------------------------------------

async function purgeLegacyRemoteCaches(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if ('caches' in window) {
      for (const legacyName of LEGACY_REMOTE_DICT_CACHE_NAMES) {
        await window.caches.delete(legacyName);
      }
    }
  } catch {
    // ignore
  }
  try {
    const db = await openDictIndexedDb();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          const store = tx.objectStore(IDB_STORE);
          for (const legacyKey of LEGACY_IDB_KEYS) {
            store.delete(legacyKey);
          }
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        } catch {
          db.close();
          resolve();
        }
      });
    }
  } catch {
    // ignore
  }
}

async function readFromCacheApi(): Promise<string | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await window.caches.open(REMOTE_DICT_CACHE_NAME);
    const cached = await cache.match(REMOTE_SOZLUK_URL);
    if (!cached) return null;
    const text = await cached.text();
    const trimmed = text.trim();
    return trimmed.startsWith('{') || trimmed.startsWith('[') ? text : null;
  } catch {
    return null;
  }
}

async function writeToCacheApi(jsonText: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window)) return false;
  try {
    const cache = await window.caches.open(REMOTE_DICT_CACHE_NAME);
    const response = new Response(jsonText, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
    });
    await cache.put(REMOTE_SOZLUK_URL, response);
    return true;
  } catch {
    return false;
  }
}

function openDictIndexedDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readFromIndexedDb(): Promise<string | null> {
  const db = await openDictIndexedDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        const val = req.result;
        db.close();
        if (typeof val === 'string') {
          const trimmed = val.trim();
          if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
            resolve(val);
            return;
          }
        }
        resolve(null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeToIndexedDb(jsonText: string): Promise<boolean> {
  const db = await openDictIndexedDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(jsonText, IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

function parsePersistedBundle(text: string): PersistedDictBundle | null {
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return { dict: parsed as CompactGeneralWord[], prepExtras: {} };
    }
    if (parsed && Array.isArray(parsed.dict) && parsed.dict.length > 0) {
      return {
        dict: parsed.dict as CompactGeneralWord[],
        prepExtras:
          parsed.prepExtras && typeof parsed.prepExtras === 'object'
            ? (parsed.prepExtras as Record<string, SecondaryPosMeaning[]>)
            : {},
      };
    }
  } catch {
    // Corrupt cache entry -> fall through
  }
  return null;
}

async function readPersistedCleanedDictionary(): Promise<PersistedDictBundle | null> {
  // 1. Try Cache API ("sozluk_clean_v3") first
  const cachedText = await readFromCacheApi();
  if (cachedText) {
    const bundle = parsePersistedBundle(cachedText);
    if (bundle) return bundle;
  }

  // 2. Try IndexedDB ("sozluk_clean_v3") fallback
  const idbText = await readFromIndexedDb();
  if (idbText) {
    const bundle = parsePersistedBundle(idbText);
    if (bundle) return bundle;
  }

  return null;
}

async function persistCleanedDictionary(bundle: PersistedDictBundle): Promise<void> {
  const jsonText = JSON.stringify(bundle);
  const savedToCache = await writeToCacheApi(jsonText);
  if (!savedToCache) {
    await writeToIndexedDb(jsonText);
  }
  await purgeLegacyRemoteCaches();
}

function isTrLeadingTrimChar(code: number): boolean {
  return (
    code <= 32 ||
    code === 46 || // .
    code === 44 || // ,
    code === 59 || // ;
    code === 58 || // :
    code === 33 || // !
    code === 63 || // ?
    code === 34 || // "
    code === 39 || // '
    code === 47 || // /
    code === 41 || // )
    (code >= 48 && code <= 57) // 0-9
  );
}

function isTrTrailingTrimChar(code: number): boolean {
  return (
    code <= 32 ||
    code === 46 ||
    code === 44 ||
    code === 59 ||
    code === 58 ||
    code === 33 ||
    code === 63 ||
    code === 34 ||
    code === 39 ||
    code === 47
  );
}

/**
 * Fast zero-regex check: does rawLower (already .toLocaleLowerCase('tr-TR')) contain a piece
 * separated by outside-parentheses ',' or ';' that exactly equals targetLower?
 */
export function hasExactOutsideParenTurkishPiece(rawLower: string, targetLower: string): boolean {
  if (!rawLower || !targetLower || !rawLower.includes(targetLower)) return false;

  let parenDepth = 0;
  let piece = '';
  let prevSpace = false;

  const matchesTarget = (): boolean => {
    let start = 0;
    let end = piece.length;
    while (start < end && isTrLeadingTrimChar(piece.charCodeAt(start))) start++;
    while (end > start && isTrTrailingTrimChar(piece.charCodeAt(end - 1))) end--;
    if (end - start !== targetLower.length) return false;
    return piece.slice(start, end) === targetLower;
  };

  for (let i = 0; i < rawLower.length; i++) {
    const ch = rawLower[i];
    if (ch === '(') {
      parenDepth++;
      continue;
    }
    if (ch === ')') {
      if (parenDepth > 0) parenDepth--;
      continue;
    }
    if (parenDepth > 0) continue;

    if (ch === ',' || ch === ';') {
      if (piece.length >= targetLower.length && matchesTarget()) return true;
      piece = '';
      prevSpace = false;
    } else if (ch <= ' ') {
      if (!prevSpace && piece.length > 0) {
        piece += ' ';
        prevSpace = true;
      }
    } else {
      piece += ch;
      prevSpace = false;
    }
  }

  return piece.length >= targetLower.length && matchesTarget();
}

// ---------------------------------------------------------------------------
// External Offline Dictionary Singleton (Clean Deduplicated Roots, <2ms queries)
// ---------------------------------------------------------------------------

class ExternalOfflineDictionary {
  private map: Map<string, IndexedOfflineWord> | null = null;
  private entries: IndexedOfflineWord[] = [];
  private byEnFirstChar: Map<string, IndexedOfflineWord[]> = new Map();
  private byTrFirstChar: Map<string, IndexedOfflineWord[]> = new Map();
  private byTrSenseFirstChar: Map<string, IndexedOfflineWord[]> = new Map();
  private prepExtraSenses: Map<string, SecondaryPosMeaning[]> = new Map();
  private loadPromise: Promise<IndexedOfflineWord[]> | null = null;
  private isLoaded = false;
  private hasRemoteLoaded = false;
  private listeners: Array<() => void> = [];

  constructor() {
    if (typeof window !== 'undefined') {
      const startLoad = () => {
        this.load().catch(() => {});
      };

      if (document.readyState === 'complete' || document.readyState === 'interactive') {
        setTimeout(startLoad, 40);
      } else {
        window.addEventListener('DOMContentLoaded', startLoad, { once: true });
      }

      // If first launch happened offline (using local fallback), automatically download, clean,
      // and persist the full GitHub dictionary the moment internet connectivity returns.
      window.addEventListener('online', () => {
        if (!this.hasRemoteLoaded) {
          this.refreshFromRemoteIfNeeded().catch(() => {});
        }
      });
    }
  }

  private static readonly SUPPLEMENTAL_GENERAL_WORDS: CompactGeneralWord[] = [
    { w: 'towbar', p: 'İsim', t: 'Çeki demiri' },
  ];

  /**
   * Indexes already-cleaned CompactGeneralWord[] into O(1) exact map + first-letter buckets
   * while enforcing the strict zero-collision shield against `PREP_WORDS_LOWER_SET`.
   */
  private async indexCleanedDataset(
    cleanedData: CompactGeneralWord[],
    isRemote: boolean,
    prepExtras?: Record<string, SecondaryPosMeaning[]>
  ): Promise<IndexedOfflineWord[]> {
    const nextMap = new Map<string, IndexedOfflineWord>();
    const nextEntries: IndexedOfflineWord[] = [];
    const nextByEn = new Map<string, IndexedOfflineWord[]>();
    const nextByTr = new Map<string, IndexedOfflineWord[]>();
    const nextByTrSense = new Map<string, IndexedOfflineWord[]>();

    // Load local /sozluk-yama.json patch once and apply hide/update/add deterministically
    const patch = await fetchDictionaryPatch();
    const hiddenPatchKeys = new Set<string>();
    for (let i = 0; i < patch.hide.length; i++) {
      const key = normalizePatchWordKey(patch.hide[i]);
      if (key) hiddenPatchKeys.add(key);
    }

    const updatePatchMap = new Map<string, DictionaryPatchUpdateItem>();
    for (let i = 0; i < patch.update.length; i++) {
      const upd = patch.update[i];
      const key = normalizePatchWordKey(upd.w);
      if (key && upd.t.trim()) {
        updatePatchMap.set(key, upd);
      }
    }

    // Identify keys already present in base datasets so unseen Sheets rows can be injected as new entries
    const existingBaseKeys = new Set<string>();
    for (let i = 0; i < patch.add.length; i++) {
      const k = normalizePatchWordKey(patch.add[i].w);
      if (k) existingBaseKeys.add(k);
    }
    for (let i = 0; i < ExternalOfflineDictionary.SUPPLEMENTAL_GENERAL_WORDS.length; i++) {
      const k = normalizePatchWordKey(ExternalOfflineDictionary.SUPPLEMENTAL_GENERAL_WORDS[i].w);
      if (k) existingBaseKeys.add(k);
    }
    for (let i = 0; i < cleanedData.length; i++) {
      const wStr = cleanedData[i]?.w;
      if (typeof wStr === 'string') {
        const k = normalizePatchWordKey(wStr);
        if (k) existingBaseKeys.add(k);
      }
    }

    const syntheticSheetAdds: CompactGeneralWord[] = [];
    for (const [key, upd] of updatePatchMap.entries()) {
      if (upd.fromSheets && !existingBaseKeys.has(key) && !hiddenPatchKeys.has(key)) {
        syntheticSheetAdds.push({ w: upd.w.trim(), p: upd.p || '', t: upd.t.trim() });
      }
    }

    const patchAddCount = syntheticSheetAdds.length + patch.add.length;
    const combinedData: CompactGeneralWord[] = [
      ...syntheticSheetAdds,
      ...patch.add,
      ...ExternalOfflineDictionary.SUPPLEMENTAL_GENERAL_WORDS,
      ...cleanedData,
    ];

    let chunkStart = typeof performance !== 'undefined' ? performance.now() : 0;

    for (let i = 0; i < combinedData.length; i++) {
      // Yield periodically so UI animations (e.g. Splash Screen 0%->100%) remain 60fps smooth
      if (i > 0 && (i & 255) === 0 && typeof performance !== 'undefined') {
        if (performance.now() - chunkStart >= 8) {
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
          chunkStart = performance.now();
        }
      }

      const item = combinedData[i];
      if (!item || typeof item.w !== 'string' || typeof item.t !== 'string') continue;

      const w = item.w.trim();
      if (!w) continue;

      // Exact patch key preserves trailing hyphens (e.g. "eigen-")
      const patchKey = normalizePatchWordKey(w);
      if (hiddenPatchKeys.has(patchKey)) continue;

      const patchOverride = updatePatchMap.get(patchKey);
      const isPatched = i < patchAddCount || Boolean(patchOverride);
      const t = (patchOverride ? patchOverride.t : item.t).trim();
      const rawP = patchOverride && patchOverride.p ? patchOverride.p : item.p;
      if (!t) continue;

      const wLower = toEnglishLookupLower(w);

      // Strict zero-collision shield: never import any word already in the Prep Cards Set
      if (PREP_WORDS_LOWER_SET.has(wLower) || PREP_WORDS_LOWER_SET.has(patchKey)) continue;
      if (nextMap.has(wLower)) continue;

      const pos = mapRawPosToPartOfSpeech(rawP);
      const pLabel = getDefaultTurkishPosLabel(pos, rawP);
      const wNorm = fastNormalizeEnglish(wLower);
      const tLower = toTurkishLower(t);
      const tNorm = normalizeForSearch(t);
      const trSenses = splitTurkishSenses(t);

      const indexed: IndexedOfflineWord = {
        w,
        wLower,
        wNorm,
        p: pLabel,
        pos,
        t,
        tLower,
        tNorm,
        trSenses,
        isPatched,
      };

      nextMap.set(wLower, indexed);
      nextEntries.push(indexed);

      // Bucket by first character of English normalized word for instant O(bucket) prefix search
      const enKey = wNorm.charAt(0);
      if (enKey) {
        let bucket = nextByEn.get(enKey);
        if (!bucket) {
          bucket = [];
          nextByEn.set(enKey, bucket);
        }
        bucket.push(indexed);
      }

      // Bucket by first character of primary Turkish meaning (ASCII normalized fallback)
      const trKey = tNorm.charAt(0);
      if (trKey) {
        let bucket = nextByTr.get(trKey);
        if (!bucket) {
          bucket = [];
          nextByTr.set(trKey, bucket);
        }
        bucket.push(indexed);
      }

      // Bucket by exact Turkish-lowercase first character of EVERY comma/semicolon-separated sense
      const addedSenseChars = new Set<string>();
      for (let s = 0; s < trSenses.length; s++) {
        const ch = trSenses[s].lower.charAt(0);
        if (!ch || addedSenseChars.has(ch)) continue;
        addedSenseChars.add(ch);
        let bucket = nextByTrSense.get(ch);
        if (!bucket) {
          bucket = [];
          nextByTrSense.set(ch, bucket);
        }
        bucket.push(indexed);
      }
    }

    const nextPrepExtras = new Map<string, SecondaryPosMeaning[]>();
    if (prepExtras) {
      for (const [key, list] of Object.entries(prepExtras)) {
        if (hiddenPatchKeys.has(normalizePatchWordKey(key))) continue;
        if (Array.isArray(list) && list.length > 0) {
          nextPrepExtras.set(toEnglishLookupLower(key.trim()), list);
        }
      }
    }

    this.map = nextMap;
    this.entries = nextEntries;
    this.byEnFirstChar = nextByEn;
    this.byTrFirstChar = nextByTr;
    this.byTrSenseFirstChar = nextByTrSense;
    this.prepExtraSenses = nextPrepExtras;
    this.isLoaded = true;
    if (isRemote) {
      this.hasRemoteLoaded = true;
    }
    this.notifyListeners();
    return nextEntries;
  }

  public getPrepExtraMeanings(word: string, primaryPos?: PartOfSpeech): SecondaryPosMeaning[] {
    const key = toEnglishLookupLower((word || '').trim());
    if (!key) return [];
    const primaryCanonical = primaryPos ? canonicalizePos(primaryPos) : null;

    const fromRemote = this.prepExtraSenses.get(key) || [];
    const fromFallback = BUILTIN_PREP_SECONDARY_POS_FALLBACK[key] || [];
    const mergedByPos = new Map<PartOfSpeech, SecondaryPosMeaning>();

    for (const item of fromRemote) {
      const pos = canonicalizePos(item.pos);
      if (primaryCanonical && pos === primaryCanonical) continue;
      if (!mergedByPos.has(pos)) {
        mergedByPos.set(pos, { ...item, pos });
      }
    }
    for (const item of fromFallback) {
      const pos = canonicalizePos(item.pos);
      if (primaryCanonical && pos === primaryCanonical) continue;
      if (!mergedByPos.has(pos)) {
        mergedByPos.set(pos, { ...item, pos });
      }
    }

    return Array.from(mergedByPos.values());
  }

  private async fetchRemoteCleanAndPersist(): Promise<PersistedDictBundle | null> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return null;
    }
    try {
      const response = await fetch(REMOTE_SOZLUK_URL, {
        mode: 'cors',
        cache: 'no-cache',
      });
      if (!response.ok) {
        throw new Error(`Remote sozluk.json HTTP ${response.status}`);
      }
      const text = await response.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return null;
      }

      // Run deduplication + smart inflectional filter + Tier-1 different-POS extraction
      const bundle = cleanRawOfflineDictionaryWithExtras(parsed as CompactGeneralWord[]);

      // Persist clean dict + Tier-1 different-POS extras permanently under "sozluk_clean_v3"
      persistCleanedDictionary(bundle).catch(() => {});
      return bundle;
    } catch {
      return null;
    }
  }

  private async fetchLocalFallback(): Promise<PersistedDictBundle> {
    try {
      const response = await fetch(LOCAL_FALLBACK_SOZLUK_URL, { cache: 'no-cache' });
      if (!response.ok) return { dict: [], prepExtras: {} };
      const parsed = await response.json();
      if (!Array.isArray(parsed)) return { dict: [], prepExtras: {} };
      return cleanRawOfflineDictionaryWithExtras(parsed as CompactGeneralWord[]);
    } catch {
      return { dict: [], prepExtras: {} };
    }
  }

  private async refreshFromRemoteIfNeeded(): Promise<void> {
    if (this.hasRemoteLoaded) return;
    const remoteBundle = await this.fetchRemoteCleanAndPersist();
    if (remoteBundle && remoteBundle.dict.length > 0) {
      await this.indexCleanedDataset(remoteBundle.dict, true, remoteBundle.prepExtras);
    }
  }

  /**
   * Persistent Offline-First Loader ("sozluk_clean_v3"):
   *  1. Check device storage ("sozluk_clean_v3" in Cache API / IndexedDB) first -> instant offline load.
   *  2. If not cached yet, download from GitHub Raw URL, run deduplication + inflection filter +
   *     different-POS extraction, and persist permanently under "sozluk_clean_v3".
   *  3. If offline on first launch & no cache exists, silently fall back to local `/sozluk.json`.
   */
  public async load(): Promise<IndexedOfflineWord[]> {
    if (this.map && this.hasRemoteLoaded) return this.entries;
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = (async () => {
      try {
        // 1. Device persistent storage ("sozluk_clean_v3" in Cache API / IndexedDB)
        const cachedBundle = await readPersistedCleanedDictionary();
        if (cachedBundle && cachedBundle.dict.length > 0) {
          return await this.indexCleanedDataset(cachedBundle.dict, true, cachedBundle.prepExtras);
        }

        // 2. First launch online download from GitHub Raw URL -> clean -> persist under "sozluk_clean_v3"
        const remoteBundle = await this.fetchRemoteCleanAndPersist();
        if (remoteBundle && remoteBundle.dict.length > 0) {
          return await this.indexCleanedDataset(remoteBundle.dict, true, remoteBundle.prepExtras);
        }

        // 3. Offline first-launch graceful fallback to local public/sozluk.json
        const localBundle = await this.fetchLocalFallback();
        return await this.indexCleanedDataset(localBundle.dict, false, localBundle.prepExtras);
      } catch (err) {
        console.error('Error loading offline dictionary:', err);
        this.map = new Map();
        this.entries = [];
        this.byEnFirstChar = new Map();
        this.byTrFirstChar = new Map();
        this.isLoaded = true;
        this.notifyListeners();
        return this.entries;
      } finally {
        if (!this.hasRemoteLoaded) {
          this.loadPromise = null;
        }
      }
    })();

    return this.loadPromise;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners() {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (e) {
        console.error('Offline dictionary subscriber error:', e);
      }
    }
  }

  public getIsLoaded(): boolean {
    return this.isLoaded;
  }

  public getHasRemoteLoaded(): boolean {
    return this.hasRemoteLoaded;
  }

  /**
   * Returns all deduplicated, inflection-cleaned external offline entries.
   */
  public getAllEntries(): IndexedOfflineWord[] {
    return this.entries;
  }

  /**
   * Fast O(1) exact match lookup by English word (automatically guaranteed not to collide with Prep Cards).
   */
  public findExact(word: string): WordEntry | null {
    if (!word) return null;
    const lower = toEnglishLower(word.trim());
    if (!lower || PREP_WORDS_LOWER_SET.has(lower)) return null;

    if (!this.map) {
      this.load();
      return null;
    }

    const found = this.map.get(lower);
    return found ? createGeneralWordEntry(found) : null;
  }

  /**
   * Word-start (`startsWith`) and word-boundary search on English word (`w`) and short Turkish meaning (`t`).
   * Uses first-letter buckets so results return in ~1-3ms on mobile.
   * Never performs mid-word substring `.includes()` matching.
   */
  public search(query: string, maxResults = 30, excludeWordsSet?: Set<string>): WordEntry[] {
    const trimmed = (query || '').trim();
    if (!trimmed) return [];

    if (!this.map) {
      this.load();
      return [];
    }

    const lowerQuery = toEnglishLower(trimmed);
    const normQuery = normalizeForSearch(trimmed);
    if (!normQuery) return [];
    const queryTokens = splitNormalizedTokens(normQuery);
    const firstChar = normQuery.charAt(0);

    const exactMatches: WordEntry[] = [];
    const prefixMatches: IndexedOfflineWord[] = [];
    const boundaryMatches: IndexedOfflineWord[] = [];
    const seen = new Set<string>();

    // 1. O(1) exact English word hit first
    const exactHit = this.map.get(lowerQuery);
    if (
      exactHit &&
      !PREP_WORDS_LOWER_SET.has(exactHit.wLower) &&
      (!excludeWordsSet || !excludeWordsSet.has(exactHit.wLower))
    ) {
      exactMatches.push(createGeneralWordEntry(exactHit));
      seen.add(exactHit.wLower);
    }

    // 2. Fast English startsWith scan using first-letter bucket
    const enBucket = this.byEnFirstChar.get(firstChar) || [];
    for (let i = 0; i < enBucket.length; i++) {
      const entry = enBucket[i];
      if (seen.has(entry.wLower)) continue;
      if (PREP_WORDS_LOWER_SET.has(entry.wLower)) continue;
      if (excludeWordsSet && excludeWordsSet.has(entry.wLower)) continue;

      if (entry.wLower.startsWith(lowerQuery) || entry.wNorm.startsWith(normQuery)) {
        seen.add(entry.wLower);
        prefixMatches.push(entry);
      }
    }

    if (prefixMatches.length > 1) {
      prefixMatches.sort(
        (a, b) => a.w.length - b.w.length || a.w.localeCompare(b.w, 'en', { sensitivity: 'base' })
      );
    }

    // 3. Fast Turkish startsWith scan using first-letter bucket
    if (exactMatches.length + prefixMatches.length < maxResults) {
      const trBucket = this.byTrFirstChar.get(firstChar) || [];
      for (let i = 0; i < trBucket.length; i++) {
        const entry = trBucket[i];
        if (seen.has(entry.wLower)) continue;
        if (PREP_WORDS_LOWER_SET.has(entry.wLower)) continue;
        if (excludeWordsSet && excludeWordsSet.has(entry.wLower)) continue;

        if (entry.tNorm.startsWith(normQuery)) {
          seen.add(entry.wLower);
          boundaryMatches.push(entry);
          if (boundaryMatches.length >= maxResults * 2) break;
        }
      }
    }

    // 4. Secondary word-boundary scan only when bucketed startsWith didn't fill results
    if (exactMatches.length + prefixMatches.length + boundaryMatches.length < maxResults) {
      const remaining = maxResults - (exactMatches.length + prefixMatches.length + boundaryMatches.length);
      for (let i = 0; i < this.entries.length; i++) {
        const entry = this.entries[i];
        if (seen.has(entry.wLower)) continue;
        if (PREP_WORDS_LOWER_SET.has(entry.wLower)) continue;
        if (excludeWordsSet && excludeWordsSet.has(entry.wLower)) continue;

        const inEn = entry.wNorm.includes(normQuery);
        const inTr = !inEn && entry.tNorm.includes(normQuery);
        if (!inEn && !inTr) continue;

        const matched = inEn
          ? matchesWordStartOrBoundary(entry.wNorm, splitNormalizedTokens(entry.wNorm), normQuery, queryTokens)
          : matchesWordStartOrBoundary(entry.tNorm, splitNormalizedTokens(entry.tNorm), normQuery, queryTokens);

        if (matched) {
          seen.add(entry.wLower);
          boundaryMatches.push(entry);
          if (boundaryMatches.length >= remaining + maxResults) break;
        }
      }
    }

    if (boundaryMatches.length > 1) {
      boundaryMatches.sort(
        (a, b) => a.w.length - b.w.length || a.w.localeCompare(b.w, 'en', { sensitivity: 'base' })
      );
    }

    return [
      ...exactMatches,
      ...prefixMatches.slice(0, maxResults).map(createGeneralWordEntry),
      ...boundaryMatches.slice(0, maxResults).map(createGeneralWordEntry),
    ].slice(0, maxResults);
  }

  /**
   * Lightweight startsWith-only autocomplete query for the live pop-up dropdown.
   * Bucketed by first letter for <2ms Top-8 suggestions on older mobile devices.
   */
  public searchAutocompleteStartsWith(
    query: string,
    maxResults = 8,
    excludeWordsSet?: Set<string>
  ): { exact: WordEntry | null; enStarts: WordEntry[]; trStarts: WordEntry[] } {
    const trimmed = (query || '').trim();
    if (!trimmed) return { exact: null, enStarts: [], trStarts: [] };

    if (!this.map) {
      this.load();
      return { exact: null, enStarts: [], trStarts: [] };
    }

    const lowerQuery = toEnglishLower(trimmed);
    const normQuery = normalizeForSearch(trimmed);
    if (!normQuery) return { exact: null, enStarts: [], trStarts: [] };

    let exact: WordEntry | null = null;
    const exactHit = this.map.get(lowerQuery);
    if (
      exactHit &&
      !PREP_WORDS_LOWER_SET.has(exactHit.wLower) &&
      (!excludeWordsSet || !excludeWordsSet.has(exactHit.wLower))
    ) {
      exact = createGeneralWordEntry(exactHit);
    }

    if (maxResults <= 0) {
      return { exact, enStarts: [], trStarts: [] };
    }

    const firstChar = normQuery.charAt(0);
    const enCandidates: IndexedOfflineWord[] = [];
    const trExactCandidates: IndexedOfflineWord[] = [];
    const trPrefixCandidates: IndexedOfflineWord[] = [];
    const seenEn = new Set<string>();
    if (exactHit) seenEn.add(exactHit.wLower);

    // 1. English startsWith strictly within the matching first-letter bucket
    const enBucket = this.byEnFirstChar.get(firstChar) || [];
    for (let i = 0; i < enBucket.length; i++) {
      const entry = enBucket[i];
      if (seenEn.has(entry.wLower)) continue;
      if (PREP_WORDS_LOWER_SET.has(entry.wLower)) continue;
      if (excludeWordsSet && excludeWordsSet.has(entry.wLower)) continue;

      if (entry.wLower.startsWith(lowerQuery) || entry.wNorm.startsWith(normQuery)) {
        seenEn.add(entry.wLower);
        enCandidates.push(entry);
      }
    }

    // 2. Turkish startsWith strictly within the matching Turkish first-letter bucket
    const trBucket = this.byTrFirstChar.get(firstChar) || [];
    for (let i = 0; i < trBucket.length; i++) {
      const entry = trBucket[i];
      if (seenEn.has(entry.wLower)) continue;
      if (PREP_WORDS_LOWER_SET.has(entry.wLower)) continue;
      if (excludeWordsSet && excludeWordsSet.has(entry.wLower)) continue;

      if (entry.tNorm === normQuery) {
        seenEn.add(entry.wLower);
        trExactCandidates.push(entry);
      } else if (entry.tNorm.startsWith(normQuery)) {
        seenEn.add(entry.wLower);
        trPrefixCandidates.push(entry);
      }
    }

    const byShorterThenAlpha = (a: IndexedOfflineWord, b: IndexedOfflineWord) =>
      a.w.length - b.w.length || a.w.localeCompare(b.w, 'en', { sensitivity: 'base' });

    enCandidates.sort(byShorterThenAlpha);
    trExactCandidates.sort(byShorterThenAlpha);
    trPrefixCandidates.sort(byShorterThenAlpha);

    const enStarts = enCandidates.slice(0, maxResults).map(createGeneralWordEntry);
    const trCombined = [...trExactCandidates, ...trPrefixCandidates]
      .slice(0, maxResults)
      .map(createGeneralWordEntry);

    return {
      exact,
      enStarts,
      trStarts: trCombined,
    };
  }

  /**
   * Fast O(bucket) existence check: does ANY English headword start with the query?
   * Used by auto-direction detection (Rule 2b).
   */
  public hasEnPrefixMatch(query: string, excludeWordsSet?: Set<string>): boolean {
    const trimmed = (query || '').trim();
    if (!trimmed || !this.map) return false;

    const lowerQuery = toEnglishLower(trimmed);
    const normQuery = normalizeForSearch(trimmed);
    const firstChar = lowerQuery.charAt(0) || normQuery.charAt(0);
    if (!firstChar) return false;

    const enBucket = this.byEnFirstChar.get(firstChar) || [];
    for (let i = 0; i < enBucket.length; i++) {
      const entry = enBucket[i];
      if (PREP_WORDS_LOWER_SET.has(entry.wLower)) continue;
      if (excludeWordsSet && excludeWordsSet.has(entry.wLower)) continue;
      if (entry.wLower.startsWith(lowerQuery) || entry.wNorm.startsWith(normQuery)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Fast O(bucket) existence check: does ANY split Turkish sense (or outside-parentheses ','/';' piece)
   * exactly equal the query (tr-TR)? Only runs for queries with length >= 2 and stops on first hit.
   */
  public hasTrSenseExactMatch(query: string, excludeWordsSet?: Set<string>): boolean {
    const trimmed = (query || '').trim();
    if (trimmed.length < 2 || !this.map) return false;

    const trQueryLower = toTurkishLower(trimmed);
    const firstChar = trQueryLower.charAt(0);
    if (!firstChar) return false;

    const senseBucket = this.byTrSenseFirstChar.get(firstChar) || [];
    for (let i = 0; i < senseBucket.length; i++) {
      const entry = senseBucket[i];
      if (PREP_WORDS_LOWER_SET.has(entry.wLower)) continue;
      if (excludeWordsSet && excludeWordsSet.has(entry.wLower)) continue;
      if (entry.tLower.includes('(')) {
        if (hasExactOutsideParenTurkishPiece(entry.tLower, trQueryLower)) {
          return true;
        }
      } else {
        for (let s = 0; s < entry.trSenses.length; s++) {
          if (entry.trSenses[s].lower === trQueryLower) {
            return true;
          }
        }
      }
    }
    return false;
  }

  /**
   * Fast O(bucket) existence check: does ANY split Turkish sense start with the query (tr-TR)?
   * Used by auto-direction detection (Rule 2b).
   */
  public hasTrSensePrefixMatch(query: string, excludeWordsSet?: Set<string>): boolean {
    const trimmed = (query || '').trim();
    if (!trimmed || !this.map) return false;

    const trQueryLower = toTurkishLower(trimmed);
    const firstChar = trQueryLower.charAt(0);
    if (!firstChar) return false;

    const senseBucket = this.byTrSenseFirstChar.get(firstChar) || [];
    for (let i = 0; i < senseBucket.length; i++) {
      const entry = senseBucket[i];
      if (PREP_WORDS_LOWER_SET.has(entry.wLower)) continue;
      if (excludeWordsSet && excludeWordsSet.has(entry.wLower)) continue;
      for (let s = 0; s < entry.trSenses.length; s++) {
        if (entry.trSenses[s].lower.startsWith(trQueryLower)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Strict EN->TR offline search matching ONLY English headwords (exact, startsWith, word-boundary).
   */
  public searchEnglishToTurkish(
    query: string,
    maxResults = 40,
    excludeWordsSet?: Set<string>
  ): WordEntry[] {
    const trimmed = (query || '').trim();
    if (!trimmed) return [];

    if (!this.map) {
      this.load();
      return [];
    }

    const lowerQuery = toEnglishLower(trimmed);
    const normQuery = normalizeForSearch(trimmed);
    if (!normQuery) return [];
    const queryTokens = splitNormalizedTokens(normQuery);
    const firstChar = lowerQuery.charAt(0) || normQuery.charAt(0);

    const exactMatches: WordEntry[] = [];
    const prefixMatches: IndexedOfflineWord[] = [];
    const boundaryMatches: IndexedOfflineWord[] = [];
    const seen = new Set<string>();

    const exactHit = this.map.get(lowerQuery);
    if (
      exactHit &&
      !PREP_WORDS_LOWER_SET.has(exactHit.wLower) &&
      (!excludeWordsSet || !excludeWordsSet.has(exactHit.wLower))
    ) {
      exactMatches.push(createGeneralWordEntry(exactHit));
      seen.add(exactHit.wLower);
    }

    const enBucket = this.byEnFirstChar.get(firstChar) || [];
    for (let i = 0; i < enBucket.length; i++) {
      const entry = enBucket[i];
      if (seen.has(entry.wLower)) continue;
      if (PREP_WORDS_LOWER_SET.has(entry.wLower)) continue;
      if (excludeWordsSet && excludeWordsSet.has(entry.wLower)) continue;

      if (entry.wLower.startsWith(lowerQuery) || entry.wNorm.startsWith(normQuery)) {
        seen.add(entry.wLower);
        prefixMatches.push(entry);
      }
    }

    if (prefixMatches.length > 1) {
      prefixMatches.sort(
        (a, b) => a.w.length - b.w.length || a.w.localeCompare(b.w, 'en', { sensitivity: 'base' })
      );
    }

    if (exactMatches.length + prefixMatches.length < maxResults) {
      const remaining = maxResults - (exactMatches.length + prefixMatches.length);
      for (let i = 0; i < this.entries.length; i++) {
        const entry = this.entries[i];
        if (seen.has(entry.wLower)) continue;
        if (PREP_WORDS_LOWER_SET.has(entry.wLower)) continue;
        if (excludeWordsSet && excludeWordsSet.has(entry.wLower)) continue;

        if (
          entry.wNorm.includes(normQuery) &&
          matchesWordStartOrBoundary(entry.wNorm, splitNormalizedTokens(entry.wNorm), normQuery, queryTokens)
        ) {
          seen.add(entry.wLower);
          boundaryMatches.push(entry);
          if (boundaryMatches.length >= remaining + maxResults) break;
        }
      }
    }

    if (boundaryMatches.length > 1) {
      boundaryMatches.sort(
        (a, b) => a.w.length - b.w.length || a.w.localeCompare(b.w, 'en', { sensitivity: 'base' })
      );
    }

    return [
      ...exactMatches,
      ...prefixMatches.slice(0, maxResults).map(createGeneralWordEntry),
      ...boundaryMatches.slice(0, maxResults).map(createGeneralWordEntry),
    ].slice(0, maxResults);
  }

  /**
   * Dedicated TR->EN sense-split search using strict .toLocaleLowerCase('tr-TR'):
   *  - Group 1: Exact Turkish sense match
   *  - Group 2: Sense starts with query (exact first word first, then shortest to longest)
   *  - Group 3: Secondary word in sense starts with query (ONLY when Group 1 + Group 2 < 5)
   */
  public searchTurkishToEnglish(
    query: string,
    maxResults = 250,
    excludeWordsSet?: Set<string>,
    existingPrimaryCount = 0
  ): TrToEnMatch[] {
    const trimmed = (query || '').trim();
    if (!trimmed) return [];

    if (!this.map) {
      this.load();
      return [];
    }

    const trQueryLower = toTurkishLower(trimmed);
    const firstChar = trQueryLower.charAt(0);
    if (!firstChar) return [];

    const primaryMatches: TrToEnMatch[] = [];
    const seenPairs = new Set<string>();

    // Tier 1 (exact) & Tier 2 (startsWith) via exact Turkish-lowercase sense first-character bucket (<2ms)
    const senseBucket = this.byTrSenseFirstChar.get(firstChar) || [];
    for (let i = 0; i < senseBucket.length; i++) {
      const indexed = senseBucket[i];
      if (PREP_WORDS_LOWER_SET.has(indexed.wLower)) continue;
      if (excludeWordsSet && excludeWordsSet.has(indexed.wLower)) continue;

      let wordEntry: WordEntry | null = null;
      const totalSenses = indexed.trSenses.length;
      for (let s = 0; s < totalSenses; s++) {
        const sense = indexed.trSenses[s];
        if (!sense.lower.startsWith(trQueryLower)) continue;

        const pairKey = `${sense.lower}::${indexed.wLower}`;
        if (seenPairs.has(pairKey)) continue;

        const matchEval = evaluateTurkishSenseMatch(sense, trQueryLower);
        if (!matchEval || matchEval.tier > 2) continue;

        seenPairs.add(pairKey);
        if (!wordEntry) wordEntry = createGeneralWordEntry(indexed);
        primaryMatches.push({
          rowKey: `tr_${indexed.wLower}_${s}`,
          entry: wordEntry,
          matchedSense: sense.raw,
          matchedSenseLower: sense.lower,
          tier: matchEval.tier,
          isExactFirstWord: matchEval.isExactFirstWord,
          isPatched: Boolean(indexed.isPatched),
          senseIndex: s,
          totalSenses,
        });
      }
    }

    // Tier 3 (tokenStart): ALWAYS collect even when direct (exact/startsWith) rows are filled,
    // so multi-word senses (e.g. "not defteri" for "defter", "-e özgü" for "özgü") are never dropped.
    const tokenStartMatches: TrToEnMatch[] = [];
    const tokenStartCap = Math.min(maxResults, 120);
    for (let i = 0; i < this.entries.length; i++) {
      const indexed = this.entries[i];
      if (PREP_WORDS_LOWER_SET.has(indexed.wLower)) continue;
      if (excludeWordsSet && excludeWordsSet.has(indexed.wLower)) continue;
      if (!indexed.tLower.includes(trQueryLower)) continue;

      let wordEntry: WordEntry | null = null;
      const totalSenses = indexed.trSenses.length;
      for (let s = 0; s < totalSenses; s++) {
        const sense = indexed.trSenses[s];
        const pairKey = `${sense.lower}::${indexed.wLower}`;
        if (seenPairs.has(pairKey)) continue;

        const matchEval = evaluateTurkishSenseMatch(sense, trQueryLower);
        if (!matchEval || matchEval.tier !== 3) continue;

        seenPairs.add(pairKey);
        if (!wordEntry) wordEntry = createGeneralWordEntry(indexed);
        tokenStartMatches.push({
          rowKey: `tr_${indexed.wLower}_${s}`,
          entry: wordEntry,
          matchedSense: sense.raw,
          matchedSenseLower: sense.lower,
          tier: 3,
          isExactFirstWord: false,
          isPatched: Boolean(indexed.isPatched),
          senseIndex: s,
          totalSenses,
        });
        if (tokenStartMatches.length >= tokenStartCap) break;
      }
      if (tokenStartMatches.length >= tokenStartCap) break;
    }

    // Tier 4 (substring): STRICT fallback only when direct + tokenStart produced zero matches (length >= 3)
    const substringMatches: TrToEnMatch[] = [];
    if (
      existingPrimaryCount + primaryMatches.length + tokenStartMatches.length === 0 &&
      trQueryLower.length >= 3
    ) {
      const substringCap = Math.min(maxResults, 60);
      for (let i = 0; i < this.entries.length; i++) {
        const indexed = this.entries[i];
        if (PREP_WORDS_LOWER_SET.has(indexed.wLower)) continue;
        if (excludeWordsSet && excludeWordsSet.has(indexed.wLower)) continue;
        if (!indexed.tLower.includes(trQueryLower)) continue;

        let wordEntry: WordEntry | null = null;
        const totalSenses = indexed.trSenses.length;
        for (let s = 0; s < totalSenses; s++) {
          const sense = indexed.trSenses[s];
          const pairKey = `${sense.lower}::${indexed.wLower}`;
          if (seenPairs.has(pairKey)) continue;

          const matchEval = evaluateTurkishSenseMatch(sense, trQueryLower);
          if (!matchEval || matchEval.tier !== 4) continue;

          seenPairs.add(pairKey);
          if (!wordEntry) wordEntry = createGeneralWordEntry(indexed);
          substringMatches.push({
            rowKey: `tr_${indexed.wLower}_${s}`,
            entry: wordEntry,
            matchedSense: sense.raw,
            matchedSenseLower: sense.lower,
            tier: 4,
            isExactFirstWord: false,
            isPatched: Boolean(indexed.isPatched),
            senseIndex: s,
            totalSenses,
          });
          if (substringMatches.length >= substringCap) break;
        }
        if (substringMatches.length >= substringCap) break;
      }
    }

    const sortedPrimary = sortTrToEnMatches(primaryMatches);
    const sortedTokenStart = sortTrToEnMatches(tokenStartMatches);
    const sortedFallback = sortTrToEnMatches(substringMatches);

    if (sortedPrimary.length + sortedTokenStart.length === 0) {
      return sortedFallback.slice(0, maxResults);
    }

    // Reserve headroom for tokenStart matches even when direct startsWith rows are numerous
    const tokenStartBudget = Math.min(sortedTokenStart.length, Math.min(80, Math.floor(maxResults / 3)));
    const primaryBudget = Math.max(0, maxResults - tokenStartBudget);

    const limited: TrToEnMatch[] = [];
    const perSenseCount = new Map<string, number>();

    const appendWithPerSenseCap = (list: TrToEnMatch[], targetLimit: number) => {
      for (let i = 0; i < list.length; i++) {
        const m = list[i];
        const isPatched = Boolean(m.isPatched);
        if (!isPatched && limited.length >= targetLimit) continue;
        const current = perSenseCount.get(m.matchedSenseLower) || 0;
        if (!isPatched && current >= 16) continue;
        perSenseCount.set(m.matchedSenseLower, current + 1);
        limited.push(m);
      }
    };

    appendWithPerSenseCap(sortedPrimary, primaryBudget);
    appendWithPerSenseCap(sortedTokenStart, maxResults);
    if (limited.length < maxResults && sortedPrimary.length > primaryBudget) {
      appendWithPerSenseCap(sortedPrimary.slice(primaryBudget), maxResults);
    }
    return limited;
  }
}

// Global singleton instance
export const generalDictionary = new ExternalOfflineDictionary();

export function searchGeneralDictionary(
  query: string,
  maxResults = 30,
  excludeWordsSet?: Set<string>
): WordEntry[] {
  return generalDictionary.search(query, maxResults, excludeWordsSet);
}

export function searchGeneralDictionaryEnToTr(
  query: string,
  maxResults = 40,
  excludeWordsSet?: Set<string>
): WordEntry[] {
  return generalDictionary.searchEnglishToTurkish(query, maxResults, excludeWordsSet);
}

export function searchGeneralDictionaryTrToEn(
  query: string,
  maxResults = 250,
  excludeWordsSet?: Set<string>,
  existingPrimaryCount = 0
): TrToEnMatch[] {
  return generalDictionary.searchTurkishToEnglish(
    query,
    maxResults,
    excludeWordsSet,
    existingPrimaryCount
  );
}

export function hasGeneralDictEnPrefix(query: string, excludeWordsSet?: Set<string>): boolean {
  return generalDictionary.hasEnPrefixMatch(query, excludeWordsSet);
}

export function hasGeneralDictTrExact(query: string, excludeWordsSet?: Set<string>): boolean {
  return generalDictionary.hasTrSenseExactMatch(query, excludeWordsSet);
}

export function hasGeneralDictTrPrefix(query: string, excludeWordsSet?: Set<string>): boolean {
  return generalDictionary.hasTrSensePrefixMatch(query, excludeWordsSet);
}

export function searchGeneralDictionaryAutocomplete(
  query: string,
  maxResults = 8,
  excludeWordsSet?: Set<string>
): { exact: WordEntry | null; enStarts: WordEntry[]; trStarts: WordEntry[] } {
  return generalDictionary.searchAutocompleteStartsWith(query, maxResults, excludeWordsSet);
}

export function findExactInGeneralDictionary(word: string): WordEntry | null {
  return generalDictionary.findExact(word);
}

export function ensureGeneralDictionaryLoaded(): Promise<IndexedOfflineWord[]> {
  return generalDictionary.load();
}

export function getSecondaryPosMeaningsForPrepWord(
  word: string,
  primaryPos?: PartOfSpeech
): SecondaryPosMeaning[] {
  return generalDictionary.getPrepExtraMeanings(word, primaryPos);
}
