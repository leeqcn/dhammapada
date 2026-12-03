import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Menu,
  MessageSquare,
  Play,
  RefreshCw,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext.tsx';
import { VAGGAS, findVaggaByVerse } from '../data/vaggas.ts';
import { PaliVerseAudioController } from '../lib/audioEngine.ts';
import {
  analyzePaliWordLocal,
  enrichWordWithRemoteDictionary,
  foldPaliDiacritics,
  normalizePaliWord,
  tokenizePaliLine,
} from '../lib/paliAnalyzer.ts';
import type {
  AudioSourceMode,
  VaggaPayload,
  VerseItem,
  WordAnalysis,
} from '../types/dhammapada.ts';
import { AudioBar } from './AudioBar.tsx';
import { WordInspector } from './WordInspector.tsx';

interface ReaderViewProps {
  targetVerseJump: number | null;
  onClearVerseJump: () => void;
  onOpenDictionaryWord: (word: string) => void;
}

const vaggaClientCache = new Map<string, VaggaPayload>();

export const ReaderView: React.FC<ReaderViewProps> = ({
  targetVerseJump,
  onClearVerseJump,
  onOpenDictionaryWord,
}) => {
  const {
    profile,
    setLastPosition,
    toggleVerseCompleted,
    toggleVerseBookmarked,
    saveVerseNote,
    addFlashcard,
    updatePreferences,
  } = useStudy();

  const prefs = profile.readerPreferences;

  const [activeVaggaUid, setActiveVaggaUid] = useState<string>(profile.lastVaggaUid || 'dhp1-20');
  const [vaggaData, setVaggaData] = useState<VaggaPayload | null>(null);
  const [isLoadingVagga, setIsLoadingVagga] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [jumpInput, setJumpInput] = useState<string>('');
  const [filterBookmarksOnly, setFilterBookmarksOnly] = useState<boolean>(false);

  // Focus mode active verse
  const [focusVerseNumber, setFocusVerseNumber] = useState<number>(profile.lastVerseNumber || 1);

  // Open note editors
  const [openNotes, setOpenNotes] = useState<Record<number, boolean>>({});

  // Word-by-word inspector state
  const [selectedTokenKey, setSelectedTokenKey] = useState<string | null>(null);
  const [selectedWordAnalysis, setSelectedWordAnalysis] = useState<WordAnalysis | null>(null);
  const [selectedContextVerse, setSelectedContextVerse] = useState<VerseItem | null>(null);
  const [isLoadingDict, setIsLoadingDict] = useState<boolean>(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Audio playback state
  const audioControllerRef = useRef<PaliVerseAudioController | null>(null);
  const [playingVerseNumber, setPlayingVerseNumber] = useState<number | null>(null);
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [isLoopingVerse, setIsLoopingVerse] = useState<boolean>(false);
  const [audioSourceMode, setAudioSourceMode] = useState<AudioSourceMode>('idle');
  const [continuousPlay, setContinuousPlay] = useState<boolean>(false);

  const loopRef = useRef(isLoopingVerse);
  const continuousRef = useRef(continuousPlay);
  const versesRef = useRef<VerseItem[]>([]);

  useEffect(() => {
    loopRef.current = isLoopingVerse;
  }, [isLoopingVerse]);

  useEffect(() => {
    continuousRef.current = continuousPlay;
  }, [continuousPlay]);

  useEffect(() => {
    audioControllerRef.current = new PaliVerseAudioController();
    audioControllerRef.current.setRate(prefs.playbackRate);
    return () => {
      audioControllerRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    audioControllerRef.current?.setRate(prefs.playbackRate);
  }, [prefs.playbackRate]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 2400);
  }, []);

  // Fetch vagga from Express proxy with client cache
  const loadVagga = useCallback(
    async (uid: string, translator: 'sujato' | 'suddhaso') => {
      const cacheKey = `${uid}:${translator}`;
      const cached = vaggaClientCache.get(cacheKey);
      if (cached) {
        setVaggaData(cached);
        versesRef.current = cached.verses;
        setIsLoadingVagga(false);
        setLoadError(null);
        return cached;
      }

      setIsLoadingVagga(true);
      setLoadError(null);
      try {
        const res = await fetch(
          `/api/vagga/${encodeURIComponent(uid)}?translator=${encodeURIComponent(translator)}`,
        );
        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error || `加载失败 (${res.status})`);
        }
        const payload = (await res.json()) as VaggaPayload;
        vaggaClientCache.set(cacheKey, payload);
        setVaggaData(payload);
        versesRef.current = payload.verses;
        setIsLoadingVagga(false);
        return payload;
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : '无法加载经文数据');
        setIsLoadingVagga(false);
        return null;
      }
    },
    [],
  );

  useEffect(() => {
    void loadVagga(activeVaggaUid, prefs.englishTranslator);
  }, [activeVaggaUid, prefs.englishTranslator, loadVagga]);

  // Handle external verse jump (e.g., from Progress view or Flashcards)
  useEffect(() => {
    if (!targetVerseJump) return;
    const vagga = findVaggaByVerse(targetVerseJump);
    setActiveVaggaUid(vagga.uid);
    setFocusVerseNumber(targetVerseJump);
    setLastPosition(vagga.uid, targetVerseJump);

    const timer = window.setTimeout(() => {
      const el = document.getElementById(`verse-${targetVerseJump}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      onClearVerseJump();
    }, 320);

    return () => clearTimeout(timer);
  }, [targetVerseJump, onClearVerseJump, setLastPosition]);

  // Keep focusVerseNumber aligned when switching vagga
  useEffect(() => {
    if (!vaggaData || vaggaData.verses.length === 0) return;
    const inCurrent = vaggaData.verses.some((v) => v.verseNumber === focusVerseNumber);
    if (!inCurrent) {
      const firstV = vaggaData.verses[0].verseNumber;
      setFocusVerseNumber(firstV);
      setLastPosition(vaggaData.meta.uid, firstV);
    }
  }, [vaggaData, focusVerseNumber, setLastPosition]);

  // Play a specific verse via SuttaCentral Voice + fallback
  const startPlayingVerse = useCallback(
    async (verse: VerseItem, enableContinuous = false) => {
      const controller = audioControllerRef.current;
      if (!controller) return;
      setPlayingVerseNumber(verse.verseNumber);
      setIsAudioPlaying(true);
      setContinuousPlay(enableContinuous);
      continuousRef.current = enableContinuous;
      setLastPosition(verse.vaggaUid, verse.verseNumber);

      await controller.playVerse(verse, {
        onSegmentChange: (segId) => setActiveSegmentId(segId),
        onSourceModeChange: (mode) => setAudioSourceMode(mode),
        onEnd: () => {
          if (loopRef.current) {
            void startPlayingVerse(verse, continuousRef.current);
            return;
          }
          if (continuousRef.current) {
            const list = versesRef.current;
            const idx = list.findIndex((v) => v.verseNumber === verse.verseNumber);
            if (idx >= 0 && idx + 1 < list.length) {
              const nextVerse = list[idx + 1];
              setFocusVerseNumber(nextVerse.verseNumber);
              const el = document.getElementById(`verse-${nextVerse.verseNumber}`);
              el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              void startPlayingVerse(nextVerse, true);
              return;
            }
          }
          setIsAudioPlaying(false);
          setActiveSegmentId(null);
        },
      });
    },
    [setLastPosition],
  );

  const handleTogglePlayPause = useCallback(() => {
    const controller = audioControllerRef.current;
    if (!controller || playingVerseNumber === null) return;
    if (isAudioPlaying) {
      controller.pause();
      setIsAudioPlaying(false);
    } else if (controller.isPaused()) {
      controller.resume();
      setIsAudioPlaying(true);
    } else {
      const v = versesRef.current.find((item) => item.verseNumber === playingVerseNumber);
      if (v) void startPlayingVerse(v, continuousRef.current);
    }
  }, [isAudioPlaying, playingVerseNumber, startPlayingVerse]);

  const handleCloseAudio = useCallback(() => {
    audioControllerRef.current?.stop();
    setPlayingVerseNumber(null);
    setActiveSegmentId(null);
    setIsAudioPlaying(false);
    setContinuousPlay(false);
    setAudioSourceMode('idle');
  }, []);

  // Select a Pāli word for instant + remote dictionary breakdown
  const handleSelectWord = useCallback(
    async (wordText: string, verse: VerseItem, tokenKey: string) => {
      setSelectedTokenKey(tokenKey);
      setSelectedContextVerse(verse);
      setMobileInspectorOpen(true);

      const local = analyzePaliWordLocal(wordText);
      setSelectedWordAnalysis(local);
      setIsLoadingDict(true);

      const enriched = await enrichWordWithRemoteDictionary(local);
      setSelectedWordAnalysis((current) =>
        current?.normalized === local.normalized ? enriched : current,
      );
      setIsLoadingDict(false);
    },
    [],
  );

  // Keyboard navigation in Focus Mode
  useEffect(() => {
    if (prefs.readingMode !== 'focus' || !vaggaData) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const list = vaggaData.verses;
      const idx = list.findIndex((v) => v.verseNumber === focusVerseNumber);
      if (e.key === 'ArrowRight' && idx >= 0 && idx + 1 < list.length) {
        const nextNum = list[idx + 1].verseNumber;
        setFocusVerseNumber(nextNum);
        setLastPosition(vaggaData.meta.uid, nextNum);
      } else if (e.key === 'ArrowLeft' && idx > 0) {
        const prevNum = list[idx - 1].verseNumber;
        setFocusVerseNumber(prevNum);
        setLastPosition(vaggaData.meta.uid, prevNum);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [prefs.readingMode, vaggaData, focusVerseNumber, setLastPosition]);

  // Verse filtering by search & bookmark
  const filteredVerses = useMemo(() => {
    const list = vaggaData?.verses ?? [];
    const q = searchQuery.trim();
    const foldedQ = foldPaliDiacritics(q);

    return list.filter((v) => {
      if (filterBookmarksOnly && !profile.bookmarkedVerses.includes(v.verseNumber)) {
        return false;
      }
      if (!q) return true;
      if (String(v.verseNumber) === q) return true;
      if (foldPaliDiacritics(v.paliFull).includes(foldedQ)) return true;
      if (v.zhLines.join('').includes(q)) return true;
      if (v.enLines.join(' ').toLowerCase().includes(q.toLowerCase())) return true;
      return false;
    });
  }, [vaggaData, searchQuery, filterBookmarksOnly, profile.bookmarkedVerses]);

  // Related verses in current vagga containing the selected lemma/word
  const relatedVerses = useMemo(() => {
    if (!selectedWordAnalysis || !vaggaData) return [];
    const targetFolded = foldPaliDiacritics(selectedWordAnalysis.lemma);
    if (targetFolded.length < 3) return [];
    return vaggaData.verses.filter((v) =>
      foldPaliDiacritics(v.paliFull).includes(targetFolded),
    );
  }, [selectedWordAnalysis, vaggaData]);

  const isSelectedWordInDeck = useMemo(() => {
    if (!selectedWordAnalysis) return false;
    const normLemma = normalizePaliWord(selectedWordAnalysis.lemma);
    return profile.flashcards.some((c) => normalizePaliWord(c.lemma) === normLemma);
  }, [selectedWordAnalysis, profile.flashcards]);

  const handleSaveSelectedWordToDeck = useCallback(() => {
    if (!selectedWordAnalysis) return;
    const componentsSummary = selectedWordAnalysis.components
      ?.map((c) => `${c.part}（${c.glossZh}）`)
      .join(' + ');

    const res = addFlashcard({
      paliWord: selectedWordAnalysis.surface,
      lemma: selectedWordAnalysis.lemma,
      root: selectedWordAnalysis.root,
      pos: selectedWordAnalysis.pos,
      grammar: selectedWordAnalysis.grammar,
      meaningZh: selectedWordAnalysis.meaningZh,
      meaningEn: selectedWordAnalysis.meaningEn,
      componentsSummary,
      exampleVerseNumber: selectedContextVerse?.verseNumber,
      exampleVaggaUid: selectedContextVerse?.vaggaUid,
      examplePali: selectedContextVerse?.segments
        .slice(0, 2)
        .map((s) => s.pali)
        .join(' '),
      exampleZh: selectedContextVerse?.zhLines.slice(0, 2).join(''),
    });

    showToast(res.added ? `已将「${selectedWordAnalysis.surface}」加入单词卡` : '该词干已在单词卡中');
  }, [selectedWordAnalysis, selectedContextVerse, addFlashcard, showToast]);

  const handleQuickVerseJump = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(jumpInput.trim());
    if (!Number.isInteger(num) || num < 1 || num > 423) {
      showToast('请输入 1 至 423 之间的偈颂编号');
      return;
    }
    const targetVagga = findVaggaByVerse(num);
    setActiveVaggaUid(targetVagga.uid);
    setFocusVerseNumber(num);
    setLastPosition(targetVagga.uid, num);
    setSidebarOpen(false);
    setJumpInput('');
    window.setTimeout(() => {
      document.getElementById(`verse-${num}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 350);
  };

  const completedSet = useMemo(() => new Set(profile.completedVerses), [profile.completedVerses]);
  const bookmarkedSet = useMemo(() => new Set(profile.bookmarkedVerses), [profile.bookmarkedVerses]);

  const currentVaggaIndex = VAGGAS.findIndex((v) => v.uid === activeVaggaUid);
  const currentVaggaMeta = VAGGAS[currentVaggaIndex] ?? VAGGAS[0];

  const paliSizeClass =
    prefs.fontSize === 'lg'
      ? 'text-[22px] leading-[1.85]'
      : prefs.fontSize === 'sm'
        ? 'text-[17px] leading-[1.75]'
        : 'text-[19px] leading-[1.8]';

  const zhSizeClass =
    prefs.fontSize === 'lg'
      ? 'text-[18px] leading-[1.9]'
      : prefs.fontSize === 'sm'
        ? 'text-[15px] leading-[1.75]'
        : 'text-[16px] leading-[1.85]';

  const displayedVerses =
    prefs.readingMode === 'focus'
      ? filteredVerses.filter((v) => v.verseNumber === focusVerseNumber)
      : filteredVerses;

  const focusListIndex = filteredVerses.findIndex((v) => v.verseNumber === focusVerseNumber);

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1440px] relative">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/25 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar: 26-Vagga Catalog & Quick Jump */}
      <aside
        aria-label="二十六品目录"
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-[var(--paper-border)] bg-[var(--paper-surface)]/95 backdrop-blur-sm transition-transform duration-200 lg:sticky lg:top-16 lg:z-10 lg:h-[calc(100vh-4rem)] lg:translate-x-0 lg:bg-[var(--paper-bg)] ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--paper-border)] px-5 py-4">
          <div>
            <p className="font-scripture-zh text-sm font-semibold text-[var(--ink)]">
              全经二十六品
            </p>
            <p className="font-mono-num text-xs text-[var(--ink-muted)] mt-0.5">
              已精读 {profile.completedVerses.length} / 423 偈
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="收起目录"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Verse Number Jump */}
        <form
          onSubmit={handleQuickVerseJump}
          className="border-b border-[var(--paper-border)] px-4 py-3 flex items-center gap-2"
        >
          <input
            type="text"
            inputMode="numeric"
            value={jumpInput}
            onChange={(e) => setJumpInput(e.target.value)}
            placeholder="直达偈号 (1–423)"
            className="w-full rounded-md border border-[var(--paper-border)] bg-[var(--paper-elevated)] px-3 py-1.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--cinnabar)] focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md border border-[var(--paper-border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap hover:border-[var(--ink)] hover:text-[var(--ink)]"
          >
            跳转
          </button>
        </form>

        {/* 26 Vaggas List */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {VAGGAS.map((v) => {
            const isActive = v.uid === activeVaggaUid;
            let doneCount = 0;
            for (let n = v.startVerse; n <= v.endVerse; n++) {
              if (completedSet.has(n)) doneCount += 1;
            }
            return (
              <button
                key={v.uid}
                type="button"
                onClick={() => {
                  setActiveVaggaUid(v.uid);
                  setSearchQuery('');
                  setFilterBookmarksOnly(false);
                  setSidebarOpen(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`group flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left transition-colors ${
                  isActive
                    ? 'bg-[var(--paper-surface)] text-[var(--ink)]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--paper-surface)]/60 hover:text-[var(--ink)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span
                      className={`font-mono-num text-[11px] ${
                        isActive ? 'text-[var(--cinnabar)] font-medium' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {String(v.vaggaNumber).padStart(2, '0')}
                    </span>
                    <span
                      className={`truncate font-scripture-zh text-sm ${
                        isActive ? 'font-semibold text-[var(--ink)]' : 'font-normal'
                      }`}
                    >
                      {v.zhTitle}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate pl-6 font-pali text-xs text-[var(--ink-muted)]">
                    {v.paliTitle}
                  </p>
                </div>
                <span
                  className={`font-mono-num text-[11px] shrink-0 ${
                    doneCount === v.verseCount
                      ? 'text-[var(--pine)] font-medium'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {doneCount}/{v.verseCount}
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Center Reading Canvas */}
      <main className="flex-1 min-w-0 px-5 py-8 sm:px-10 lg:px-12 pb-28">
        <div className="mx-auto max-w-[740px]">
          {/* Chapter Monograph Header */}
          <header className="pb-6 border-b border-[var(--paper-border)]">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--paper-border)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] lg:hidden"
                >
                  <Menu className="h-3.5 w-3.5" />
                  <span>目录</span>
                </button>
                <span className="font-mono-num">
                  第 {currentVaggaMeta.vaggaNumber} 品 / 共 26 品
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  Dhp {currentVaggaMeta.startVerse}–{currentVaggaMeta.endVerse}
                </span>
              </div>

              {vaggaData && (
                <button
                  type="button"
                  onClick={() => {
                    if (vaggaData.verses[0]) {
                      void startPlayingVerse(vaggaData.verses[0], true);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--paper-border-strong)] bg-[var(--paper-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] whitespace-nowrap transition-colors hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)]"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>连读本品</span>
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h1 className="font-scripture-zh text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink)]">
                {currentVaggaMeta.zhTitle}
              </h1>
              <span className="font-display text-2xl sm:text-3xl italic text-[var(--ink-secondary)]">
                {currentVaggaMeta.paliTitle}
              </span>
              <span className="text-sm text-[var(--ink-muted)]">
                {currentVaggaMeta.enTitle}
              </span>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {currentVaggaMeta.themeZh}
            </p>
          </header>

          {/* Study Controls & Search Bar */}
          <div className="py-4 border-b border-[var(--paper-border)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Language Visibility Controls */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[var(--ink-muted)] mr-1">对照：</span>
                {(
                  [
                    ['showPali', '巴利文'],
                    ['showZh', '中文'],
                    ['showEn', '英文'],
                  ] as const
                ).map(([key, label]) => {
                  const active = prefs[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => updatePreferences({ [key]: !active })}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[var(--ink)] text-[#FBF9F4]'
                          : 'border border-[var(--paper-border)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Mode, Translator & Font Size */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-md bg-[var(--paper-surface)] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => updatePreferences({ readingMode: 'list' })}
                    className={`rounded px-2.5 py-1 font-medium whitespace-nowrap transition-colors ${
                      prefs.readingMode === 'list'
                        ? 'bg-[var(--paper-elevated)] text-[var(--ink)] shadow-xs'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    列表对照
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePreferences({ readingMode: 'focus' })}
                    className={`rounded px-2.5 py-1 font-medium whitespace-nowrap transition-colors ${
                      prefs.readingMode === 'focus'
                        ? 'bg-[var(--paper-elevated)] text-[var(--ink)] shadow-xs'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    单偈精读
                  </button>
                </div>

                {prefs.showEn && (
                  <select
                    aria-label="选择英文译本"
                    value={prefs.englishTranslator}
                    onChange={(e) =>
                      updatePreferences({
                        englishTranslator: e.target.value as 'sujato' | 'suddhaso',
                      })
                    }
                    className="rounded-md border border-[var(--paper-border)] bg-[var(--paper-elevated)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] focus:border-[var(--cinnabar)] focus:outline-none"
                  >
                    <option value="sujato">英译：Sujato</option>
                    <option value="suddhaso">英译：Suddhāso</option>
                  </select>
                )}

                <div className="inline-flex items-center rounded-md border border-[var(--paper-border)] bg-[var(--paper-elevated)] text-xs">
                  {(['sm', 'md', 'lg'] as const).map((sz, i) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => updatePreferences({ fontSize: sz })}
                      className={`px-2 py-1 transition-colors ${
                        prefs.fontSize === sz
                          ? 'bg-[var(--paper-surface)] font-semibold text-[var(--ink)]'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      } ${i > 0 ? 'border-l border-[var(--paper-border)]' : ''}`}
                    >
                      {sz === 'sm' ? '小' : sz === 'md' ? '中' : '大'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Search & Bookmark Filter */}
            <div className="flex items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="在本品中检索巴利文（支持无变音符号）、中文或英文…"
                  className="w-full rounded-md border border-[var(--paper-border)] bg-[var(--paper-elevated)] py-1.5 pl-8 pr-8 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--cinnabar)] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="清空检索"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setFilterBookmarksOnly((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs whitespace-nowrap transition-colors ${
                  filterBookmarksOnly
                    ? 'border-[var(--cinnabar)] bg-[var(--cinnabar-wash)] text-[var(--cinnabar)] font-medium'
                    : 'border-[var(--paper-border)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span>仅看书签</span>
              </button>
            </div>
          </div>

          {/* Interactive Prompt Tip */}
          <p className="mt-4 text-xs text-[var(--ink-muted)]">
            提示：点击任意巴利词汇即可在右侧展开词干、格位、连音拆解与双语释义，并一键收录至单词卡。
          </p>

          {/* Loading Skeleton */}
          {isLoadingVagga && (
            <div className="mt-8 space-y-8">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="animate-pulse border-b border-[var(--paper-border)] pb-8 space-y-3"
                >
                  <div className="h-3.5 w-28 rounded bg-[var(--paper-surface)]" />
                  <div className="h-5 w-4/5 rounded bg-[var(--paper-surface)]" />
                  <div className="h-5 w-3/4 rounded bg-[var(--paper-surface)]" />
                  <div className="h-4 w-2/3 rounded bg-[var(--paper-surface)]/80" />
                </div>
              ))}
            </div>
          )}

          {/* Error Recovery */}
          {!isLoadingVagga && loadError && (
            <div className="mt-10 rounded-lg border border-[var(--paper-border-strong)] bg-[var(--paper-elevated)] p-6 text-center space-y-3">
              <AlertCircle className="mx-auto h-6 w-6 text-[var(--cinnabar)]" />
              <p className="text-sm font-medium text-[var(--ink)]">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadVagga(activeVaggaUid, prefs.englishTranslator)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--cinnabar)] px-4 py-2 text-xs font-medium text-[#FBF9F4] hover:bg-[var(--cinnabar-hover)]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>重新加载本品经文</span>
              </button>
            </div>
          )}

          {/* Empty Filter State */}
          {!isLoadingVagga && !loadError && displayedVerses.length === 0 && (
            <div className="mt-10 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-8 text-center space-y-2">
              <p className="text-sm font-medium text-[var(--ink)]">
                本品中暂无符合筛选条件的偈颂
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterBookmarksOnly(false);
                }}
                className="text-xs font-medium text-[var(--cinnabar)] hover:underline"
              >
                重置筛选条件
              </button>
            </div>
          )}

          {/* Focus Mode Switcher */}
          {!isLoadingVagga &&
            !loadError &&
            prefs.readingMode === 'focus' &&
            filteredVerses.length > 0 && (
              <div className="mt-6 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                <button
                  type="button"
                  disabled={focusListIndex <= 0}
                  onClick={() => {
                    if (focusListIndex > 0) {
                      const prevNum = filteredVerses[focusListIndex - 1].verseNumber;
                      setFocusVerseNumber(prevNum);
                      setLastPosition(currentVaggaMeta.uid, prevNum);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--paper-border)] px-3 py-1.5 text-[var(--ink-secondary)] disabled:opacity-40 hover:border-[var(--ink)]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>上一偈</span>
                </button>
                <span className="font-mono-num">
                  本品第 {Math.max(1, focusListIndex + 1)} / {filteredVerses.length} 偈（支持 ← → 方向键）
                </span>
                <button
                  type="button"
                  disabled={focusListIndex < 0 || focusListIndex >= filteredVerses.length - 1}
                  onClick={() => {
                    if (focusListIndex >= 0 && focusListIndex + 1 < filteredVerses.length) {
                      const nextNum = filteredVerses[focusListIndex + 1].verseNumber;
                      setFocusVerseNumber(nextNum);
                      setLastPosition(currentVaggaMeta.uid, nextNum);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--paper-border)] px-3 py-1.5 text-[var(--ink-secondary)] disabled:opacity-40 hover:border-[var(--ink)]"
                >
                  <span>下一偈</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

          {/* Verses Stream */}
          {!isLoadingVagga && !loadError && displayedVerses.length > 0 && (
            <div className="mt-6 divide-y divide-[var(--paper-border)]">
              {displayedVerses.map((verse) => {
                const isDone = completedSet.has(verse.verseNumber);
                const isBookmarked = bookmarkedSet.has(verse.verseNumber);
                const hasNote = Boolean(profile.notesByVerse[verse.verseNumber]);
                const noteOpen = Boolean(openNotes[verse.verseNumber]);
                const isThisVersePlaying =
                  playingVerseNumber === verse.verseNumber && isAudioPlaying;

                return (
                  <article
                    key={verse.verseNumber}
                    id={`verse-${verse.verseNumber}`}
                    className={`py-8 transition-colors ${
                      playingVerseNumber === verse.verseNumber
                        ? 'bg-[var(--paper-elevated)] -mx-4 px-4 rounded-lg'
                        : ''
                    }`}
                  >
                    {/* Quiet Verse Metadata Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--ink-muted)]">
                        <span className="font-mono-num font-medium text-[var(--cinnabar)]">
                          Dhp {String(verse.verseNumber).padStart(3, '0')}
                        </span>
                        {verse.storyTitlePali && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-pali italic">{verse.storyTitlePali}</span>
                          </>
                        )}
                        {isDone && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--pine)] font-medium">已精读</span>
                          </>
                        )}
                      </div>

                      {/* Quiet Action Controls */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (isThisVersePlaying) {
                              handleTogglePlayPause();
                            } else {
                              void startPlayingVerse(verse, false);
                            }
                          }}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs transition-colors ${
                            isThisVersePlaying
                              ? 'bg-[var(--cinnabar)] text-[#FBF9F4]'
                              : 'text-[var(--ink-secondary)] hover:bg-[var(--paper-surface)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>{isThisVersePlaying ? '朗读中' : '朗读'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleVerseCompleted(verse.verseNumber)}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs transition-colors ${
                            isDone
                              ? 'bg-[var(--pine-wash)] text-[var(--pine)] font-medium'
                              : 'text-[var(--ink-secondary)] hover:bg-[var(--paper-surface)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{isDone ? '已精读' : '标为已读'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleVerseBookmarked(verse.verseNumber)}
                          aria-label={isBookmarked ? '取消书签' : '添加书签'}
                          title={isBookmarked ? '取消书签' : '收藏书签'}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                            isBookmarked
                              ? 'text-[var(--cinnabar)] bg-[var(--cinnabar-wash)]'
                              : 'text-[var(--ink-muted)] hover:bg-[var(--paper-surface)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <Bookmark
                            className="h-3.5 w-3.5"
                            fill={isBookmarked ? 'currentColor' : 'none'}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenNotes((prev) => ({
                              ...prev,
                              [verse.verseNumber]: !prev[verse.verseNumber],
                            }))
                          }
                          aria-label="研读笔记"
                          title="个人研读笔记"
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                            hasNote || noteOpen
                              ? 'text-[var(--bronze)] bg-[var(--paper-surface)]'
                              : 'text-[var(--ink-muted)] hover:bg-[var(--paper-surface)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Pāli Root Text with Interactive Clickable Tokens */}
                    {prefs.showPali && (
                      <div className={`font-pali text-[var(--ink)] space-y-1 ${paliSizeClass}`}>
                        {verse.segments.map((seg) => {
                          const isSegActive = activeSegmentId === seg.segmentId;
                          const tokens = tokenizePaliLine(seg.pali);
                          return (
                            <p
                              key={seg.segmentId}
                              className={`rounded px-1.5 -mx-1.5 transition-colors ${
                                isSegActive ? 'bg-[var(--cinnabar-wash)]' : ''
                              }`}
                            >
                              {tokens.map((tok, tIdx) => {
                                if (!tok.isWord) {
                                  return <span key={tIdx}>{tok.text}</span>;
                                }
                                const tokenKey = `${seg.segmentId}-${tIdx}`;
                                const isSelected = selectedTokenKey === tokenKey;
                                return (
                                  <button
                                    key={tokenKey}
                                    type="button"
                                    onClick={() =>
                                      void handleSelectWord(tok.text, verse, tokenKey)
                                    }
                                    className={`inline rounded px-0.5 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--cinnabar)] ${
                                      isSelected
                                        ? 'bg-[var(--cinnabar)] text-[#FBF9F4]'
                                        : 'hover:bg-[var(--cinnabar-wash)] hover:text-[var(--cinnabar)]'
                                    }`}
                                  >
                                    {tok.text}
                                  </button>
                                );
                              })}
                            </p>
                          );
                        })}
                      </div>
                    )}

                    {/* Chinese & English Parallel Translations */}
                    {(prefs.showZh || prefs.showEn) && (
                      <div
                        className={`mt-5 grid gap-6 ${
                          prefs.showZh && prefs.showEn ? 'sm:grid-cols-2' : 'grid-cols-1'
                        }`}
                      >
                        {prefs.showZh && (
                          <div className="space-y-1">
                            <p className="text-[11px] text-[var(--ink-muted)]">
                              汉译 · {vaggaData?.zhTranslator || '了参法师译'}
                            </p>
                            {verse.zhLines.length > 0 ? (
                              <div
                                className={`font-scripture-zh text-[var(--ink-secondary)] space-y-0.5 ${zhSizeClass}`}
                              >
                                {verse.zhLines.map((line, i) => (
                                  <p key={i}>{line}</p>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-[var(--ink-muted)]">
                                （本偈中文译文暂缺，可对照巴利原文与英文译本）
                              </p>
                            )}
                          </div>
                        )}

                        {prefs.showEn && (
                          <div className="space-y-1">
                            <p className="text-[11px] text-[var(--ink-muted)]">
                              English · {vaggaData?.enTranslatorName || 'Bhikkhu Sujato'}
                            </p>
                            <div className="font-pali text-[15px] leading-[1.7] text-[var(--ink-secondary)] space-y-0.5">
                              {verse.enLines.map((line, i) => (
                                <p key={i}>{line}</p>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Scholarly Notes (from SuttaCentral Bilara) */}
                    {verse.scholarlyNotes.length > 0 && (
                      <details className="mt-4 group">
                        <summary className="cursor-pointer text-xs text-[var(--bronze)] hover:underline list-none inline-flex items-center gap-1">
                          <span>查看译注说明（{verse.scholarlyNotes.length}）</span>
                        </summary>
                        <div className="mt-2 rounded-md border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-3.5 text-xs leading-relaxed text-[var(--ink-secondary)] space-y-1.5">
                          {verse.scholarlyNotes.map((note, idx) => (
                            <p key={idx}>{note}</p>
                          ))}
                        </div>
                      </details>
                    )}

                    {/* Personal Study Note Editor */}
                    {noteOpen && (
                      <div className="mt-4 rounded-md border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                          <span>个人研读笔记（自动保存至本地）</span>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenNotes((prev) => ({
                                ...prev,
                                [verse.verseNumber]: false,
                              }))
                            }
                            className="hover:text-[var(--ink)]"
                          >
                            收起
                          </button>
                        </div>
                        <textarea
                          rows={3}
                          value={profile.notesByVerse[verse.verseNumber] ?? ''}
                          onChange={(e) =>
                            saveVerseNote(verse.verseNumber, e.target.value)
                          }
                          placeholder="记录此偈的词法心得、佛学体悟或相关经文对照…"
                          className="w-full resize-y rounded border border-[var(--paper-border)] bg-[var(--paper-bg)] px-3 py-2 text-xs leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--cinnabar)] focus:outline-none"
                        />
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* Previous / Next Vagga Footer Navigation */}
          {!isLoadingVagga && (
            <div className="mt-10 flex items-center justify-between border-t border-[var(--paper-border)] pt-6">
              <button
                type="button"
                disabled={currentVaggaIndex <= 0}
                onClick={() => {
                  if (currentVaggaIndex > 0) {
                    setActiveVaggaUid(VAGGAS[currentVaggaIndex - 1].uid);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className="inline-flex items-center gap-2 text-sm text-[var(--ink-secondary)] disabled:opacity-35 hover:text-[var(--cinnabar)]"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>
                  {currentVaggaIndex > 0
                    ? `上一品：${VAGGAS[currentVaggaIndex - 1].zhTitle}`
                    : '已是第一品'}
                </span>
              </button>

              <button
                type="button"
                disabled={currentVaggaIndex >= VAGGAS.length - 1}
                onClick={() => {
                  if (currentVaggaIndex < VAGGAS.length - 1) {
                    setActiveVaggaUid(VAGGAS[currentVaggaIndex + 1].uid);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className="inline-flex items-center gap-2 text-sm text-[var(--ink-secondary)] disabled:opacity-35 hover:text-[var(--cinnabar)]"
              >
                <span>
                  {currentVaggaIndex < VAGGAS.length - 1
                    ? `下一品：${VAGGAS[currentVaggaIndex + 1].zhTitle}`
                    : '全经圆满'}
                </span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Right Desktop Marginalia Inspector */}
      <aside
        aria-label="巴利语逐词语法解析"
        className="hidden xl:block w-[360px] shrink-0 border-l border-[var(--paper-border)] bg-[var(--paper-elevated)]/65 sticky top-16 h-[calc(100vh-4rem)]"
      >
        <WordInspector
          analysis={selectedWordAnalysis}
          isLoadingRemote={isLoadingDict}
          contextVerse={selectedContextVerse}
          relatedVerses={relatedVerses}
          isAlreadyInDeck={isSelectedWordInDeck}
          onAddFlashcard={handleSaveSelectedWordToDeck}
          onSelectVerse={(vNum) => {
            setFocusVerseNumber(vNum);
            document
              .getElementById(`verse-${vNum}`)
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }}
          onOpenFullDictionary={onOpenDictionaryWord}
        />
      </aside>

      {/* Mobile / Tablet Word Inspector Drawer */}
      {mobileInspectorOpen && selectedWordAnalysis && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/25 xl:hidden">
          <div
            className="flex-1"
            onClick={() => setMobileInspectorOpen(false)}
          />
          <div className="w-full max-w-md bg-[var(--paper-bg)] border-l border-[var(--paper-border-strong)] shadow-xl h-full">
            <WordInspector
              analysis={selectedWordAnalysis}
              isLoadingRemote={isLoadingDict}
              contextVerse={selectedContextVerse}
              relatedVerses={relatedVerses}
              isAlreadyInDeck={isSelectedWordInDeck}
              onAddFlashcard={handleSaveSelectedWordToDeck}
              onSelectVerse={(vNum) => {
                setMobileInspectorOpen(false);
                setFocusVerseNumber(vNum);
                document
                  .getElementById(`verse-${vNum}`)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              onOpenFullDictionary={(w) => {
                setMobileInspectorOpen(false);
                onOpenDictionaryWord(w);
              }}
              onClose={() => setMobileInspectorOpen(false)}
              isDrawer
            />
          </div>
        </div>
      )}

      {/* Subtle Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-md border border-[var(--paper-border-strong)] bg-[var(--ink)] px-4 py-2 text-xs text-[#FBF9F4] shadow-md">
          {toastMessage}
        </div>
      )}

      {/* Bottom Slim Audio Bar (only rendered when active) */}
      {playingVerseNumber !== null && (
        <AudioBar
          verseNumber={playingVerseNumber}
          vaggaTitleZh={currentVaggaMeta.zhTitle}
          isPlaying={isAudioPlaying}
          isLooping={isLoopingVerse}
          playbackRate={prefs.playbackRate}
          sourceMode={audioSourceMode}
          onTogglePlayPause={handleTogglePlayPause}
          onPrevVerse={() => {
            const list = versesRef.current;
            const idx = list.findIndex((v) => v.verseNumber === playingVerseNumber);
            if (idx > 0) void startPlayingVerse(list[idx - 1], continuousPlay);
          }}
          onNextVerse={() => {
            const list = versesRef.current;
            const idx = list.findIndex((v) => v.verseNumber === playingVerseNumber);
            if (idx >= 0 && idx + 1 < list.length) {
              void startPlayingVerse(list[idx + 1], continuousPlay);
            }
          }}
          onToggleLoop={() => setIsLoopingVerse((v) => !v)}
          onChangeRate={(r) => updatePreferences({ playbackRate: r })}
          onClose={handleCloseAudio}
        />
      )}
    </div>
  );
};
