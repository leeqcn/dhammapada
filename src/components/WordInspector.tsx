import React from 'react';
import { BookOpen, Check, Loader2, Plus, Volume2, X } from 'lucide-react';
import { speakPaliWordFallback } from '../lib/audioEngine.ts';
import type { VerseItem, WordAnalysis } from '../types/dhammapada.ts';

interface WordInspectorProps {
  analysis: WordAnalysis | null;
  isLoadingRemote: boolean;
  contextVerse: VerseItem | null;
  relatedVerses: VerseItem[];
  isAlreadyInDeck: boolean;
  onAddFlashcard: () => void;
  onSelectVerse: (verseNumber: number) => void;
  onOpenFullDictionary: (word: string) => void;
  onClose?: () => void;
  isDrawer?: boolean;
}

export const WordInspector: React.FC<WordInspectorProps> = ({
  analysis,
  isLoadingRemote,
  contextVerse,
  relatedVerses,
  isAlreadyInDeck,
  onAddFlashcard,
  onSelectVerse,
  onOpenFullDictionary,
  onClose,
  isDrawer = false,
}) => {
  if (!analysis) {
    return (
      <div className="flex h-full flex-col justify-between p-6 text-sm text-[var(--ink-muted)]">
        <div className="space-y-4">
          <p className="text-xs tracking-[0.12em] text-[var(--ink-muted)]">
            逐词批注与语法解析
          </p>
          <h2 className="font-scripture-zh text-lg font-medium text-[var(--ink)]">
            点击经文中任意巴利词
          </h2>
          <p className="leading-relaxed">
            选择左侧偈颂里的任意巴利词汇，即可在此查看词干还原、词根、性数格与动词变位分析、复合词与连音拆解（Sandhi），以及中英文双语释义。
          </p>
          <div className="border-t border-[var(--paper-border)] pt-4 space-y-2 text-xs leading-relaxed">
            <p className="font-medium text-[var(--ink-secondary)]">推荐试读词汇：</p>
            <p className="font-pali text-sm text-[var(--ink)]">
              Manopubbaṅgamā · dhammā · manasā · dukkhamanveti · cakkaṁva
            </p>
          </div>
        </div>
        <p className="border-t border-[var(--paper-border)] pt-4 text-xs text-[var(--ink-muted)]">
          词法模型参考 DPD（Digital Pāli Dictionary）并与 SuttaCentral 开源巴汉/巴英词典实时联查。
        </p>
      </div>
    );
  }

  const sourceLabel =
    analysis.source === 'local-lexicon'
      ? '核心精校词法库'
      : analysis.source === 'suttacentral-dict'
        ? '形态分析 · SuttaCentral 词典'
        : '形态学规则推断';

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[var(--paper-border)] px-6 py-5">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center gap-2.5">
            <h2 className="font-pali text-2xl font-semibold text-[var(--ink)] break-words">
              {analysis.surface}
            </h2>
            <button
              type="button"
              onClick={() => speakPaliWordFallback(analysis.surface)}
              title="朗读此巴利词"
              aria-label="朗读此巴利词"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--paper-border)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)]"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--ink-muted)]">
            <span>{analysis.pos}</span>
            <span aria-hidden="true">·</span>
            <span>
              词干 <span className="font-pali font-medium text-[var(--ink)]">{analysis.lemma}</span>
            </span>
            {analysis.root && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--bronze)]">{analysis.root}</span>
              </>
            )}
          </div>
        </div>
        {isDrawer && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭解析面板"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--paper-surface)] hover:text-[var(--ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
        {/* Primary Action: Save to Flashcards */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onAddFlashcard}
            disabled={isAlreadyInDeck}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              isAlreadyInDeck
                ? 'border border-[var(--pine)]/30 bg-[var(--pine-wash)] text-[var(--pine)] cursor-default'
                : 'bg-[var(--cinnabar)] text-[#FBF9F4] hover:bg-[var(--cinnabar-hover)]'
            }`}
          >
            {isAlreadyInDeck ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>已在单词卡中</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                <span>加入单词卡</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onOpenFullDictionary(analysis.lemma)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--paper-border-strong)] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>查词典</span>
          </button>
        </div>

        {/* Bilingual Gloss */}
        <section className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>释义</span>
            {isLoadingRemote && (
              <span className="inline-flex items-center gap-1 text-[var(--bronze)]">
                <Loader2 className="h-3 w-3 animate-spin" />
                联查词典中
              </span>
            )}
          </div>
          <p className="font-scripture-zh text-base leading-relaxed text-[var(--ink)]">
            {analysis.meaningZh}
          </p>
          <p className="font-pali text-sm leading-relaxed text-[var(--ink-secondary)]">
            {analysis.meaningEn}
          </p>
        </section>

        {/* Grammar Breakdown */}
        <section className="border-t border-[var(--paper-border)] pt-5 space-y-2">
          <h3 className="text-xs font-medium text-[var(--ink-muted)]">
            形态与语法位置
          </h3>
          <p className="text-sm font-medium text-[var(--ink)]">{analysis.grammar}</p>
          {analysis.grammarDetail && (
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              {analysis.grammarDetail}
            </p>
          )}
        </section>

        {/* Compound / Sandhi Decomposition */}
        {analysis.components && analysis.components.length > 0 && (
          <section className="border-t border-[var(--paper-border)] pt-5 space-y-3">
            <h3 className="text-xs font-medium text-[var(--ink-muted)]">
              复合词 / 连音拆解（Sandhi）
            </h3>
            <div className="divide-y divide-[var(--paper-border)] rounded-md border border-[var(--paper-border)] bg-[var(--paper-elevated)]">
              {analysis.components.map((part, idx) => (
                <div
                  key={`${part.part}-${idx}`}
                  className="flex items-baseline justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <span className="font-pali text-sm font-semibold text-[var(--cinnabar)] shrink-0">
                    {part.part}
                  </span>
                  <span className="text-right text-[var(--ink-secondary)]">
                    {part.glossZh}
                    <span className="ml-1.5 text-[var(--ink-muted)] font-pali">
                      ({part.glossEn})
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Doctrinal Note */}
        {analysis.doctrinalNote && (
          <section className="border-t border-[var(--paper-border)] pt-5 space-y-1.5">
            <h3 className="text-xs font-medium text-[var(--bronze)]">教义与语境说明</h3>
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              {analysis.doctrinalNote}
            </p>
          </section>
        )}

        {/* SuttaCentral Extended Dictionary Entries */}
        {((analysis.externalEntriesZh && analysis.externalEntriesZh.length > 0) ||
          (analysis.externalEntriesEn && analysis.externalEntriesEn.length > 0)) && (
          <section className="border-t border-[var(--paper-border)] pt-5 space-y-2.5">
            <h3 className="text-xs font-medium text-[var(--ink-muted)]">
              SuttaCentral 辞书详释（CPED / PTS）
            </h3>
            {analysis.externalEntriesZh?.map((entry, idx) => (
              <p
                key={`zh-${idx}`}
                className="text-xs leading-relaxed text-[var(--ink-secondary)]"
              >
                {entry}
              </p>
            ))}
            {analysis.externalEntriesEn?.slice(0, 2).map((entry, idx) => (
              <div key={`en-${idx}`} className="space-y-1 text-xs text-[var(--ink-muted)]">
                {entry.grammar && (
                  <p className="italic text-[var(--bronze)]">{entry.grammar}</p>
                )}
                {entry.definitions.slice(0, 2).map((def, dIdx) => (
                  <p key={dIdx} className="leading-relaxed">
                    {dIdx + 1}. {def}
                  </p>
                ))}
              </div>
            ))}
          </section>
        )}

        {/* Same-word Occurrences in Current Vagga */}
        {relatedVerses.length > 0 && (
          <section className="border-t border-[var(--paper-border)] pt-5 space-y-2.5">
            <h3 className="text-xs font-medium text-[var(--ink-muted)]">
              本品重现（以经解经 · {relatedVerses.length} 处）
            </h3>
            <div className="space-y-2">
              {relatedVerses.slice(0, 5).map((v) => (
                <button
                  key={v.verseNumber}
                  type="button"
                  onClick={() => onSelectVerse(v.verseNumber)}
                  className={`block w-full rounded-md border px-3 py-2 text-left transition-colors ${
                    contextVerse?.verseNumber === v.verseNumber
                      ? 'border-[var(--cinnabar)]/40 bg-[var(--cinnabar-wash)]'
                      : 'border-[var(--paper-border)] bg-[var(--paper-elevated)] hover:border-[var(--paper-border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                    <span className="font-mono-num">Dhp {v.verseNumber}</span>
                    <span>跳转对照</span>
                  </div>
                  <p className="mt-1 line-clamp-1 font-pali text-xs text-[var(--ink)]">
                    {v.segments[0]?.pali}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Footer provenance */}
      <div className="border-t border-[var(--paper-border)] px-6 py-3 text-[11px] text-[var(--ink-muted)] flex items-center justify-between">
        <span>来源：{sourceLabel}</span>
        {contextVerse && (
          <span className="font-mono-num">Dhp {contextVerse.verseNumber}</span>
        )}
      </div>
    </div>
  );
};
