import { WordEntry, PartOfSpeech } from '../types';

export interface OnlineLookupResponse {
  result: WordEntry | null;
  status: 'success' | 'not_found' | 'offline' | 'network_error';
}

const SESSION_CACHE_PREFIX = 'preplingo_online_dict_v3_';
const DICT_CACHE_SCHEMA_KEY = 'preplingo_dict_cache_schema';
const DICT_CACHE_SCHEMA_VERSION = 'v3_sozluk_clean';

// In-memory cache for instant re-lookup during the session
const memoryCache = new Map<string, WordEntry>();

function normalizeOnlineKey(word: string): string {
  return word.toLowerCase().trim();
}

/**
 * Cleans up any legacy/stale online or general dictionary caches from localStorage and sessionStorage
 * so old entries with fake template sentences or English academic definitions are purged automatically.
 */
export function clearStaleDictionaryCaches(): void {
  if (typeof window === 'undefined') return;

  try {
    const stalePrefixes = [
      'preplingo_online_dict_v1_',
      'preplingo_online_dict_v2_',
      'preplingo_general_dict_',
      'preplingo_sozluk_cache_',
    ];

    const purgeStorage = (storage: Storage) => {
      const keysToRemove: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!key) continue;
        if (stalePrefixes.some((prefix) => key.startsWith(prefix))) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        storage.removeItem(key);
      }
    };

    if (window.sessionStorage) purgeStorage(window.sessionStorage);
    if (window.localStorage) {
      const currentSchema = window.localStorage.getItem(DICT_CACHE_SCHEMA_KEY);
      if (currentSchema !== DICT_CACHE_SCHEMA_VERSION) {
        purgeStorage(window.localStorage);
        // Also purge any current-session v3 cache on schema bump to guarantee fresh clean entries
        if (window.sessionStorage) {
          const v3Keys: string[] = [];
          for (let i = 0; i < window.sessionStorage.length; i++) {
            const k = window.sessionStorage.key(i);
            if (k && k.startsWith(SESSION_CACHE_PREFIX)) v3Keys.push(k);
          }
          v3Keys.forEach((k) => window.sessionStorage.removeItem(k));
        }
        window.localStorage.setItem(DICT_CACHE_SCHEMA_KEY, DICT_CACHE_SCHEMA_VERSION);
      }
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts
  }
}

function mapApiPartOfSpeech(rawPos?: string): PartOfSpeech {
  const pos = (rawPos || '').toLowerCase().trim();
  if (pos === 'verb') return 'verb';
  if (pos === 'adjective' || pos === 'adj') return 'adjective';
  if (pos === 'adverb' || pos === 'adv') return 'adverb';
  if (pos === 'preposition') return 'preposition';
  if (pos === 'conjunction') return 'conjunction';
  return 'noun';
}

function cleanTurkishTranslation(rawText: string | undefined, sourceText: string): string {
  if (!rawText) return '';
  const trimmed = rawText.trim();
  if (!trimmed) return '';
  const upper = trimmed.toUpperCase();
  // Filter out MyMemory quota/warning error strings
  if (
    upper.includes('MYMEMORY WARNING') ||
    upper.includes('PLEASE SELECT TWO DISTINCT LANGUAGES') ||
    upper.includes('QUERY LENGTH LIMIT')
  ) {
    return '';
  }
  // If translation just echoed the exact English text with no change, discard
  if (trimmed.toLowerCase() === sourceText.trim().toLowerCase()) {
    return '';
  }
  return trimmed;
}

/**
 * Appends the Turkish infinitive suffix (-mak / -mek) to verb translations
 * using Turkish vowel harmony when not already ending with mak/mek.
 */
