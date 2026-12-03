export type AppTab = 'reader' | 'grammar' | 'flashcards' | 'progress';

export type EnglishTranslator = 'sujato' | 'suddhaso';

export type ReadingMode = 'list' | 'focus';

export type AudioSourceMode = 'sc-voice' | 'speech-fallback' | 'idle';

export interface VaggaMeta {
  vaggaNumber: number;
  uid: string;
  paliTitle: string;
  zhTitle: string;
  enTitle: string;
  startVerse: number;
  endVerse: number;
  verseCount: number;
  themeZh: string;
}

export interface VerseSegment {
  segmentId: string;
  pali: string;
  en: string;
  comment?: string;
}

export interface VerseItem {
  verseNumber: number;
  vaggaUid: string;
  storyTitlePali?: string;
  segments: VerseSegment[];
  paliFull: string;
  zhLines: string[];
  enLines: string[];
  scholarlyNotes: string[];
}

export interface VaggaPayload {
  meta: VaggaMeta;
  translator: EnglishTranslator;
  zhTranslator: string;
  enTranslatorName: string;
  verses: VerseItem[];
  source: 'suttacentral-live' | 'local-fallback';
}

export interface PaliComponentPart {
  part: string;
  glossZh: string;
  glossEn: string;
}

export interface WordAnalysis {
  surface: string;
  normalized: string;
  lemma: string;
  root?: string;
  pos: string;
  grammar: string;
  grammarDetail?: string;
  components?: PaliComponentPart[];
  meaningZh: string;
  meaningEn: string;
  doctrinalNote?: string;
  source: 'local-lexicon' | 'morphology-engine' | 'suttacentral-dict';
  externalEntriesZh?: string[];
  externalEntriesEn?: { grammar?: string; definitions: string[] }[];
}

export type ReviewQuality = 'again' | 'hard' | 'good' | 'easy';

export interface Flashcard {
  id: string;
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
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewAt: string; // ISO timestamp
  createdAt: string;
  lastReviewedAt?: string;
}

export interface ReaderPreferences {
  showPali: boolean;
  showZh: boolean;
  showEn: boolean;
  showNotes: boolean;
  fontSize: 'sm' | 'md' | 'lg';
  readingMode: ReadingMode;
  englishTranslator: EnglishTranslator;
  playbackRate: number;
}

export interface DailyStudyLog {
  verses: number;
  reviews: number;
}

export interface UserStudyProfile {
  schemaVersion: number;
  lastVaggaUid: string;
  lastVerseNumber: number;
  completedVerses: number[];
  bookmarkedVerses: number[];
  notesByVerse: Record<number, string>;
  flashcards: Flashcard[];
  dailyGoal: {
    versesPerDay: number;
    cardsPerDay: number;
  };
  studyLogByDate: Record<string, DailyStudyLog>;
  readerPreferences: ReaderPreferences;
}
