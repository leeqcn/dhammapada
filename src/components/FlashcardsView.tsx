import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Plus,
  RotateCw,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext.tsx';
import { speakPaliWordFallback } from '../lib/audioEngine.ts';
import { foldPaliDiacritics } from '../lib/paliAnalyzer.ts';
import {
  getCardMasteryBucket,
  isCardDue,
  previewNextIntervalLabel,
  type MasteryBucket,
} from '../lib/sm2.ts';
import type { Flashcard, ReviewQuality } from '../types/dhammapada.ts';

interface FlashcardsViewProps {
  initialMode?: 'review' | 'manage';
  onJumpToVerse: (verseNumber: number) => void;
}

const RATINGS: {
  quality: ReviewQuality;
  label: string;
  keyHint: string;
  toneClass: string;
}[] = [
  {
    quality: 'again',
    label: '重来',
    keyHint: '1',
    toneClass:
      'border-[var(--cinnabar)]/40 text-[var(--cinnabar)] hover:bg-[var(--cinnabar-wash)]',
  },
  {
    quality: 'hard',
    label: '困难',
    keyHint: '2',
    toneClass:
      'border-[var(--bronze)]/40 text-[var(--bronze)] hover:bg-[var(--paper-surface)]',
  },
  {
    quality: 'good',
    label: '良好',
    keyHint: '3',
    toneClass:
      'border-[var(--ink)]/30 text-[var(--ink)] hover:bg-[var(--paper-surface)]',
  },
  {
    quality: 'easy',
    label: '熟练',
    keyHint: '4',
    toneClass:
      'border-[var(--pine)]/40 text-[var(--pine)] hover:bg-[var(--pine-wash)]',
  },
];

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  initialMode = 'review',
  onJumpToVerse,
}) => {
  const { profile, reviewFlashcard, addFlashcard, deleteFlashcard } = useStudy();
  const [viewMode, setViewMode] = useState<'review' | 'manage'>(initialMode);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [sessionReviewed, setSessionReviewed] = useState<number>(0);
  const [practiceAllMode, setPracticeAllMode] = useState<boolean>(false);
  const [practiceIndex, setPracticeIndex] = useState<number>(0);

  // Manage filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [bucketFilter, setBucketFilter] = useState<'all' | MasteryBucket>('all');

  // Create custom card modal
  const [showNewModal, setShowNewModal] = useState<boolean>(false);
  const [newForm, setNewForm] = useState({
    paliWord: '',
    lemma: '',
    pos: '名词',
    grammar: '',
    meaningZh: '',
    meaningEn: '',
    examplePali: '',
  });
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setViewMode(initialMode);
  }, [initialMode]);

  const dueCards = useMemo(
    () =>
      profile.flashcards
        .filter((c) => isCardDue(c))
        .sort(
          (a, b) =>
            new Date(a.nextReviewAt).getTime() - new Date(b.nextReviewAt).getTime(),
        ),
    [profile.flashcards],
  );

  const activeQueue: Flashcard[] = practiceAllMode ? profile.flashcards : dueCards;
  const currentCard: Flashcard | null = practiceAllMode
    ? activeQueue[practiceIndex % Math.max(1, activeQueue.length)] ?? null
    : dueCards[0] ?? null;

  const handleRate = useCallback(
    (quality: ReviewQuality) => {
      if (!currentCard) return;
      reviewFlashcard(currentCard.id, quality);
      setIsFlipped(false);
      setSessionReviewed((c) => c + 1);
      if (practiceAllMode) {
        setPracticeIndex((i) => i + 1);
      }
    },
    [currentCard, reviewFlashcard, practiceAllMode],
  );

  // Keyboard shortcuts during review (Space = flip, 1-4 = rate, A = pronounce)
  useEffect(() => {
    if (viewMode !== 'review' || !currentCard || showNewModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (e.key.toLowerCase() === 'a') {
        speakPaliWordFallback(currentCard.paliWord);
      } else if (isFlipped) {
        if (e.key === '1') handleRate('again');
        else if (e.key === '2') handleRate('hard');
        else if (e.key === '3') handleRate('good');
        else if (e.key === '4') handleRate('easy');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, currentCard, isFlipped, handleRate, showNewModal]);

  const filteredManageCards = useMemo(() => {
    const q = searchTerm.trim();
    const foldedQ = foldPaliDiacritics(q);
    return profile.flashcards.filter((c) => {
      if (bucketFilter !== 'all' && getCardMasteryBucket(c) !== bucketFilter) {
        return false;
      }
      if (!q) return true;
      return (
        foldPaliDiacritics(c.paliWord).includes(foldedQ) ||
        foldPaliDiacritics(c.lemma).includes(foldedQ) ||
        c.meaningZh.includes(q) ||
        c.meaningEn.toLowerCase().includes(q.toLowerCase())
      );
    });
  }, [profile.flashcards, searchTerm, bucketFilter]);

  const bucketStats = useMemo(() => {
    let n = 0;
    let l = 0;
    let m = 0;
    for (const c of profile.flashcards) {
      const b = getCardMasteryBucket(c);
      if (b === 'new') n += 1;
      else if (b === 'learning') l += 1;
      else m += 1;
    }
    return { newCount: n, learningCount: l, masteredCount: m };
  }, [profile.flashcards]);

  const handleCreateCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.paliWord.trim() || !newForm.meaningZh.trim()) {
      setFormError('请至少填写巴利词汇与中文释义。');
      return;
    }
    const res = addFlashcard({
      paliWord: newForm.paliWord.trim(),
      lemma: (newForm.lemma.trim() || newForm.paliWord.trim()).toLowerCase(),
      pos: newForm.pos.trim() || '名词',
      grammar: newForm.grammar.trim() || '自定义词条',
      meaningZh: newForm.meaningZh.trim(),
      meaningEn: newForm.meaningEn.trim() || '—',
      examplePali: newForm.examplePali.trim() || undefined,
    });
    if (!res.added) {
      setFormError('词卡本中已存在相同词干。');
      return;
    }
    setNewForm({
      paliWord: '',
      lemma: '',
      pos: '名词',
      grammar: '',
      meaningZh: '',
      meaningEn: '',
      examplePali: '',
    });
    setFormError(null);
    setShowNewModal(false);
  };

  return (
    <div className="mx-auto max-w-[1040px] px-5 py-10 sm:px-8 space-y-8">
      {/* Header & Mode Switch */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--paper-border)] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs tracking-[0.12em] text-[var(--ink-muted)]">
            SM-2 间隔重复记忆系统
          </p>
          <h1 className="font-scripture-zh text-3xl font-semibold text-[var(--ink)]">
            巴利语单词卡片
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)] font-mono-num">
            <span>总词卡 {profile.flashcards.length}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[var(--cinnabar)]">今日待复习 {dueCards.length}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[var(--pine)]">已掌握 {bucketStats.masteredCount}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center rounded-md bg-[var(--paper-surface)] p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('review')}
              className={`rounded px-3 py-1.5 font-medium whitespace-nowrap transition-colors ${
                viewMode === 'review'
                  ? 'bg-[var(--paper-elevated)] text-[var(--ink)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              间隔复习
            </button>
            <button
              type="button"
              onClick={() => setViewMode('manage')}
              className={`rounded px-3 py-1.5 font-medium whitespace-nowrap transition-colors ${
                viewMode === 'manage'
                  ? 'bg-[var(--paper-elevated)] text-[var(--ink)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              管理全部词卡
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--paper-border-strong)] bg-[var(--paper-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--ink)] whitespace-nowrap hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>新建词卡</span>
          </button>
        </div>
      </header>

      {/* Review Mode */}
      {viewMode === 'review' && (
        <section className="mx-auto max-w-[680px] space-y-6">
          {!currentCard ? (
            <div className="rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-10 text-center space-y-4">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[var(--pine)]" />
              <h2 className="font-scripture-zh text-2xl font-semibold text-[var(--ink)]">
                今日复习队列已清空
              </h2>
              <p className="text-sm text-[var(--ink-secondary)]">
                本轮已完成 <span className="font-mono-num font-medium">{sessionReviewed}</span> 次巩固记忆。保持每日精读并在经文中随时收录生词，艾宾浩斯复习计划会自动提醒。
              </p>
              {profile.flashcards.length > 0 && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPracticeAllMode(true);
                      setPracticeIndex(0);
                      setIsFlipped(false);
                    }}
                    className="rounded-md border border-[var(--paper-border-strong)] bg-[var(--paper-bg)] px-5 py-2.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)]"
                  >
                    额外自由练习全部 {profile.flashcards.length} 张词卡
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                <span>
                  {practiceAllMode
                    ? `自由练习模式 · 第 ${(practiceIndex % activeQueue.length) + 1} / ${activeQueue.length} 张`
                    : `待复习剩余 ${dueCards.length} 张 · 本轮已复习 ${sessionReviewed} 次`}
                </span>
                {practiceAllMode && (
                  <button
                    type="button"
                    onClick={() => setPracticeAllMode(false)}
                    className="text-[var(--cinnabar)] hover:underline"
                  >
                    退出自由练习
                  </button>
                )}
              </div>

              {/* 3D Flip Card Stage */}
              <div className="perspective-1000">
                <div
                  onClick={() => setIsFlipped((f) => !f)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setIsFlipped((f) => !f);
                  }}
                  className={`relative min-h-[340px] w-full cursor-pointer transition-transform duration-300 preserve-3d ${
                    isFlipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Card Front */}
                  <div className="absolute inset-0 flex flex-col justify-between rounded-lg border border-[var(--paper-border-strong)] bg-[var(--paper-elevated)] p-8 backface-hidden">
                    <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                      <span>{currentCard.pos}</span>
                      {currentCard.exampleVerseNumber && (
                        <span className="font-mono-num">
                          出处 Dhp {currentCard.exampleVerseNumber}
                        </span>
                      )}
                    </div>

                    <div className="my-auto py-6 text-center space-y-4">
                      <p className="font-pali text-4xl sm:text-5xl font-semibold text-[var(--ink)] break-words">
                        {currentCard.paliWord}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakPaliWordFallback(currentCard.paliWord);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[var(--paper-border)] bg-[var(--paper-bg)] px-3.5 py-1.5 text-xs text-[var(--ink-secondary)] hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>听巴利发音 (A)</span>
                      </button>
                      {currentCard.examplePali && (
                        <p className="mx-auto max-w-md pt-2 font-pali text-sm italic text-[var(--ink-muted)]">
                          “{currentCard.examplePali}”
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-center gap-1.5 text-xs text-[var(--ink-muted)]">
                      <RotateCw className="h-3.5 w-3.5" />
                      <span>点击卡片或按空格键查看词法与释义</span>
                    </div>
                  </div>

                  {/* Card Back */}
                  <div className="absolute inset-0 flex flex-col justify-between rounded-lg border border-[var(--paper-border-strong)] bg-[var(--paper-elevated)] p-8 backface-hidden rotate-y-180 overflow-y-auto">
                    <div className="flex items-center justify-between border-b border-[var(--paper-border)] pb-3">
                      <div>
                        <span className="font-pali text-xl font-semibold text-[var(--ink)]">
                          {currentCard.paliWord}
                        </span>
                        <span className="ml-2.5 text-xs text-[var(--ink-muted)]">
                          词干 {currentCard.lemma}
                          {currentCard.root ? ` · ${currentCard.root}` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakPaliWordFallback(currentCard.paliWord);
                        }}
                        aria-label="朗读词汇"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--paper-border)] text-[var(--ink-secondary)] hover:border-[var(--cinnabar)]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="py-4 space-y-4">
                      <div>
                        <p className="font-scripture-zh text-2xl font-medium text-[var(--ink)]">
                          {currentCard.meaningZh}
                        </p>
                        <p className="mt-1 font-pali text-sm text-[var(--ink-secondary)]">
                          {currentCard.meaningEn}
                        </p>
                      </div>

                      <div className="text-xs text-[var(--ink-secondary)] space-y-1">
                        <p>
                          <span className="text-[var(--ink-muted)]">语法形态：</span>
                          {currentCard.pos} · {currentCard.grammar}
                        </p>
                        {currentCard.componentsSummary && (
                          <p>
                            <span className="text-[var(--ink-muted)]">复合拆解：</span>
                            <span className="font-pali text-[var(--bronze)]">
                              {currentCard.componentsSummary}
                            </span>
                          </p>
                        )}
                      </div>

                      {currentCard.examplePali && (
                        <div className="rounded-md border border-[var(--paper-border)] bg-[var(--paper-bg)] p-3 text-xs space-y-1">
                          <p className="font-pali text-[var(--ink)]">
                            {currentCard.examplePali}
                          </p>
                          {currentCard.exampleZh && (
                            <p className="font-scripture-zh text-[var(--ink-secondary)]">
                              {currentCard.exampleZh}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {currentCard.exampleVerseNumber && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onJumpToVerse(currentCard.exampleVerseNumber!);
                          }}
                          className="inline-flex items-center gap-1 text-xs text-[var(--cinnabar)] hover:underline"
                        >
                          <span>回看原偈 Dhp {currentCard.exampleVerseNumber}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Rating Buttons */}
              {!isFlipped ? (
                <button
                  type="button"
                  onClick={() => setIsFlipped(true)}
                  className="w-full rounded-md bg-[var(--ink)] py-3 text-sm font-medium text-[#FBF9F4] transition-colors hover:bg-[var(--ink-secondary)]"
                >
                  显示答案（空格键）
                </button>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {RATINGS.map((r) => (
                    <button
                      key={r.quality}
                      type="button"
                      onClick={() => handleRate(r.quality)}
                      className={`flex flex-col items-center rounded-md border bg-[var(--paper-elevated)] px-3 py-3 transition-colors ${r.toneClass}`}
                    >
                      <span className="text-sm font-semibold">
                        {r.label}
                        <span className="ml-1 font-mono-num text-[11px] opacity-60">
                          [{r.keyHint}]
                        </span>
                      </span>
                      <span className="mt-1 font-mono-num text-[11px] opacity-80">
                        {previewNextIntervalLabel(currentCard, r.quality)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Manage All Cards Mode */}
      {viewMode === 'manage' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="检索生词本中的巴利词或释义…"
                className="w-full rounded-md border border-[var(--paper-border)] bg-[var(--paper-elevated)] py-2 pl-9 pr-4 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--cinnabar)] focus:outline-none"
              />
            </div>

            <div className="inline-flex items-center rounded-md bg-[var(--paper-surface)] p-1 text-xs">
              {(
                [
                  ['all', `全部 (${profile.flashcards.length})`],
                  ['new', `新词 (${bucketStats.newCount})`],
                  ['learning', `学习中 (${bucketStats.learningCount})`],
                  ['mastered', `已掌握 (${bucketStats.masteredCount})`],
                ] as const
              ).map(([b, label]) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBucketFilter(b)}
                  className={`rounded px-2.5 py-1 font-medium whitespace-nowrap transition-colors ${
                    bucketFilter === b
                      ? 'bg-[var(--paper-elevated)] text-[var(--ink)] shadow-xs'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredManageCards.length === 0 ? (
            <div className="rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-10 text-center text-sm text-[var(--ink-muted)]">
              暂无匹配的单词卡片。您可以在阅读经文时点击任意巴利词汇一键收录。
            </div>
          ) : (
            <div className="divide-y divide-[var(--paper-border)] rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)]">
              {filteredManageCards.map((card) => {
                const bucket = getCardMasteryBucket(card);
                const statusText =
                  bucket === 'mastered'
                    ? '已掌握'
                    : bucket === 'learning'
                      ? `复习间隔 ${card.intervalDays} 天`
                      : '新收录';

                return (
                  <div
                    key={card.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className="font-pali text-lg font-semibold text-[var(--ink)]">
                          {card.paliWord}
                        </span>
                        <span className="text-xs text-[var(--ink-muted)]">
                          {card.pos} · {card.grammar}
                        </span>
                        <span
                          className={`text-xs ${
                            bucket === 'mastered'
                              ? 'text-[var(--pine)]'
                              : bucket === 'learning'
                                ? 'text-[var(--bronze)]'
                                : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          · {statusText}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--ink-secondary)]">
                        {card.meaningZh}
                        <span className="ml-2 font-pali text-xs text-[var(--ink-muted)]">
                          {card.meaningEn}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => speakPaliWordFallback(card.paliWord)}
                        aria-label="朗读"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--paper-border)] text-[var(--ink-secondary)] hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      {card.exampleVerseNumber && (
                        <button
                          type="button"
                          onClick={() => onJumpToVerse(card.exampleVerseNumber!)}
                          className="font-mono-num rounded-md border border-[var(--paper-border)] px-2.5 py-1.5 text-xs text-[var(--ink-secondary)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                        >
                          Dhp {card.exampleVerseNumber}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteFlashcard(card.id)}
                        aria-label="删除卡片"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--cinnabar-wash)] hover:text-[var(--cinnabar)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* New Custom Card Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-md rounded-lg border border-[var(--paper-border-strong)] bg-[var(--paper-bg)] p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--paper-border)] pb-3">
              <h2 className="font-scripture-zh text-lg font-semibold text-[var(--ink)]">
                新建巴利语单词卡
              </h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                aria-label="关闭弹窗"
                className="text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCard} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[var(--ink-secondary)]">巴利原词 *</span>
                  <input
                    type="text"
                    required
                    value={newForm.paliWord}
                    onChange={(e) => setNewForm({ ...newForm, paliWord: e.target.value })}
                    placeholder="例如：mettā"
                    className="w-full rounded border border-[var(--paper-border)] bg-[var(--paper-elevated)] px-3 py-2 font-pali text-sm text-[var(--ink)] focus:border-[var(--cinnabar)] focus:outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--ink-secondary)]">词干 (Lemma)</span>
                  <input
                    type="text"
                    value={newForm.lemma}
                    onChange={(e) => setNewForm({ ...newForm, lemma: e.target.value })}
                    placeholder="默认同原词"
                    className="w-full rounded border border-[var(--paper-border)] bg-[var(--paper-elevated)] px-3 py-2 font-pali text-sm text-[var(--ink)] focus:border-[var(--cinnabar)] focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[var(--ink-secondary)]">词性</span>
                  <input
                    type="text"
                    value={newForm.pos}
                    onChange={(e) => setNewForm({ ...newForm, pos: e.target.value })}
                    className="w-full rounded border border-[var(--paper-border)] bg-[var(--paper-elevated)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--cinnabar)] focus:outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--ink-secondary)]">语法标注</span>
                  <input
                    type="text"
                    value={newForm.grammar}
                    onChange={(e) => setNewForm({ ...newForm, grammar: e.target.value })}
                    placeholder="阴性 · 单数 · 主格"
                    className="w-full rounded border border-[var(--paper-border)] bg-[var(--paper-elevated)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--cinnabar)] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[var(--ink-secondary)]">中文释义 *</span>
                <input
                  type="text"
                  required
                  value={newForm.meaningZh}
                  onChange={(e) => setNewForm({ ...newForm, meaningZh: e.target.value })}
                  placeholder="慈心、无量慈爱"
                  className="w-full rounded border border-[var(--paper-border)] bg-[var(--paper-elevated)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--cinnabar)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[var(--ink-secondary)]">英文释义</span>
                <input
                  type="text"
                  value={newForm.meaningEn}
                  onChange={(e) => setNewForm({ ...newForm, meaningEn: e.target.value })}
                  placeholder="loving-kindness, goodwill"
                  className="w-full rounded border border-[var(--paper-border)] bg-[var(--paper-elevated)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--cinnabar)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[var(--ink-secondary)]">例句（可选）</span>
                <input
                  type="text"
                  value={newForm.examplePali}
                  onChange={(e) => setNewForm({ ...newForm, examplePali: e.target.value })}
                  placeholder="Mettāvihārī yo bhikkhu..."
                  className="w-full rounded border border-[var(--paper-border)] bg-[var(--paper-elevated)] px-3 py-2 font-pali text-xs text-[var(--ink)] focus:border-[var(--cinnabar)] focus:outline-none"
                />
              </label>

              {formError && <p className="text-[var(--cinnabar)]">{formError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="rounded-md border border-[var(--paper-border)] px-4 py-2 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-[var(--cinnabar)] px-4 py-2 text-xs font-medium text-[#FBF9F4] hover:bg-[var(--cinnabar-hover)]"
                >
                  保存词卡
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