function appendTurkishInfinitive(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;

  const backVowels = new Set(['a', 'ı', 'o', 'u', 'â', 'û']);
  const frontVowels = new Set(['e', 'i', 'ö', 'ü', 'î']);

  return trimmed
    .split(/([,;])/)
    .map((part) => {
      if (part === ',' || part === ';') return part;
      const seg = part.trim();
      if (!seg) return part;

      const cleanSeg = seg.replace(/[.!?]+$/, '').trim();
      if (!cleanSeg || cleanSeg.split(/\s+/).length > 4) {
        return seg;
      }

      const cleanLower = cleanSeg.toLocaleLowerCase('tr-TR');
      if (cleanLower.endsWith('mak') || cleanLower.endsWith('mek')) {
        return seg;
      }

      let suffix: 'mak' | 'mek' = 'mek';
      for (let i = cleanLower.length - 1; i >= 0; i--) {
        const ch = cleanLower[i];
        if (backVowels.has(ch)) {
          suffix = 'mak';
          break;
        }
        if (frontVowels.has(ch)) {
          suffix = 'mek';
          break;
        }
      }

      const leadingWs = part.match(/^\s*/)?.[0] || '';
      return `${leadingWs}${cleanSeg}${suffix}`;
    })
    .join('');
}

async function fetchTurkishTranslation(
  sourceText: string,
  signal?: AbortSignal
): Promise<string> {
  const cleanSource = sourceText.trim();
  if (!cleanSource) return '';
  try {
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanSource)}&langpair=en|tr`,
      { signal }
    );
    if (!res.ok) return '';
    const trJson = await res.json();
    let translated = cleanTurkishTranslation(trJson?.responseData?.translatedText, cleanSource);

    if (!translated && Array.isArray(trJson?.matches)) {
      for (const match of trJson.matches) {
        const candidate = cleanTurkishTranslation(match?.translation, cleanSource);
        if (candidate) {
          translated = candidate;
          break;
        }
      }
    }
    return translated;
  } catch {
    return '';
  }
}

/**
 * Retrieve a previously fetched online word synchronously from memory or sessionStorage.
 */
export function getCachedOnlineWord(word: string): WordEntry | null {
  const key = normalizeOnlineKey(word);
  if (!key) return null;

  if (memoryCache.has(key)) {
    return memoryCache.get(key) || null;
  }

  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const raw = window.sessionStorage.getItem(`${SESSION_CACHE_PREFIX}${key}`);
      if (raw) {
        const parsed = JSON.parse(raw) as WordEntry;
        memoryCache.set(key, parsed);
        return parsed;
      }
    } catch {
      // ignore storage parse error
    }
  }

  return null;
}

function cacheOnlineWord(word: string, entry: WordEntry): void {
  const key = normalizeOnlineKey(word);
  if (!key) return;

  memoryCache.set(key, entry);
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(`${SESSION_CACHE_PREFIX}${key}`, JSON.stringify(entry));
    } catch {
      // ignore storage quota errors
    }
  }
}

/**
 * Tier 3 Simplified Online Dictionary Lookup:
 * Returns ONLY:
 *  1. Turkish meaning (`trMeaning`)
 *  2. Real English example sentence (`enExample`), ONLY if provided by the dictionary API (no fake templates)
 *  3. Real Turkish translation of that example sentence (`trExample`), ONLY if a real English example exists
 *
 * Strips all English academic definitions, long Turkish descriptions, fake templates, and collocations.
 */
export async function lookupOnlineDictionary(
  query: string,
  signal?: AbortSignal
): Promise<OnlineLookupResponse> {
  const cleanWord = query.trim();
  const key = normalizeOnlineKey(cleanWord);
  if (key.length < 2) {
    return { result: null, status: 'not_found' };
  }

  // 1. Check in-memory / session cache first for instant result
  const cached = getCachedOnlineWord(key);
  if (cached) {
    return { result: cached, status: 'success' };
  }

  // 2. Check navigator.onLine status before issuing network requests
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { result: null, status: 'offline' };
  }

  try {
    const encoded = encodeURIComponent(cleanWord);
    const dictPromise = fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encoded}`,
      { signal }
    );
    const trMeaningPromise = fetchTurkishTranslation(cleanWord, signal);

    const [dictRes, rawTrMeaning] = await Promise.all([dictPromise, trMeaningPromise]);

    if (signal?.aborted) {
      return { result: null, status: 'network_error' };
    }

    if (dictRes.status === 404) {
      return { result: null, status: 'not_found' };
    }

    if (!dictRes.ok) {
      return { result: null, status: 'network_error' };
    }

    const dictJson = await dictRes.json();
    if (!Array.isArray(dictJson) || dictJson.length === 0) {
      return { result: null, status: 'not_found' };
    }

    const firstEntry = dictJson[0];
    const meanings = Array.isArray(firstEntry.meanings) ? firstEntry.meanings : [];
    const firstMeaning = meanings[0];

    // Extract phonetic (subtle header display)
    let phoneticText = '';
    if (typeof firstEntry.phonetic === 'string' && firstEntry.phonetic.trim()) {
      phoneticText = firstEntry.phonetic.trim();
    } else if (Array.isArray(firstEntry.phonetics)) {
      const foundPhonetic = firstEntry.phonetics.find(
        (p: { text?: string }) => typeof p?.text === 'string' && p.text.trim().length > 0
      );
      if (foundPhonetic?.text) phoneticText = foundPhonetic.text.trim();
    }

    // Extract Part of Speech
    const partOfSpeech = mapApiPartOfSpeech(firstMeaning?.partOfSpeech);

    // Extract ONLY a real English example sentence (never fall back to fake templates or English definitions)
    let realEnExample = '';
    for (const m of meanings) {
      const defs = Array.isArray(m.definitions) ? m.definitions : [];
      for (const d of defs) {
        if (typeof d?.example === 'string' && d.example.trim().length > 0) {
          realEnExample = d.example.trim();
          break;
        }
      }
      if (realEnExample) break;
    }

    // Format Turkish meaning
    let trMeaning = rawTrMeaning;
    if (partOfSpeech === 'verb' && trMeaning) {
      trMeaning = appendTurkishInfinitive(trMeaning);
    }

    // If a real English example exists, translate THAT exact sentence into Turkish
    let realTrExample = '';
    if (realEnExample && !signal?.aborted) {
      realTrExample = await fetchTurkishTranslation(realEnExample, signal);
    }

    if (signal?.aborted) {
      return { result: null, status: 'network_error' };
    }

    const displayWord = (firstEntry.word || cleanWord).trim();
    if (!trMeaning && !realEnExample) {
      return { result: null, status: 'not_found' };
    }

    const finalMeaning = trMeaning || 'Türkçe karşılık bulunamadı';

    const wordEntry: WordEntry = {
      id: `online_${key.replace(/[^a-z0-9]/g, '_')}`,
      word: displayWord,
      phonetic: phoneticText || undefined,
      partOfSpeech,
      type: partOfSpeech === 'adjective' ? 'adj' : partOfSpeech === 'adverb' ? 'adv' : partOfSpeech,
      cefrLevel: 'Genel',
      level: 'Genel',
      trMeaning: finalMeaning,
      meaning: finalMeaning,
      enExample: realEnExample,
      exampleEn: realEnExample,
      trExample: realEnExample ? realTrExample : '',
      exampleTr: realEnExample ? realTrExample : '',
      academicNote: '',
      prepExamTip: '',
      collocations: undefined,
      isCustom: false,
      isFavorite: false,
      isGeneralDict: false,
      isOnlineDict: true,
      status: 'calisiliyor',
    };

    cacheOnlineWord(key, wordEntry);
    return { result: wordEntry, status: 'success' };
  } catch (err: unknown) {
    const errorObj = err as { name?: string };
    if (errorObj?.name === 'AbortError' || signal?.aborted) {
      return { result: null, status: 'network_error' };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { result: null, status: 'offline' };
    }
    return { result: null, status: 'network_error' };
  }
}
