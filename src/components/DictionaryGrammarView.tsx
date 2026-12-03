import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Loader2,
  Plus,
  Search,
  Volume2,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext.tsx';
import {
  NOUN_DECLENSION_TABLE,
  PALI_DIACRITICS,
  PRONUNCIATION_GUIDE,
  SANDHI_RULES,
  VERB_CONJUGATION_TABLE,
} from '../data/paliGrammarGuide.ts';
import { PALI_CORE_LEXICON } from '../data/paliLexicon.ts';
import { speakPaliWordFallback } from '../lib/audioEngine.ts';
import {
  analyzePaliWordLocal,
  enrichWordWithRemoteDictionary,
  foldPaliDiacritics,
  normalizePaliWord,
} from '../lib/paliAnalyzer.ts';
import type { WordAnalysis } from '../types/dhammapada.ts';

interface DictionaryGrammarViewProps {
  initialWord: string | null;
  onClearInitialWord: () => void;
  onJumpToVerse: (verseNumber: number) => void;
}

type GrammarTab = 'pronunciation' | 'declension' | 'conjugation' | 'sandhi';

const FEATURED_TERMS = [
  'manopubbaṅgamā',
  'dhamma',
  'appamādo',
  'nibbānaṁ',
  'saṅkhārā',
  'averena',
  'sacittapariyodapanaṁ',
  'paññā',
];

