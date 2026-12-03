import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createStarterFlashcards, isCardDue, scheduleSM2 } from '../lib/sm2.ts';
import type {
  Flashcard,
  ReaderPreferences,
  ReviewQuality,
  UserStudyProfile,
} from '../types/dhammapada.ts';

const STORAGE_KEY = 'dhammapada_studio_profile_v1';
const CURRENT_SCHEMA_VERSION = 1;

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultProfile(): UserStudyProfile {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    lastVaggaUid: 'dhp1-20',
    lastVerseNumber: 1,
    completedVerses: [],
    bookmarkedVerses: [],
    notesByVerse: {},
    flashcards: createStarterFlashcards(),
    dailyGoal: {
      versesPerDay: 5,
      cardsPerDay: 10,
    },
    studyLogByDate: {},
    readerPreferences: {
      showPali: true,
      showZh: true,
      showEn: true,
      showNotes: false,
      fontSize: 'md',
      readingMode: 'list',
      englishTranslator: 'sujato',
      playbackRate: 1.0,
    },
  };
}

function loadInitialProfile(): UserStudyProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<UserStudyProfile>;
    const defaults = createDefaultProfile();
    return {
      ...defaults,
      ...parsed,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      completedVerses: Array.isArray(parsed.completedVerses)
        ? Array.from(new Set(parsed.completedVerses.filter((n) => typeof n === 'number')))
        : [],
      bookmarkedVerses: Array.isArray(parsed.bookmarkedVerses)
        ? Array.from(new Set(parsed.bookmarkedVerses.filter((n) => typeof n === 'number')))
        : [],
      notesByVerse:
        parsed.notesByVerse && typeof parsed.notesByVerse === 'object'
          ? parsed.notesByVerse
          : {},
      flashcards: Array.isArray(parsed.flashcards)
        ? parsed.flashcards
        : defaults.flashcards,
      dailyGoal: {
        ...defaults.dailyGoal,
        ...(parsed.dailyGoal ?? {}),
      },
      studyLogByDate:
        parsed.studyLogByDate && typeof parsed.studyLogByDate === 'object'
          ? parsed.studyLogByDate
          : {},
      readerPreferences: {
        ...defaults.readerPreferences,
        ...(parsed.readerPreferences ?? {}),
      },
    };
  } catch {
    return createDefaultProfile();
  }
}

