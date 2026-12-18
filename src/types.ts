export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'Genel';

export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'adj'
  | 'adv'
  | 'preposition'
  | 'conjunction';

export type WordStatus = 'ogrenildi' | 'calisiliyor';

/**
 * External offline general dictionary entry schema (public/sozluk.json):
 * [{ "w": "banana", "p": "İsim", "t": "muz" }, ...]
 */
export interface CompactGeneralWord {
  w: string; // English word
  p?: string; // Part of speech label (e.g. 'İsim', 'Fiil', 'Sıfat', 'Zarf')
  t: string; // Short Turkish meaning
}

export interface WordEntry {
  id: string;
  word: string;
  phonetic?: string;
  partOfSpeech: PartOfSpeech;
  posLabel?: string; // Optional raw Turkish POS label from public/sozluk.json
  cefrLevel: CefrLevel;
  trMeaning: string;
  enExample: string;
  trExample: string;
  collocations?: string[];
  academicNote?: string;

  // Schema aliases for direct compatibility
  type?: PartOfSpeech;
  level?: CefrLevel;
  meaning?: string;
  exampleEn?: string;
  exampleTr?: string;
  prepExamTip?: string;

  isCustom?: boolean;
  isFavorite?: boolean;
  addedAt?: number; // Timestamp (Date.now()) when word was added to Defterim
  isGeneralDict?: boolean; // True when retrieved from external offline public/sozluk.json
  isOnlineDict?: boolean; // True when retrieved from Tier 3 Online Dictionary API
  status?: WordStatus; // 'ogrenildi' (Mastered) or 'calisiliyor' (Learning)
}

export type CefrFilter = 'Tümü' | 'A1-A2' | 'B1-B2';
export type PosFilter = 'all' | 'noun' | 'verb' | 'adjective' | 'adverb';
export type ActiveTab = 'dictionary' | 'flashcards' | 'favorites' | 'games' | 'grammar';
export type GameMode = 'speed-match' | 'speaking-check';