export const DictionaryGrammarView: React.FC<DictionaryGrammarViewProps> = ({
  initialWord,
  onClearInitialWord,
  onJumpToVerse,
}) => {
  const { profile, addFlashcard } = useStudy();
  const [query, setQuery] = useState<string>(initialWord || '');
  const [analysis, setAnalysis] = useState<WordAnalysis | null>(null);
  const [isLookingUp, setIsLookingUp] = useState<boolean>(false);
  const [activeGrammarTab, setActiveGrammarTab] =
    useState<GrammarTab>('pronunciation');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const runLookup = useCallback(async (rawTerm: string) => {
    const clean = rawTerm.trim();
    if (!clean) {
      setAnalysis(null);
      return;
    }
    const local = analyzePaliWordLocal(clean);
    setAnalysis(local);
    setIsLookingUp(true);
    const enriched = await enrichWordWithRemoteDictionary(local);
    setAnalysis((cur) => (cur?.normalized === local.normalized ? enriched : cur));
    setIsLookingUp(false);
  }, []);

  useEffect(() => {
    if (initialWord) {
      setQuery(initialWord);
      void runLookup(initialWord);
      onClearInitialWord();
    }
  }, [initialWord, onClearInitialWord, runLookup]);

  const matchingCoreSuggestions = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    const folded = foldPaliDiacritics(q);
    return Object.entries(PALI_CORE_LEXICON)
      .filter(
        ([k, entry]) =>
          foldPaliDiacritics(k).includes(folded) ||
          foldPaliDiacritics(entry.lemma).includes(folded) ||
          entry.meaningZh.includes(q),
      )
      .slice(0, 8);
  }, [query]);

  const isInDeck = useMemo(() => {
    if (!analysis) return false;
    const norm = normalizePaliWord(analysis.lemma);
    return profile.flashcards.some((c) => normalizePaliWord(c.lemma) === norm);
  }, [analysis, profile.flashcards]);

  const handleSaveToDeck = () => {
    if (!analysis) return;
    const res = addFlashcard({
      paliWord: analysis.surface,
      lemma: analysis.lemma,
      root: analysis.root,
      pos: analysis.pos,
      grammar: analysis.grammar,
      meaningZh: analysis.meaningZh,
      meaningEn: analysis.meaningEn,
      componentsSummary: analysis.components
        ?.map((c) => `${c.part}（${c.glossZh}）`)
        .join(' + '),
    });
    setSaveNotice(res.added ? `已收录「${analysis.surface}」至单词卡` : '该词干已在单词卡中');
    window.setTimeout(() => setSaveNotice(null), 2200);
  };

  return (
    <div className="mx-auto max-w-[1160px] px-5 py-10 sm:px-8 space-y-12">
      {/* Page Header */}
      <header className="max-w-2xl space-y-2">
        <p className="text-xs tracking-[0.12em] text-[var(--ink-muted)]">
          巴利语辞典与形态参考
        </p>
        <h1 className="font-scripture-zh text-3xl font-semibold text-[var(--ink)]">
          词典查询与巴利核心语法
        </h1>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          支持输入巴利原文或无变音符号拼音检索词干、格位变格与连音拆解，并实时联查 SuttaCentral 开源巴汉（CPED）与巴英辞典。
        </p>
      </header>

      {/* Search & Result Workspace */}
      <section className="rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-6 sm:p-8 space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runLookup(query);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="输入巴利词汇（如 manopubbaṅgamā、dukkha、appamādo 或中文词义）"
              className="w-full rounded-md border border-[var(--paper-border-strong)] bg-[var(--paper-bg)] py-2.5 pl-10 pr-4 font-pali text-base text-[var(--ink)] placeholder:font-sans placeholder:text-sm placeholder:text-[var(--ink-muted)] focus:border-[var(--cinnabar)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-md bg-[var(--cinnabar)] px-6 py-2.5 text-sm font-medium text-[#FBF9F4] whitespace-nowrap transition-colors hover:bg-[var(--cinnabar-hover)]"
          >
            查询解析
          </button>
        </form>

        {/* Pali Diacritic Keyboard */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--ink-muted)]">巴利变音字符：</span>
          {PALI_DIACRITICS.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setQuery((prev) => prev + ch)}
              className="font-pali inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--paper-border)] bg-[var(--paper-bg)] text-sm text-[var(--ink)] transition-colors hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)]"
            >
              {ch}
            </button>
          ))}
        </div>

        {/* Instant Local Lexicon Matches while typing */}
        {matchingCoreSuggestions.length > 0 && !analysis && (
          <div className="border-t border-[var(--paper-border)] pt-4 space-y-2">
            <p className="text-xs text-[var(--ink-muted)]">核心词法库匹配：</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {matchingCoreSuggestions.map(([key, entry]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setQuery(key);
                    void runLookup(key);
                  }}
                  className="flex items-baseline justify-between gap-3 rounded-md border border-[var(--paper-border)] bg-[var(--paper-bg)] px-3.5 py-2.5 text-left transition-colors hover:border-[var(--cinnabar)]"
                >
                  <span className="font-pali text-sm font-semibold text-[var(--ink)]">
                    {key}
                  </span>
                  <span className="truncate text-xs text-[var(--ink-secondary)]">
                    {entry.meaningZh}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Featured Terms when empty */}
        {!query && !analysis && (
          <div className="border-t border-[var(--paper-border)] pt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[var(--ink-muted)]">经典高频词试查：</span>
            {FEATURED_TERMS.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setQuery(term);
                  void runLookup(term);
                }}
                className="font-pali rounded-md border border-[var(--paper-border)] bg-[var(--paper-bg)] px-2.5 py-1 text-sm text-[var(--ink-secondary)] transition-colors hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)]"
              >
                {term}
              </button>
            ))}
          </div>
        )}

        {/* Lookup Result Detail */}
        {analysis && (
          <div className="border-t border-[var(--paper-border)] pt-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <h2 className="font-pali text-3xl font-semibold text-[var(--ink)]">
                    {analysis.surface}
                  </h2>
                  <button
                    type="button"
                    onClick={() => speakPaliWordFallback(analysis.surface)}
                    aria-label="朗读词汇"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--paper-border)] text-[var(--ink-secondary)] hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)]"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  {isLookingUp && (
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--bronze)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      联查 SuttaCentral 词典中
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--ink-muted)]">
                  {analysis.pos} · 词干{' '}
                  <span className="font-pali font-medium text-[var(--ink)]">
                    {analysis.lemma}
                  </span>
                  {analysis.root ? ` · ${analysis.root}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-3">
                {saveNotice && (
                  <span className="text-xs text-[var(--pine)]">{saveNotice}</span>
                )}
                <button
                  type="button"
                  onClick={handleSaveToDeck}
                  disabled={isInDeck}
                  className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                    isInDeck
                      ? 'border border-[var(--pine)]/30 bg-[var(--pine-wash)] text-[var(--pine)]'
                      : 'bg-[var(--cinnabar)] text-[#FBF9F4] hover:bg-[var(--cinnabar-hover)]'
                  }`}
                >
                  {isInDeck ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  <span>{isInDeck ? '已在单词卡中' : '加入单词卡'}</span>
                </button>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-[var(--ink-muted)]">中英文核心释义</p>
                  <p className="mt-1 font-scripture-zh text-lg text-[var(--ink)]">
                    {analysis.meaningZh}
                  </p>
                  <p className="mt-0.5 font-pali text-sm text-[var(--ink-secondary)]">
                    {analysis.meaningEn}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[var(--ink-muted)]">语法形态判断</p>
                  <p className="mt-1 text-sm font-medium text-[var(--ink)]">
                    {analysis.grammar}
                  </p>
                  {analysis.grammarDetail && (
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {analysis.grammarDetail}
                    </p>
                  )}
                </div>

                {analysis.doctrinalNote && (
                  <div>
                    <p className="text-xs text-[var(--bronze)]">教义注记</p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {analysis.doctrinalNote}
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                {analysis.components && analysis.components.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-[var(--ink-muted)]">复合词 / 连音结构拆解</p>
                    <div className="divide-y divide-[var(--paper-border)] rounded-md border border-[var(--paper-border)] bg-[var(--paper-bg)]">
                      {analysis.components.map((c, idx) => (
                        <div
                          key={idx}
                          className="flex items-baseline justify-between gap-3 px-3.5 py-2 text-xs"
                        >
                          <span className="font-pali text-sm font-semibold text-[var(--cinnabar)]">
                            {c.part}
                          </span>
                          <span className="text-[var(--ink-secondary)]">
                            {c.glossZh} ({c.glossEn})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {analysis.externalEntriesZh && analysis.externalEntriesZh.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs text-[var(--ink-muted)]">
                      巴汉词典详释（CPED via SuttaCentral）
                    </p>
                    {analysis.externalEntriesZh.map((line, i) => (
                      <p key={i} className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {line}
                      </p>
                    ))}
                  </div>
                )}

                {analysis.externalEntriesEn && analysis.externalEntriesEn.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs text-[var(--ink-muted)]">
                      巴英辞典详释（NCPE / PTS）
                    </p>
                    {analysis.externalEntriesEn.slice(0, 2).map((entry, idx) => (
                      <div key={idx} className="text-xs text-[var(--ink-secondary)] space-y-0.5">
                        {entry.grammar && (
                          <p className="italic text-[var(--bronze)]">{entry.grammar}</p>
                        )}
                        {entry.definitions.slice(0, 3).map((d, j) => (
                          <p key={j} className="leading-relaxed">
                            {j + 1}. {d}
                          </p>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Structured Pāli Grammar Reference */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--paper-border)] pb-4">
          <h2 className="font-scripture-zh text-2xl font-semibold text-[var(--ink)]">
            巴利语核心语法速查手册
          </h2>
          <div className="inline-flex items-center rounded-md bg-[var(--paper-surface)] p-1 text-xs">
            {(
              [
                ['pronunciation', '发音指南'],
                ['declension', '名词八格'],
                ['conjugation', '动词变位'],
                ['sandhi', '连音规律'],
              ] as const
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveGrammarTab(tab)}
                className={`rounded px-3 py-1.5 font-medium whitespace-nowrap transition-colors ${
                  activeGrammarTab === tab
                    ? 'bg-[var(--paper-elevated)] text-[var(--ink)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Pronunciation Tab */}
        {activeGrammarTab === 'pronunciation' && (
          <div className="grid gap-4 md:grid-cols-2">
            {PRONUNCIATION_GUIDE.map((item) => (
              <div
                key={item.symbol}
                className="rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)] p-5 space-y-2"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-pali text-xl font-semibold text-[var(--cinnabar)]">
                    {item.symbol}
                  </span>
                  <span className="text-xs text-[var(--ink-muted)]">{item.category}</span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {item.guideZh}
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-[var(--paper-border)] text-xs">
                  <span className="font-pali text-[var(--ink)]">{item.example}</span>
                  <button
                    type="button"
                    onClick={() =>
                      speakPaliWordFallback(item.example.split('（')[0].trim())
                    }
                    className="inline-flex items-center gap-1 text-[var(--bronze)] hover:text-[var(--cinnabar)]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>试听</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Noun Declension Table */}
        {activeGrammarTab === 'declension' && (
          <div className="overflow-x-auto rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)]">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--paper-border)] bg-[var(--paper-surface)]/70 text-[var(--ink-secondary)]">
                  <th className="px-4 py-3 font-medium">格位（单数 / 复数）</th>
                  <th className="px-4 py-3 font-medium">核心句法功能</th>
                  <th className="px-4 py-3 font-medium font-pali">阳性 -a (dhamma)</th>
                  <th className="px-4 py-3 font-medium font-pali">中性 -a (citta)</th>
                  <th className="px-4 py-3 font-medium font-pali">阴性 -ā (kaññā)</th>
                  <th className="px-4 py-3 font-medium font-pali">阳性 -u (bhikkhu)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--paper-border)]">
                {NOUN_DECLENSION_TABLE.map((row) => (
                  <tr key={row.caseNameEn} className="hover:bg-[var(--paper-bg)]/70">
                    <td className="px-4 py-3 font-medium text-[var(--ink)] whitespace-nowrap">
                      {row.caseNameZh}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">
                      {row.functionZh}
                    </td>
                    <td className="px-4 py-3 font-pali text-[var(--ink)]">{row.mascA}</td>
                    <td className="px-4 py-3 font-pali text-[var(--ink)]">{row.neutA}</td>
                    <td className="px-4 py-3 font-pali text-[var(--ink)]">{row.femAA}</td>
                    <td className="px-4 py-3 font-pali text-[var(--ink)]">{row.mascU}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Verb Conjugation Table */}
        {activeGrammarTab === 'conjugation' && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              以第一类常见动词 <span className="font-pali font-semibold text-[var(--ink)]">bhāsati</span>（说，词根 √bhās）为例。法句经中最常出现的是“陈述现在时（描述因果法则）”与“祈愿语气 Optative（应当……，表教诫）”。
            </p>
            <div className="overflow-x-auto rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)]">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--paper-border)] bg-[var(--paper-surface)]/70 text-[var(--ink-secondary)]">
                    <th className="px-4 py-3 font-medium">人称</th>
                    <th className="px-4 py-3 font-medium">现在时 · 单数</th>
                    <th className="px-4 py-3 font-medium">现在时 · 复数</th>
                    <th className="px-4 py-3 font-medium">祈愿语气（应当）</th>
                    <th className="px-4 py-3 font-medium">祈使语气（命令/祝愿）</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--paper-border)]">
                  {VERB_CONJUGATION_TABLE.map((row) => (
                    <tr key={row.personZh} className="hover:bg-[var(--paper-bg)]/70">
                      <td className="px-4 py-3 font-medium text-[var(--ink)] whitespace-nowrap">
                        {row.personZh}
                      </td>
                      <td className="px-4 py-3 font-pali text-[var(--ink)]">{row.presentSg}</td>
                      <td className="px-4 py-3 font-pali text-[var(--ink)]">{row.presentPl}</td>
                      <td className="px-4 py-3 font-pali text-[var(--ink)]">{row.optativeSg}</td>
                      <td className="px-4 py-3 font-pali text-[var(--ink)]">{row.imperativeSg}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Sandhi Rules */}
        {activeGrammarTab === 'sandhi' && (
          <div className="divide-y divide-[var(--paper-border)] rounded-lg border border-[var(--paper-border)] bg-[var(--paper-elevated)]">
            {SANDHI_RULES.map((rule) => {
              const verseNum = Number(rule.verseRef.match(/\d+/)?.[0] || 1);
              return (
                <div
                  key={rule.title}
                  className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <h3 className="text-sm font-semibold text-[var(--ink)]">
                        {rule.title}
                      </h3>
                      <span className="font-mono-num text-xs text-[var(--bronze)]">
                        {rule.pattern}
                      </span>
                    </div>
                    <p className="font-pali text-base text-[var(--cinnabar)]">
                      {rule.dhpExample}
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {rule.explanationZh}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToVerse(verseNum)}
                    className="inline-flex items-center gap-1 self-start rounded-md border border-[var(--paper-border)] px-3 py-1.5 text-xs text-[var(--ink-secondary)] whitespace-nowrap hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)]"
                  >
                    <span>{rule.verseRef}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