export function calculateStreakDays(
  studyLogByDate: UserStudyProfile['studyLogByDate'],
): number {
  let streak = 0;
  const cursor = new Date();
  const todayKey = getTodayKey(cursor);
  const todayLog = studyLogByDate[todayKey];
  const hasTodayActivity =
    todayLog && (todayLog.verses > 0 || todayLog.reviews > 0);

  if (!hasTodayActivity) {
    cursor.setDate(cursor.getDate() - 1);
  }

  for (let i = 0; i < 365; i++) {
    const key = getTodayKey(cursor);
    const log = studyLogByDate[key];
    if (log && (log.verses > 0 || log.reviews > 0)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export interface AddFlashcardInput {
  paliWord: string;
  lemma: string;
  root?: string;
  pos: string;
  grammar: string;
  meaningZh: string;
  meaningEn: string;
  componentsSummary?: string;
  exampleVerseNumber?: number;
  exampleVaggaUid?: string;
  examplePali?: string;
  exampleZh?: string;
}

export interface StudyContextValue {
  profile: UserStudyProfile;
  dueCardsCount: number;
  streakDays: number;
  todayStats: { verses: number; reviews: number };
  setLastPosition: (vaggaUid: string, verseNumber: number) => void;
  toggleVerseCompleted: (verseNumber: number) => void;
  toggleVerseBookmarked: (verseNumber: number) => void;
  saveVerseNote: (verseNumber: number, note: string) => void;
  addFlashcard: (input: AddFlashcardInput) => { added: boolean; id: string };
  deleteFlashcard: (id: string) => void;
  reviewFlashcard: (id: string, quality: ReviewQuality) => void;
  updatePreferences: (patch: Partial<ReaderPreferences>) => void;
  updateDailyGoal: (versesPerDay: number, cardsPerDay: number) => void;
  exportProfileJson: () => string;
  importProfileJson: (
    jsonString: string,
    mode: 'merge' | 'overwrite',
  ) => { ok: boolean; message: string };
  resetAllProgress: () => void;
}

const StudyContext = createContext<StudyContextValue | null>(null);

export const StudyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<UserStudyProfile>(loadInitialProfile);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Handle storage quota edge case gracefully
    }
  }, [profile]);

  const setLastPosition = useCallback((vaggaUid: string, verseNumber: number) => {
    setProfile((prev) => {
      if (prev.lastVaggaUid === vaggaUid && prev.lastVerseNumber === verseNumber) {
        return prev;
      }
      return { ...prev, lastVaggaUid: vaggaUid, lastVerseNumber: verseNumber };
    });
  }, []);

  const toggleVerseCompleted = useCallback((verseNumber: number) => {
    setProfile((prev) => {
      const exists = prev.completedVerses.includes(verseNumber);
      const completedVerses = exists
        ? prev.completedVerses.filter((v) => v !== verseNumber)
        : [...prev.completedVerses, verseNumber].sort((a, b) => a - b);

      const todayKey = getTodayKey();
      const prevDay = prev.studyLogByDate[todayKey] ?? { verses: 0, reviews: 0 };
      const nextDay = {
        ...prevDay,
        verses: Math.max(0, prevDay.verses + (exists ? -1 : 1)),
      };

      return {
        ...prev,
        completedVerses,
        studyLogByDate: { ...prev.studyLogByDate, [todayKey]: nextDay },
      };
    });
  }, []);

  const toggleVerseBookmarked = useCallback((verseNumber: number) => {
    setProfile((prev) => {
      const exists = prev.bookmarkedVerses.includes(verseNumber);
      const bookmarkedVerses = exists
        ? prev.bookmarkedVerses.filter((v) => v !== verseNumber)
        : [...prev.bookmarkedVerses, verseNumber].sort((a, b) => a - b);
      return { ...prev, bookmarkedVerses };
    });
  }, []);

  const saveVerseNote = useCallback((verseNumber: number, note: string) => {
    setProfile((prev) => {
      const nextNotes = { ...prev.notesByVerse };
      if (note.trim() === '') {
        delete nextNotes[verseNumber];
      } else {
        nextNotes[verseNumber] = note;
      }
      return { ...prev, notesByVerse: nextNotes };
    });
  }, []);

  const addFlashcard = useCallback(
    (input: AddFlashcardInput): { added: boolean; id: string } => {
      const normalizedTarget = input.lemma.trim().toLowerCase().replace(/ṃ/g, 'ṁ');
      const existing = profile.flashcards.find(
        (c) => c.lemma.trim().toLowerCase().replace(/ṃ/g, 'ṁ') === normalizedTarget,
      );
      if (existing) {
        return { added: false, id: existing.id };
      }

      const now = new Date().toISOString();
      const id = `card-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newCard: Flashcard = {
        id,
        paliWord: input.paliWord,
        lemma: input.lemma,
        root: input.root,
        pos: input.pos,
        grammar: input.grammar,
        meaningZh: input.meaningZh,
        meaningEn: input.meaningEn,
        componentsSummary: input.componentsSummary,
        exampleVerseNumber: input.exampleVerseNumber,
        exampleVaggaUid: input.exampleVaggaUid,
        examplePali: input.examplePali,
        exampleZh: input.exampleZh,
        repetitions: 0,
        intervalDays: 0,
        easeFactor: 2.5,
        nextReviewAt: now,
        createdAt: now,
      };

      setProfile((prev) => ({
        ...prev,
        flashcards: [newCard, ...prev.flashcards],
      }));
      return { added: true, id };
    },
    [profile.flashcards],
  );

  const deleteFlashcard = useCallback((id: string) => {
    setProfile((prev) => ({
      ...prev,
      flashcards: prev.flashcards.filter((c) => c.id !== id),
    }));
  }, []);

  const reviewFlashcard = useCallback((id: string, quality: ReviewQuality) => {
    setProfile((prev) => {
      const flashcards = prev.flashcards.map((card) =>
        card.id === id ? scheduleSM2(card, quality) : card,
      );
      const todayKey = getTodayKey();
      const prevDay = prev.studyLogByDate[todayKey] ?? { verses: 0, reviews: 0 };
      return {
        ...prev,
        flashcards,
        studyLogByDate: {
          ...prev.studyLogByDate,
          [todayKey]: { ...prevDay, reviews: prevDay.reviews + 1 },
        },
      };
    });
  }, []);

  const updatePreferences = useCallback((patch: Partial<ReaderPreferences>) => {
    setProfile((prev) => ({
      ...prev,
      readerPreferences: { ...prev.readerPreferences, ...patch },
    }));
  }, []);

  const updateDailyGoal = useCallback((versesPerDay: number, cardsPerDay: number) => {
    setProfile((prev) => ({
      ...prev,
      dailyGoal: {
        versesPerDay: Math.max(1, Math.min(50, Math.round(versesPerDay))),
        cardsPerDay: Math.max(1, Math.min(100, Math.round(cardsPerDay))),
      },
    }));
  }, []);

  const exportProfileJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: 'Dhammapada Studio',
        ...profile,
      },
      null,
      2,
    );
  }, [profile]);

  const importProfileJson = useCallback(
    (jsonString: string, mode: 'merge' | 'overwrite'): { ok: boolean; message: string } => {
      try {
        const parsed = JSON.parse(jsonString) as Partial<UserStudyProfile>;
        if (!parsed || typeof parsed !== 'object') {
          return { ok: false, message: '备份文件格式无效，不是合法的 JSON 对象。' };
        }
        const hasValidFields =
          Array.isArray(parsed.completedVerses) ||
          Array.isArray(parsed.flashcards) ||
          typeof parsed.notesByVerse === 'object';
        if (!hasValidFields) {
          return { ok: false, message: '未检测到法句精读的学习进度或单词卡字段。' };
        }

        const incomingVerses = Array.isArray(parsed.completedVerses)
          ? parsed.completedVerses.filter(
              (v): v is number => typeof v === 'number' && v >= 1 && v <= 423,
            )
          : [];
        const incomingBookmarks = Array.isArray(parsed.bookmarkedVerses)
          ? parsed.bookmarkedVerses.filter(
              (v): v is number => typeof v === 'number' && v >= 1 && v <= 423,
            )
          : [];
        const incomingCards = Array.isArray(parsed.flashcards)
          ? parsed.flashcards.filter(
              (c): c is Flashcard =>
                Boolean(c && typeof c.paliWord === 'string' && typeof c.lemma === 'string'),
            )
          : [];
        const incomingNotes =
          parsed.notesByVerse && typeof parsed.notesByVerse === 'object'
            ? parsed.notesByVerse
            : {};
        const incomingLogs =
          parsed.studyLogByDate && typeof parsed.studyLogByDate === 'object'
            ? parsed.studyLogByDate
            : {};

        setProfile((prev) => {
          if (mode === 'overwrite') {
            const defaults = createDefaultProfile();
            return {
              ...defaults,
              lastVaggaUid:
                typeof parsed.lastVaggaUid === 'string'
                  ? parsed.lastVaggaUid
                  : defaults.lastVaggaUid,
              lastVerseNumber:
                typeof parsed.lastVerseNumber === 'number'
                  ? parsed.lastVerseNumber
                  : defaults.lastVerseNumber,
              completedVerses: Array.from(new Set(incomingVerses)).sort((a, b) => a - b),
              bookmarkedVerses: Array.from(new Set(incomingBookmarks)).sort((a, b) => a - b),
              notesByVerse: incomingNotes,
              flashcards: incomingCards,
              dailyGoal: {
                ...defaults.dailyGoal,
                ...(parsed.dailyGoal ?? {}),
              },
              studyLogByDate: incomingLogs,
              readerPreferences: {
                ...defaults.readerPreferences,
                ...(parsed.readerPreferences ?? {}),
              },
            };
          }

          // Smart merge mode
          const mergedCompleted = Array.from(
            new Set([...prev.completedVerses, ...incomingVerses]),
          ).sort((a, b) => a - b);
          const mergedBookmarks = Array.from(
            new Set([...prev.bookmarkedVerses, ...incomingBookmarks]),
          ).sort((a, b) => a - b);
          const existingLemmas = new Set(
            prev.flashcards.map((c) => c.lemma.toLowerCase().replace(/ṃ/g, 'ṁ')),
          );
          const newUniqueCards = incomingCards.filter(
            (c) => !existingLemmas.has(c.lemma.toLowerCase().replace(/ṃ/g, 'ṁ')),
          );
          const mergedLogs = { ...prev.studyLogByDate };
          for (const [day, log] of Object.entries(incomingLogs)) {
            const cur = mergedLogs[day];
            if (!cur) {
              mergedLogs[day] = log;
            } else {
              mergedLogs[day] = {
                verses: Math.max(cur.verses, log.verses ?? 0),
                reviews: Math.max(cur.reviews, log.reviews ?? 0),
              };
            }
          }

          return {
            ...prev,
            completedVerses: mergedCompleted,
            bookmarkedVerses: mergedBookmarks,
            notesByVerse: { ...prev.notesByVerse, ...incomingNotes },
            flashcards: [...newUniqueCards, ...prev.flashcards],
            studyLogByDate: mergedLogs,
          };
        });

        return {
          ok: true,
          message:
            mode === 'merge'
              ? `已智能合并 ${incomingVerses.length} 条已精读记录与 ${incomingCards.length} 张词卡数据。`
              : `已完整恢复 ${incomingVerses.length} 偈精读记录与 ${incomingCards.length} 张单词卡。`,
        };
      } catch {
        return { ok: false, message: 'JSON 解析失败，请检查文件是否损坏。' };
      }
    },
    [],
  );

  const resetAllProgress = useCallback(() => {
    setProfile(createDefaultProfile());
  }, []);

  const dueCardsCount = useMemo(
    () => profile.flashcards.filter((c) => isCardDue(c)).length,
    [profile.flashcards],
  );

  const streakDays = useMemo(
    () => calculateStreakDays(profile.studyLogByDate),
    [profile.studyLogByDate],
  );

  const todayStats = useMemo(
    () => profile.studyLogByDate[getTodayKey()] ?? { verses: 0, reviews: 0 },
    [profile.studyLogByDate],
  );

  const value = useMemo<StudyContextValue>(
    () => ({
      profile,
      dueCardsCount,
      streakDays,
      todayStats,
      setLastPosition,
      toggleVerseCompleted,
      toggleVerseBookmarked,
      saveVerseNote,
      addFlashcard,
      deleteFlashcard,
      reviewFlashcard,
      updatePreferences,
      updateDailyGoal,
      exportProfileJson,
      importProfileJson,
      resetAllProgress,
    }),
    [
      profile,
      dueCardsCount,
      streakDays,
      todayStats,
      setLastPosition,
      toggleVerseCompleted,
      toggleVerseBookmarked,
      saveVerseNote,
      addFlashcard,
      deleteFlashcard,
      reviewFlashcard,
      updatePreferences,
      updateDailyGoal,
      exportProfileJson,
      importProfileJson,
      resetAllProgress,
    ],
  );

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
};

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy must be used within StudyProvider');
  return ctx;
}
