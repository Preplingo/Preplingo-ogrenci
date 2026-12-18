import React, { useState, useEffect, useMemo, useRef } from 'react';
import { WordEntry, ActiveTab, WordStatus } from './types';
import { INITIAL_WORDS, deduplicateWordEntries } from './data/initialWords';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { DictionaryView } from './components/DictionaryView';
import { FlashcardsView } from './components/FlashcardsView';
import { FavoritesView } from './components/FavoritesView';
import { GamesView } from './components/GamesView';
import { GrammarView } from './components/GrammarView';
import { AddWordModal } from './components/AddWordModal';
import { AboutModal } from './components/AboutModal';
import { WordOfTheDayModal } from './components/WordOfTheDayModal';
import { SplashScreen } from './components/SplashScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { IOSInstallPromptSheet } from './components/IOSInstallPromptSheet';
import { AnnouncementModal } from './components/AnnouncementModal';
import { Heart, CheckCircle2 } from 'lucide-react';

import {
  generalDictionary,
  findExactInGeneralDictionary,
  ensureGeneralDictionaryLoaded,
} from './data/generalDictionaryLoader';
import { findInEssentialFallback } from './data/essentialFallback';
import { getCachedOnlineWord, clearStaleDictionaryCaches } from './utils/onlineDictionary';
import { closeTopOverlay, subscribeOverlayOpened } from './utils/backButtonGuard';

interface CapacitorBackListenerHandle {
  remove: () => Promise<void> | void;
}

interface CapacitorAppPlugin {
  addListener?: (
    eventName: 'backButton',
    listenerFunc: (event?: { canGoBack?: boolean }) => void
  ) => Promise<CapacitorBackListenerHandle> | CapacitorBackListenerHandle;
  exitApp?: () => Promise<void> | void;
}

interface WindowWithCapacitor extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      App?: CapacitorAppPlugin;
    };
  };
}

const STORAGE_KEY_CUSTOM_WORDS = 'preplingo_custom_words_v1';
const STORAGE_KEY_FAVS = 'preplingo_favs_v2';
const STORAGE_KEY_FAV_ADDED_AT = 'preplingo_fav_added_at_v1';
const STORAGE_KEY_SAVED_DICT_FAVS = 'preplingo_saved_dict_favs_v1';
const STORAGE_KEY_STATUS = 'preplingo_status_v2';
const STORAGE_KEY_THEME = 'preplingo_theme_v2';
const STORAGE_KEY_HIGHSCORE = 'preplingo_highscore_v2';
const STORAGE_KEY_TIME_ATTACK_BEST = 'preplingo_match_time_attack_best';
const STORAGE_KEY_TIME_ATTACK_BEST_ALT = 'bestTimeAttackScore';
const STORAGE_KEY_CLASSIC_BEST_TIME = 'preplingo_match_classic_best_time';
const STORAGE_KEY_NEW_RECORDS = 'preplingo_new_record_flags_v1';
const SESSION_KEY_DISCOVERY_WORD_SHOWN = 'preplingo_discovery_word_shown_v1';
const SWIPE_TAB_ORDER: ActiveTab[] = ['dictionary', 'flashcards', 'favorites', 'games', 'grammar'];

function getCanonicalFavoriteId(entry: Pick<WordEntry, 'id' | 'word' | 'isGeneralDict' | 'isOnlineDict'>): string {
  const wordLower = (entry.word || '').trim().toLowerCase();
  if (entry.isGeneralDict && wordLower) {
    return `offline_${wordLower}`;
  }
  if (entry.isOnlineDict && wordLower) {
    return `online_${wordLower}`;
  }
  return entry.id;
}

export interface NewRecordFlags {
  classic: boolean;
  timeAttack: boolean;
}

export default function App() {
  // Animated Splash Screen state - displays for 2s on first load per session
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const splashShown = sessionStorage.getItem('preplingo_splash_shown');
      return splashShown !== 'true';
    }
    return false;
  });

  const handleSplashComplete = () => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('preplingo_splash_shown', 'true');
    }
    setShowSplash(false);
  };

  // Theme state (Light Mode Soft Mint #ECFDF5 by default, persisted in localStorage)
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem(STORAGE_KEY_THEME);
      if (savedTheme === 'dark') return true;
      if (savedTheme === 'light') return false;
    }
    return false;
  });

  // Apply dark mode class to html root
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem(STORAGE_KEY_THEME, 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem(STORAGE_KEY_THEME, 'light');
    }
  }, [darkMode]);

  const toggleDarkMode = () => {
    setDarkMode((prev) => !prev);
  };

  // High score state for 60s Time Attack match game (synced across legacy & current keys)
  const [highScore, setHighScore] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      try {
        const candidates = [
          localStorage.getItem(STORAGE_KEY_TIME_ATTACK_BEST),
          localStorage.getItem(STORAGE_KEY_TIME_ATTACK_BEST_ALT),
          localStorage.getItem(STORAGE_KEY_HIGHSCORE),
        ]
          .map((v) => (v ? parseInt(v, 10) : 0))
          .filter((n) => Number.isFinite(n) && n > 0);
        return candidates.length > 0 ? Math.max(...candidates) : 0;
      } catch {
        return 0;
      }
    }
    return 0;
  });

  // Best completion time (in seconds) for Classic 6-word match game
  const [classicBestTime, setClassicBestTime] = useState<number | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_CLASSIC_BEST_TIME);
        if (!saved) return null;
        const parsed = parseInt(saved, 10);
        return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
      } catch {
        return null;
      }
    }
    return null;
  });

  // Track newly broken records so Gelişim tab & game screen can celebrate them
  const [newRecordFlags, setNewRecordFlags] = useState<NewRecordFlags>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_NEW_RECORDS);
        if (saved) {
          const parsed = JSON.parse(saved);
          return {
            classic: Boolean(parsed?.classic),
            timeAttack: Boolean(parsed?.timeAttack),
          };
        }
      } catch {
        // ignore
      }
    }
    return { classic: false, timeAttack: false };
  });

  // Track offline dictionary startup readiness (with a safe fallback ceiling so stalled networks never trap Splash)
  const [isGeneralDictReady, setIsGeneralDictReady] = useState<boolean>(() =>
    generalDictionary.getIsLoaded()
  );

  // Clean stale dictionary caches and asynchronously load external public/sozluk.json on app startup
  useEffect(() => {
    let cancelled = false;
    clearStaleDictionaryCaches();

    const safetyTimer = setTimeout(() => {
      if (!cancelled) {
        setIsGeneralDictReady(true);
      }
    }, 2500);

    ensureGeneralDictionaryLoaded()
      .catch(() => {})
      .finally(() => {
        clearTimeout(safetyTimer);
        if (!cancelled) {
          setIsGeneralDictReady(true);
        }
      });

    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
    };
  }, []);

  // Preserve insertion order of Defterim IDs for legacy records without addedAt
  const [favoriteOrderIds, setFavoriteOrderIds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const savedFavs = localStorage.getItem(STORAGE_KEY_FAVS);
        const parsed = savedFavs ? JSON.parse(savedFavs) : [];
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string');
        }
      } catch {
        // ignore
      }
    }
    return [];
  });

  // Ultra-fast word state management: merges static JSON with custom words and localized progress
  const [words, setWords] = useState<WordEntry[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        clearStaleDictionaryCaches();
        const savedCustom = localStorage.getItem(STORAGE_KEY_CUSTOM_WORDS);
        const savedFavs = localStorage.getItem(STORAGE_KEY_FAVS);
        const savedFavAddedAtRaw = localStorage.getItem(STORAGE_KEY_FAV_ADDED_AT);
        const savedDictFavsRaw = localStorage.getItem(STORAGE_KEY_SAVED_DICT_FAVS);
        const savedStatus = localStorage.getItem(STORAGE_KEY_STATUS);

        const rawCustomWords: WordEntry[] = savedCustom ? JSON.parse(savedCustom) : [];
        // Sanitize any legacy cached online/general entries with stale template sentences
        const customWords = rawCustomWords.filter(
          (w) =>
            w &&
            !w.isGeneralDict &&
            !w.isOnlineDict &&
            !(
              typeof w.enExample === 'string' &&
              w.enExample.includes('is used in English academic and general contexts')
            )
        );

        const rawSavedDictFavs: WordEntry[] = savedDictFavsRaw ? JSON.parse(savedDictFavsRaw) : [];
        const savedDictFavs: WordEntry[] = rawSavedDictFavs
          .filter((w) => w && typeof w.word === 'string' && w.word.trim().length > 0)
          .map((w) => {
            const hasFakeTemplate =
              typeof w.enExample === 'string' &&
              w.enExample.includes('is used in English academic and general contexts');
            const cleanEnEx = hasFakeTemplate ? '' : (w.enExample || w.exampleEn || '');
            const cleanTrEx = hasFakeTemplate ? '' : (w.trExample || w.exampleTr || '');
            const canonicalId = getCanonicalFavoriteId(w);
            return {
              ...w,
              id: canonicalId,
              enExample: cleanEnEx,
              exampleEn: cleanEnEx,
              trExample: cleanTrEx,
              exampleTr: cleanTrEx,
              isFavorite: true,
              addedAt: typeof w.addedAt === 'number' && Number.isFinite(w.addedAt) ? w.addedAt : undefined,
            };
          });

        const favSet = new Set<string>(savedFavs ? JSON.parse(savedFavs) : []);
        const addedAtMap: Record<string, number> = savedFavAddedAtRaw
          ? JSON.parse(savedFavAddedAtRaw)
          : {};
        const statusMap: Record<string, WordStatus> = savedStatus ? JSON.parse(savedStatus) : {};

        // App-Level Shield: filter duplicates and keep the richest entry
        const mergedWords = deduplicateWordEntries([...customWords, ...savedDictFavs, ...INITIAL_WORDS]);

        return mergedWords.map((w: WordEntry) => {
          const isFav = favSet.has(w.id) || Boolean(w.isFavorite);
          const storedTs = addedAtMap[w.id];
          const resolvedAddedAt =
            typeof storedTs === 'number' && Number.isFinite(storedTs)
              ? storedTs
              : typeof w.addedAt === 'number' && Number.isFinite(w.addedAt)
              ? w.addedAt
              : undefined;

          return {
            ...w,
            isFavorite: isFav,
            addedAt: isFav ? resolvedAddedAt : undefined,
            status: statusMap[w.id] || w.status || 'calisiliyor',
          };
        });
      } catch (e) {
        console.error('Error loading initial words:', e);
      }
    }
    return deduplicateWordEntries(INITIAL_WORDS).map((w) => ({
      ...w,
      status: 'calisiliyor' as WordStatus,
    }));
  });

  // Active Bottom Nav Tab: 'dictionary' | 'flashcards' | 'favorites' | 'games' | 'grammar'
  const [activeTab, setActiveTab] = useState<ActiveTab>('dictionary');
  const [showOnlyFavorites, setShowOnlyFavorites] = useState(false);
  const [isAddWordOpen, setIsAddWordOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [wordOfTheDay, setWordOfTheDay] = useState<WordEntry | null>(null);
  const [isWotdOpen, setIsWotdOpen] = useState(false);
  const [wotdToast, setWotdToast] = useState<string | null>(null);
  const hasCheckedWotdRef = useRef(false);
  const wotdToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [practiceWordId, setPracticeWordId] = useState<string | undefined>(undefined);

  // Centralized Mobile Back Button Protection (single popstate listener)
  const [showExitToast, setShowExitToast] = useState(false);
  const isGuardArmedRef = useRef(false);
  const canExitRef = useRef(false);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const navStateRef = useRef({
    activeTab,
    isAboutOpen,
    isAddWordOpen,
    isWotdOpen,
    showSplash,
  });
  navStateRef.current = {
    activeTab,
    isAboutOpen,
    isAddWordOpen,
    isWotdOpen,
    showSplash,
  };

  // Horizontal touch tab-swipe + rubber-band boundary resistance (Header & BottomNav remain fixed)
  const swipeContainerRef = useRef<HTMLElement | null>(null);
  const swipeContentRef = useRef<HTMLDivElement | null>(null);
  const swipeSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const container = swipeContainerRef.current;
    if (!container) return;

    const gesture = {
      active: false,
      startX: 0,
      startY: 0,
      lastDeltaX: 0,
      direction: 'undecided' as 'undecided' | 'horizontal' | 'vertical',
    };

    const isSwipeDisabled = (target: EventTarget | null): boolean => {
      const { showSplash: splashOpen, isAboutOpen: aboutOpen, isAddWordOpen: addOpen, isWotdOpen: wotdOpen } =
        navStateRef.current;
      if (splashOpen || aboutOpen || addOpen || wotdOpen) return true;

      // Disable when touch starts inside an input/textarea/editable control
      if (target instanceof Element) {
        if (target.closest('input, textarea, select, [contenteditable="true"]')) {
          return true;
        }
      }

      // Disable when active game matching board, word detail drawer, or any modal/dialog is open
      if (
        typeof document !== 'undefined' &&
        document.querySelector('[role="dialog"], [aria-modal="true"], [data-swipe-lock="true"]')
      ) {
        return true;
      }

      return false;
    };

    const clearSettleTimer = () => {
      if (swipeSettleTimerRef.current) {
        clearTimeout(swipeSettleTimerRef.current);
        swipeSettleTimerRef.current = null;
      }
    };

    const scheduleStyleCleanup = () => {
      clearSettleTimer();
      swipeSettleTimerRef.current = setTimeout(() => {
        const contentEl = swipeContentRef.current;
        if (contentEl) {
          contentEl.style.transition = '';
          contentEl.style.transform = '';
          contentEl.style.willChange = '';
        }
        swipeSettleTimerRef.current = null;
      }, 300);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || isSwipeDisabled(e.target)) {
        gesture.active = false;
        gesture.direction = 'undecided';
        return;
      }

      clearSettleTimer();
      gesture.active = true;
      gesture.startX = e.touches[0].clientX;
      gesture.startY = e.touches[0].clientY;
      gesture.lastDeltaX = 0;
      gesture.direction = 'undecided';
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!gesture.active || e.touches.length !== 1) return;

      const deltaX = e.touches[0].clientX - gesture.startX;
      const deltaY = e.touches[0].clientY - gesture.startY;

      if (gesture.direction === 'undecided') {
        if (Math.abs(deltaX) > Math.abs(deltaY) * 1.3 && Math.abs(deltaX) > 12) {
          gesture.direction = 'horizontal';
        } else if (Math.abs(deltaY) > Math.abs(deltaX) * 1.2 && Math.abs(deltaY) > 12) {
          gesture.direction = 'vertical';
          gesture.active = false;
          return;
        } else {
          return;
        }
      }

      if (gesture.direction !== 'horizontal') return;

      // Prevent browser horizontal navigation / back-swipe gesture
      if (e.cancelable) {
        e.preventDefault();
      }

      gesture.lastDeltaX = deltaX;
      const contentEl = swipeContentRef.current;
      if (!contentEl) return;

      const currentIdx = SWIPE_TAB_ORDER.indexOf(navStateRef.current.activeTab);
      const wantsNext = deltaX < 0;
      const hasAdjacentTab = wantsNext
        ? currentIdx < SWIPE_TAB_ORDER.length - 1
        : currentIdx > 0;

      // Smooth drag follow for adjacent tab OR rubber-band resistance at first/last tab boundary
      const translateX = hasAdjacentTab
        ? deltaX * 0.35
        : Math.sign(deltaX) * Math.min(36, Math.abs(deltaX) * 0.25);

      contentEl.style.willChange = 'transform';
      contentEl.style.transition = 'none';
      contentEl.style.transform = `translateX(${translateX.toFixed(1)}px)`;
    };

    const finishGesture = () => {
      if (!gesture.active) return;
      const wasHorizontal = gesture.direction === 'horizontal';
      const finalDeltaX = gesture.lastDeltaX;

      gesture.active = false;
      gesture.direction = 'undecided';
      gesture.lastDeltaX = 0;

      if (!wasHorizontal) return;
      const contentEl = swipeContentRef.current;
      if (!contentEl) return;

      const currentIdx = SWIPE_TAB_ORDER.indexOf(navStateRef.current.activeTab);
      const wantsNext = finalDeltaX < 0;
      const hasAdjacentTab = wantsNext
        ? currentIdx < SWIPE_TAB_ORDER.length - 1
        : currentIdx > 0;

      if (hasAdjacentTab && Math.abs(finalDeltaX) >= 55) {
        const nextTab = SWIPE_TAB_ORDER[wantsNext ? currentIdx + 1 : currentIdx - 1];
        setActiveTab(nextTab);

        // Gently enter from the swiped side and settle smoothly to 0px
        contentEl.style.willChange = 'transform';
        contentEl.style.transition = 'none';
        contentEl.style.transform = `translateX(${wantsNext ? 32 : -32}px)`;

        requestAnimationFrame(() => {
          if (!swipeContentRef.current) return;
          void swipeContentRef.current.offsetWidth;
          swipeContentRef.current.style.transition =
            'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
          swipeContentRef.current.style.transform = 'translateX(0px)';
          scheduleStyleCleanup();
        });
      } else {
        // Snap / spring back to 0px (both boundary rubber-band and below-threshold drag)
        contentEl.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
        contentEl.style.transform = 'translateX(0px)';
        scheduleStyleCleanup();
      }
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', finishGesture, { passive: true });
    container.addEventListener('touchcancel', finishGesture, { passive: true });

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', finishGesture);
      container.removeEventListener('touchcancel', finishGesture);
      clearSettleTimer();
    };
  }, []);

  const pushSafeHistoryGuard = () => {
    if (typeof window === 'undefined') return;
    if (isGuardArmedRef.current) return;
    try {
      window.history.pushState({ preplingoGuard: true }, '', window.location.href);
      isGuardArmedRef.current = true;
    } catch {
      // Ignore restricted history environments
    }
  };

  const resetExitConfirmation = () => {
    if (exitTimerRef.current) {
      clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (canExitRef.current) {
      canExitRef.current = false;
      setShowExitToast(false);
    }
  };

  // Cancel any active 2s exit prompt and keep guard armed when switching tabs or opening modals
  useEffect(() => {
    if (activeTab !== 'dictionary' || isAboutOpen || isAddWordOpen || isWotdOpen) {
      resetExitConfirmation();
      pushSafeHistoryGuard();
    }
  }, [activeTab, isAboutOpen, isAddWordOpen, isWotdOpen]);

  // Single centralized Android Capacitor + Browser Back Button Safety Valve
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Push a single safe guard state on startup
    pushSafeHistoryGuard();

    let lastHandledAt = 0;

    const handleUnifiedBack = (source: 'popstate' | 'capacitor') => {
      const now = Date.now();
      // Guard against duplicate simultaneous firing if an environment dispatches both events
      if (now - lastHandledAt < 80) return;
      lastHandledAt = now;

      if (source === 'popstate') {
        isGuardArmedRef.current = false;
      }

      const {
        activeTab: currentTab,
        isAboutOpen: aboutOpen,
        isAddWordOpen: addOpen,
      } = navStateRef.current;

      // (a) Close only the topmost open modal/dialog/word detail panel
      if (aboutOpen) {
        setIsAboutOpen(false);
        resetExitConfirmation();
        if (source === 'popstate') pushSafeHistoryGuard();
        return;
      }
      if (addOpen) {
        setIsAddWordOpen(false);
        resetExitConfirmation();
        if (source === 'popstate') pushSafeHistoryGuard();
        return;
      }

      // Checks prioritized overlays in order:
      // iOS guide modal (90) -> WordOfTheDayModal (60) -> SpeedMatch round modal (40)
      // -> Word detail drawer (30) -> Favorites/Grammar card (20) -> (b) Search floating list (10)
      if (closeTopOverlay()) {
        resetExitConfirmation();
        if (source === 'popstate') pushSafeHistoryGuard();
        return;
      }

      // (c) If not on the first "Sözlük" tab, navigate straight back to "Sözlük" without exiting
      if (currentTab !== 'dictionary') {
        setActiveTab('dictionary');
        resetExitConfirmation();
        if (source === 'popstate') pushSafeHistoryGuard();
        return;
      }

      // (d) Already on "Sözlük" with no open modal/dropdown: require 2nd press within 2 seconds
      if (!canExitRef.current) {
        canExitRef.current = true;
        setShowExitToast(true);
        if (exitTimerRef.current) {
          clearTimeout(exitTimerRef.current);
        }
        exitTimerRef.current = setTimeout(() => {
          exitTimerRef.current = null;
          canExitRef.current = false;
          setShowExitToast(false);
          // Re-arm browser guard after the 2-second exit window expires safely
          pushSafeHistoryGuard();
        }, 2000);
        return;
      }

      // Second Back press within 2 seconds: allow exit
      resetExitConfirmation();
      if (source === 'capacitor') {
        const capApp = (window as WindowWithCapacitor).Capacitor?.Plugins?.App;
        capApp?.exitApp?.();
      }
    };

    const handlePopState = () => {
      handleUnifiedBack('popstate');
    };

    const unsubscribeOverlayOpened = subscribeOverlayOpened(() => {
      resetExitConfirmation();
      pushSafeHistoryGuard();
    });

    window.addEventListener('popstate', handlePopState);

    // Safely attach Capacitor Android hardware backButton listener without top-level imports
    let isDisposed = false;
    let capacitorHandle: CapacitorBackListenerHandle | null = null;
    const capApp = (window as WindowWithCapacitor).Capacitor?.Plugins?.App;

    if (typeof capApp?.addListener === 'function') {
      try {
        const maybePromise = capApp.addListener('backButton', () => {
          handleUnifiedBack('capacitor');
        });
        if (maybePromise && typeof (maybePromise as Promise<CapacitorBackListenerHandle>).then === 'function') {
          (maybePromise as Promise<CapacitorBackListenerHandle>)
            .then((handle) => {
              if (isDisposed) {
                handle?.remove?.();
              } else {
                capacitorHandle = handle;
              }
            })
            .catch(() => {});
        } else if (maybePromise) {
          capacitorHandle = maybePromise as CapacitorBackListenerHandle;
        }
      } catch {
        // Ignore if Capacitor App plugin is unavailable
      }
    }

    return () => {
      isDisposed = true;
      window.removeEventListener('popstate', handlePopState);
      unsubscribeOverlayOpened();
      try {
        capacitorHandle?.remove?.();
      } catch {
        // ignore
      }
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, []);

  // Helper to persist Defterim IDs (preserving insertion order), addedAt timestamps, and external entries
  const persistFavoritesStorage = (
    updatedWords: WordEntry[],
    newlyAddedIds: string[] = [],
    removedIds: string[] = []
  ) => {
    const activeFavSet = new Set(updatedWords.filter((w) => w.isFavorite).map((w) => w.id));
    const removedSet = new Set(removedIds);

    let existingOrder: string[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY_FAVS);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        existingOrder = parsed.filter((id): id is string => typeof id === 'string');
      }
    } catch {
      existingOrder = [];
    }

    const orderedFavIds: string[] = [];
    const seen = new Set<string>();
    for (const fid of existingOrder) {
      if (activeFavSet.has(fid) && !removedSet.has(fid) && !seen.has(fid)) {
        seen.add(fid);
        orderedFavIds.push(fid);
      }
    }
    for (const fid of newlyAddedIds) {
      if (activeFavSet.has(fid) && !seen.has(fid)) {
        seen.add(fid);
        orderedFavIds.push(fid);
      }
    }
    for (const fid of activeFavSet) {
      if (!seen.has(fid)) {
        seen.add(fid);
        orderedFavIds.push(fid);
      }
    }

    const addedAtMap: Record<string, number> = {};
    updatedWords.forEach((w) => {
      if (w.isFavorite && typeof w.addedAt === 'number' && Number.isFinite(w.addedAt)) {
        addedAtMap[w.id] = w.addedAt;
      }
    });

    const savedExternalFavs = updatedWords.filter(
      (w) => w.isFavorite && (w.isGeneralDict || w.isOnlineDict)
    );

    setFavoriteOrderIds(orderedFavIds);
    try {
      localStorage.setItem(STORAGE_KEY_FAVS, JSON.stringify(orderedFavIds));
      localStorage.setItem(STORAGE_KEY_FAV_ADDED_AT, JSON.stringify(addedAtMap));
      localStorage.setItem(STORAGE_KEY_SAVED_DICT_FAVS, JSON.stringify(savedExternalFavs));
    } catch {
      // ignore storage quota errors
    }
  };

  const showFavoriteToast = (message: string) => {
    if (wotdToastTimerRef.current) {
      clearTimeout(wotdToastTimerRef.current);
    }
    setWotdToast(message);
    wotdToastTimerRef.current = setTimeout(() => {
      setWotdToast(null);
      wotdToastTimerRef.current = null;
    }, 1000);
  };

  // Sync favorites (Prep Cards + Offline Dictionary + Online Dictionary) to localStorage with addedAt
  const handleToggleFavorite = (id: string, wordEntry?: WordEntry) => {
    const addedTimestamp = Date.now();
    const canonicalForToast = wordEntry ? getCanonicalFavoriteId(wordEntry) : id;
    const targetLowerForToast = wordEntry ? wordEntry.word.trim().toLowerCase() : '';
    const existingForToast = words.find(
      (w) =>
        w.id === canonicalForToast ||
        w.id === id ||
        (targetLowerForToast.length > 0 && w.word.trim().toLowerCase() === targetLowerForToast)
    );
    if (existingForToast) {
      showFavoriteToast(
        existingForToast.isFavorite ? 'Kelime defterimden çıkarıldı' : 'Defterime eklendi'
      );
    } else if (wordEntry) {
      showFavoriteToast('Defterime eklendi');
    } else {
      const cleanWord = id.replace(/^(ess|gen|off|offline|online)_/, '').replace(/_/g, ' ');
      const rawKey = id.replace(/^(ess|gen|off|offline|online)_/, '');
      const hasFallback = Boolean(
        findInEssentialFallback(cleanWord) ||
          findInEssentialFallback(rawKey) ||
          getCachedOnlineWord(cleanWord) ||
          getCachedOnlineWord(rawKey) ||
          findExactInGeneralDictionary(cleanWord) ||
          findExactInGeneralDictionary(rawKey)
      );
      if (hasFallback) {
        showFavoriteToast('Defterime eklendi');
      }
    }

    setWords((prev) => {
      const canonicalId = wordEntry ? getCanonicalFavoriteId(wordEntry) : id;
      const targetWordLower = wordEntry ? wordEntry.word.trim().toLowerCase() : '';

      const existingMatch = prev.find(
        (w) =>
          w.id === canonicalId ||
          w.id === id ||
          (targetWordLower.length > 0 && w.word.trim().toLowerCase() === targetWordLower)
      );

      let updated: WordEntry[];
      const newlyAddedIds: string[] = [];
      const removedIds: string[] = [];

      if (existingMatch) {
        const nextFav = !existingMatch.isFavorite;
        if (nextFav) {
          newlyAddedIds.push(existingMatch.id);
        } else {
          removedIds.push(existingMatch.id);
        }
        // If an external offline/online dictionary word is unfavorited, remove it from state cleanly
        if (!nextFav && (existingMatch.isGeneralDict || existingMatch.isOnlineDict)) {
          updated = prev.filter((w) => w.id !== existingMatch.id);
        } else {
          updated = prev.map((w) =>
            w.id === existingMatch.id
              ? { ...w, isFavorite: nextFav, addedAt: nextFav ? addedTimestamp : undefined }
              : w
          );
        }
      } else if (wordEntry) {
        const cleanEnEx = (wordEntry.enExample || wordEntry.exampleEn || '').trim();
        const cleanTrEx = (wordEntry.trExample || wordEntry.exampleTr || '').trim();
        const cleanMeaning = (wordEntry.trMeaning || wordEntry.meaning || '').trim();
        const normalizedExternal: WordEntry = {
          ...wordEntry,
          id: canonicalId,
          word: wordEntry.word.trim(),
          trMeaning: cleanMeaning,
          meaning: cleanMeaning,
          partOfSpeech: wordEntry.partOfSpeech || 'noun',
          type: wordEntry.type || wordEntry.partOfSpeech || 'noun',
          posLabel: wordEntry.posLabel,
          cefrLevel: wordEntry.cefrLevel || 'Genel',
          level: wordEntry.level || 'Genel',
          enExample: cleanEnEx,
          exampleEn: cleanEnEx,
          trExample: cleanTrEx,
          exampleTr: cleanTrEx,
          academicNote: wordEntry.academicNote || '',
          prepExamTip: wordEntry.prepExamTip || '',
          isGeneralDict: Boolean(wordEntry.isGeneralDict),
          isOnlineDict: Boolean(wordEntry.isOnlineDict),
          isFavorite: true,
          addedAt: addedTimestamp,
          status: wordEntry.status || 'calisiliyor',
        };
        newlyAddedIds.push(canonicalId);
        updated = deduplicateWordEntries([normalizedExternal, ...prev]);
      } else {
        const cleanWord = id.replace(/^(ess|gen|off|offline|online)_/, '').replace(/_/g, ' ');
        const rawKey = id.replace(/^(ess|gen|off|offline|online)_/, '');
        const fallbackWord =
          findInEssentialFallback(cleanWord) ||
          findInEssentialFallback(rawKey) ||
          getCachedOnlineWord(cleanWord) ||
          getCachedOnlineWord(rawKey) ||
          findExactInGeneralDictionary(cleanWord) ||
          findExactInGeneralDictionary(rawKey);
        if (fallbackWord) {
          const fallbackCanonicalId = getCanonicalFavoriteId(fallbackWord);
          const normalizedFallback: WordEntry = {
            ...fallbackWord,
            id: fallbackCanonicalId,
            isFavorite: true,
            addedAt: addedTimestamp,
          };
          newlyAddedIds.push(fallbackCanonicalId);
          updated = deduplicateWordEntries([normalizedFallback, ...prev]);
        } else {
          updated = prev;
        }
      }

      persistFavoritesStorage(updated, newlyAddedIds, removedIds);
      return updated;
    });
  };

  // Batch-add multiple words to Defterim (favorites) without toggling off existing favorites
  const handleAddWordsToFavorites = (wordIds: string[]) => {
    if (!wordIds || wordIds.length === 0) return;
    const baseTimestamp = Date.now();
    const idIndexMap = new Map<string, number>();
    wordIds.forEach((wid, idx) => {
      if (!idIndexMap.has(wid)) idIndexMap.set(wid, idx);
    });

    setWords((prev) => {
      const newlyAddedIds: string[] = [];
      const updated = prev.map((w) => {
        const batchIdx = idIndexMap.get(w.id);
        if (batchIdx === undefined) return w;
        if (!w.isFavorite) {
          newlyAddedIds.push(w.id);
          return { ...w, isFavorite: true, addedAt: baseTimestamp + batchIdx };
        }
        return w;
      });
      persistFavoritesStorage(updated, newlyAddedIds);
      return updated;
    });
  };

  // Update status: 'ogrenildi' (Mastered) vs 'calisiliyor' (Learning) with lightweight key-value map
  const handleUpdateStatus = (id: string, newStatus: WordStatus) => {
    setWords((prev) => {
      const exists = prev.some((w) => w.id === id);
      let updated: WordEntry[];
      if (exists) {
        updated = prev.map((w) => (w.id === id ? { ...w, status: newStatus } : w));
      } else {
        const cleanWord = id.replace(/^(ess|gen|off|online)_/, '').replace(/_/g, ' ');
        const rawKey = id.replace(/^(ess|gen|off|online)_/, '');
        const fallbackWord =
          findInEssentialFallback(cleanWord) ||
          findInEssentialFallback(rawKey) ||
          getCachedOnlineWord(cleanWord) ||
          getCachedOnlineWord(rawKey) ||
          findExactInGeneralDictionary(cleanWord) ||
          findExactInGeneralDictionary(rawKey);
        if (fallbackWord) {
          updated = deduplicateWordEntries([{ ...fallbackWord, status: newStatus }, ...prev]);
        } else {
          updated = prev;
        }
      }
      const statusMap: Record<string, WordStatus> = {};
      updated.forEach((w) => {
        if (w.status) statusMap[w.id] = w.status;
      });
      localStorage.setItem(STORAGE_KEY_STATUS, JSON.stringify(statusMap));
      return updated;
    });
  };

  // Custom word added by user is stored separately to scale seamlessly to 1000+ words
  const handleAddWord = (newWord: WordEntry) => {
    setWords((prev) => deduplicateWordEntries([newWord, ...prev]));
    try {
      const savedCustom = localStorage.getItem(STORAGE_KEY_CUSTOM_WORDS);
      const customList: WordEntry[] = savedCustom ? JSON.parse(savedCustom) : [];
      const updatedCustom = deduplicateWordEntries([newWord, ...customList]);
      localStorage.setItem(STORAGE_KEY_CUSTOM_WORDS, JSON.stringify(updatedCustom));
    } catch (e) {
      console.error('Error saving custom word:', e);
    }
  };

  const persistNewRecordFlags = (updated: NewRecordFlags) => {
    try {
      localStorage.setItem(STORAGE_KEY_NEW_RECORDS, JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  // Classic 6-word match completion: update fastest completion time record (lower is better)
  const handleClassicComplete = (elapsedSeconds: number): boolean => {
    const validSeconds = Math.max(1, Math.round(elapsedSeconds));
    const isNewRecord = classicBestTime === null || validSeconds < classicBestTime;
    if (isNewRecord) {
      setClassicBestTime(validSeconds);
      try {
        localStorage.setItem(STORAGE_KEY_CLASSIC_BEST_TIME, validSeconds.toString());
      } catch {
        // ignore
      }
      setNewRecordFlags((prev) => {
        const updated = { ...prev, classic: true };
        persistNewRecordFlags(updated);
        return updated;
      });
    }
    return isNewRecord;
  };

  // 60s Time Attack completion: update highest score record
  const handleTimeAttackComplete = (finalScore: number): boolean => {
    const isNewRecord = finalScore > 0 && finalScore > highScore;
    if (isNewRecord) {
      setHighScore(finalScore);
      try {
        localStorage.setItem(STORAGE_KEY_HIGHSCORE, finalScore.toString());
        localStorage.setItem(STORAGE_KEY_TIME_ATTACK_BEST, finalScore.toString());
        localStorage.setItem(STORAGE_KEY_TIME_ATTACK_BEST_ALT, finalScore.toString());
      } catch {
        // ignore
      }
      setNewRecordFlags((prev) => {
        const updated = { ...prev, timeAttack: true };
        persistNewRecordFlags(updated);
        return updated;
      });
    }
    return isNewRecord;
  };

  // Shortcut from Dictionary: practice a specific word in speaking check
  const handlePracticeWord = (word: WordEntry) => {
    setPracticeWordId(word.id);
    setActiveTab('games');
  };

  // Strictly isolate the ~2,575 Preparatory Cards pool (exclude public/sozluk.json and online entries from exercises)
  const prepOnlyWords = useMemo(
    () => words.filter((w) => !w.isGeneralDict && !w.isOnlineDict),
    [words]
  );

  // Active word list filtered by favorites if toggle is active
  const displayedWords = showOnlyFavorites ? prepOnlyWords.filter((w) => w.isFavorite) : prepOnlyWords;
  const favoritesCount = words.filter((w) => w.isFavorite).length;
  const favoriteIdSet = useMemo(
    () => new Set(words.filter((w) => w.isFavorite).map((w) => w.id)),
    [words]
  );
  const favoriteWordLowerSet = useMemo(
    () => new Set(words.filter((w) => w.isFavorite).map((w) => w.word.trim().toLowerCase())),
    [words]
  );

  // Trigger "Yeni Kelime Keşfet" once per app session right after the splash screen completes (B1 & B2 only)
  useEffect(() => {
    if (showSplash || hasCheckedWotdRef.current || prepOnlyWords.length === 0) return;
    hasCheckedWotdRef.current = true;

    const pickRandomB1B2Word = (): WordEntry | undefined => {
      const b1b2Pool = prepOnlyWords.filter(
        (w) => w.cefrLevel === 'B1' || w.cefrLevel === 'B2'
      );
      if (b1b2Pool.length === 0) return undefined;

      const unsavedPool = b1b2Pool.filter(
        (w) =>
          !w.isFavorite &&
          !favoriteIdSet.has(w.id) &&
          !favoriteWordLowerSet.has(w.word.trim().toLowerCase())
      );
      const selectionPool = unsavedPool.length > 0 ? unsavedPool : b1b2Pool;
      const randomIndex = Math.floor(Math.random() * selectionPool.length);
      return selectionPool[randomIndex];
    };

    try {
      const alreadyShownThisSession = sessionStorage.getItem(SESSION_KEY_DISCOVERY_WORD_SHOWN);
      if (alreadyShownThisSession === 'true') return;

      const pickedWord = pickRandomB1B2Word();
      if (!pickedWord) return;

      sessionStorage.setItem(SESSION_KEY_DISCOVERY_WORD_SHOWN, 'true');
      setWordOfTheDay(pickedWord);
      setIsWotdOpen(true);
    } catch {
      // Fallback if sessionStorage is restricted: still show once in-memory for this session
      const pickedWord = pickRandomB1B2Word();
      if (!pickedWord) return;

      setWordOfTheDay(pickedWord);
      setIsWotdOpen(true);
    }
  }, [showSplash, prepOnlyWords, favoriteIdSet, favoriteWordLowerSet]);

  useEffect(() => {
    return () => {
      if (wotdToastTimerRef.current) {
        clearTimeout(wotdToastTimerRef.current);
      }
    };
  }, []);

  const handleAddWotdToFavorites = (word: WordEntry) => {
    const wordLower = word.word.trim().toLowerCase();
    const alreadySaved = favoriteIdSet.has(word.id) || favoriteWordLowerSet.has(wordLower);

    if (!alreadySaved) {
      handleAddWordsToFavorites([word.id]);
    }

    setIsWotdOpen(false);
    showFavoriteToast(alreadySaved ? "Zaten Defterim'de" : 'Defterime eklendi');
  };

  return (
    <div
      style={{
        backgroundColor: darkMode ? '#0f172a' : '#ecfdf5',
        color: darkMode ? '#f8fafc' : '#0f172a',
        overscrollBehaviorX: 'none',
      }}
      className="min-h-screen overflow-x-clip bg-[#ecfdf5] dark:bg-[#0f172a] text-[#0f172a] dark:text-[#f8fafc] flex flex-col font-['Plus_Jakarta_Sans',sans-serif] transition-colors"
    >
      {/* Animated Splash Screen on first load (1200ms progress + 150ms hold at 100%) */}
      {showSplash && (
        <SplashScreen
          isDataReady={words.length > 0 && isGeneralDictReady}
          onComplete={handleSplashComplete}
          durationMs={1200}
          completeHoldMs={150}
        />
      )}

      {/* Top Header */}
      <Header
        totalWords={prepOnlyWords.length}
        onOpenAddWord={() => setIsAddWordOpen(true)}
        onOpenAbout={() => setIsAboutOpen(true)}
        onNavigateHome={() => {
          if (activeTab !== 'dictionary') {
            setActiveTab('dictionary');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
      />

      <OfflineIndicator />

      {/* Main Content Area (touch-action: pan-y + overscroll-behavior-x: none; only inner div translates) */}
      <main
        ref={swipeContainerRef}
        style={{ touchAction: 'pan-y', overscrollBehaviorX: 'none' }}
        className="flex-1 w-full overflow-x-clip flex flex-col"
      >
        <div
          ref={swipeContentRef}
          className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 pt-5 sm:pt-6 flex flex-col"
        >
          {activeTab === 'dictionary' && (
            <DictionaryView
              words={displayedWords}
              favoriteIds={favoriteIdSet}
              favoriteWordsLower={favoriteWordLowerSet}
              darkMode={darkMode}
              onToggleFavorite={handleToggleFavorite}
              onUpdateStatus={handleUpdateStatus}
              onPracticeWord={handlePracticeWord}
            />
          )}

          {activeTab === 'flashcards' && (
            <FlashcardsView
              words={words}
              darkMode={darkMode}
              onToggleFavorite={handleToggleFavorite}
              onUpdateStatus={handleUpdateStatus}
              onNavigateToHome={() => {
                setActiveTab('dictionary');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {activeTab === 'favorites' && (
            <FavoritesView
              words={words}
              favoriteOrderIds={favoriteOrderIds}
              onToggleFavorite={handleToggleFavorite}
              onUpdateStatus={handleUpdateStatus}
              onPracticeWord={handlePracticeWord}
              onNavigateToDictionary={() => setActiveTab('dictionary')}
            />
          )}

          {activeTab === 'games' && (
            <GamesView
              words={words}
              darkMode={darkMode}
              initialWordId={practiceWordId}
              timeAttackBest={highScore}
              classicBestTime={classicBestTime}
              newRecordFlags={newRecordFlags}
              onClassicComplete={handleClassicComplete}
              onTimeAttackComplete={handleTimeAttackComplete}
              onNavigateToDictionary={() => setActiveTab('dictionary')}
              onNavigateToFlashcards={() => setActiveTab('flashcards')}
              onAddWordsToFavorites={handleAddWordsToFavorites}
              onToggleFavorite={handleToggleFavorite}
            />
          )}

          {activeTab === 'grammar' && (
            <GrammarView
              darkMode={darkMode}
              onNavigateToHome={() => {
                setActiveTab('dictionary');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </div>
      </main>

      {/* Add Word Modal */}
      <AddWordModal
        isOpen={isAddWordOpen}
        onClose={() => setIsAddWordOpen(false)}
        onAddWord={handleAddWord}
      />

      {/* About Modal */}
      <AboutModal
        isOpen={isAboutOpen}
        onClose={() => setIsAboutOpen(false)}
        prepWords={prepOnlyWords}
      />

      {/* Session Word Discovery Modal (once per app session right after splash) */}
      <WordOfTheDayModal
        isOpen={isWotdOpen}
        word={wordOfTheDay}
        darkMode={darkMode}
        isAlreadySaved={Boolean(
          wordOfTheDay &&
            (favoriteIdSet.has(wordOfTheDay.id) ||
              favoriteWordLowerSet.has(wordOfTheDay.word.trim().toLowerCase()))
        )}
        onAddToFavorites={handleAddWotdToFavorites}
        onClose={() => setIsWotdOpen(false)}
      />

      {/* Smart iOS Home-Screen Install Sheet (appears 1s after splash on iPhone/iPad browsers) */}
      <IOSInstallPromptSheet
        showSplash={showSplash}
        isBlockedByOtherModal={isWotdOpen || isAboutOpen || isAddWordOpen}
        darkMode={darkMode}
      />

      <AnnouncementModal />

      {/* Global Favorite Confirmation Toast (1000 ms) */}
      {wotdToast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: '88px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 999999,
            backgroundColor: '#0f172a',
            color: '#ffffff',
            borderColor: '#10b981',
          }}
          className="px-4 py-2.5 rounded-2xl border-2 shadow-2xl flex items-center gap-2 text-xs sm:text-sm font-bold whitespace-nowrap pointer-events-none max-w-[92vw] truncate animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          <Heart
            width={16}
            height={16}
            viewBox="0 0 24 24"
            strokeWidth={2}
            fill={wotdToast === 'Kelime defterimden çıkarıldı' ? '#ffffff' : '#dc2626'}
            stroke="#dc2626"
            className="w-4 h-4 shrink-0"
          />
          <span className="truncate">{wotdToast}</span>
          <CheckCircle2 width={15} height={15} fill="none" stroke="#34d399" className="w-4 h-4 shrink-0" />
        </div>
      )}

      {/* Double-Back Exit Confirmation Toast (fixed directly above BottomNav at z-index 999999) */}
      {showExitToast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: '88px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 999999,
            backgroundColor: '#111827',
            color: '#ffffff',
            borderColor: '#374151',
          }}
          className="px-5 py-3 rounded-full border shadow-2xl text-xs sm:text-sm font-semibold tracking-tight whitespace-nowrap pointer-events-none max-w-[92vw] truncate"
        >
          Çıkmak için tekrar geri tuşuna basın
        </div>
      )}

      {/* Material 3 Bottom Navigation Bar */}
      <BottomNav
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
        favoritesCount={favoritesCount}
      />
    </div>
  );
}
