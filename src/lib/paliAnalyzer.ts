import { PALI_CORE_LEXICON } from '../data/paliLexicon.ts';
import type { PaliComponentPart, WordAnalysis } from '../types/dhammapada.ts';

export interface PaliToken {
  text: string;
  isWord: boolean;
  normalized: string;
}

/**
 * Normalize Pāli word for lexicon lookup: lowercase, unify niggahīta ṃ -> ṁ,
 * strip leading/trailing quote marks.
 */
export function normalizePaliWord(word: string): string {
  return word
    .toLowerCase()
    .replace(/ṃ/g, 'ṁ')
    .replace(/[“”"'‘’`.,;:!?()—–…]/g, '')
    .trim();
}

/**
 * Fold Pāli diacritics to plain ASCII for diacritic-insensitive search
 * (e.g., "manopubbangama" matches "Manopubbaṅgamā").
 */
export function foldPaliDiacritics(input: string): string {
  return input
    .toLowerCase()
    .replace(/[ā]/g, 'a')
    .replace(/[ī]/g, 'i')
    .replace(/[ū]/g, 'u')
    .replace(/[ṅñṇ]/g, 'n')
    .replace(/[ṭ]/g, 't')
    .replace(/[ḍ]/g, 'd')
    .replace(/[ḷ]/g, 'l')
    .replace(/[ṁṃ]/g, 'm');
}

/**
 * Split a Pāli verse line into interactive word tokens and non-word punctuation/whitespace.
 */
export function tokenizePaliLine(line: string): PaliToken[] {
  const regex = /([\p{L}]+|[^\p{L}]+)/gu;
  const tokens: PaliToken[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    const text = match[0];
    const isWord = /^[\p{L}]+$/u.test(text);
    tokens.push({
      text,
      isWord,
      normalized: isWord ? normalizePaliWord(text) : '',
    });
  }
  return tokens;
}

interface SuffixRule {
  suffix: string;
  stemReplace: string;
  pos: string;
  grammar: string;
  detail: string;
}

/**
 * Ordered Pāli morphological suffix heuristics (longest suffixes first)
 * for dynamic inflection analysis on any of the 423 verses.
 */
const MORPHOLOGY_RULES: SuffixRule[] = [
  {
    suffix: 'esu',
    stemReplace: 'a',
    pos: '名词 / 形容词',
    grammar: '阳性/中性 · 复数 · 位格（Loc. Pl.）',
    detail: '-esu 为 -a 词干名词复数位格，常译为“在诸……之中”。',
  },
  {
    suffix: 'ehi',
    stemReplace: 'a',
    pos: '名词 / 形容词',
    grammar: '阳性/中性 · 复数 · 工具格/从格',
    detail: '-ehi 常见于复数工具格（以诸……）或从格（离于诸……）。',
  },
  {
    suffix: 'ebhi',
    stemReplace: 'a',
    pos: '名词 / 形容词',
    grammar: '阳性/中性 · 复数 · 工具格/从格（古偈体）',
    detail: '偈颂古体复数工具格/从格词尾。',
  },
  {
    suffix: 'ānaṁ',
    stemReplace: 'a',
    pos: '名词 / 形容词',
    grammar: '复数 · 属格/与格（Gen./Dat. Pl.）',
    detail: '-ānaṁ 表示“诸……的”或“对于诸……”。',
  },
  {
    suffix: 'asmiṁ',
    stemReplace: 'a',
    pos: '名词',
    grammar: '阳性/中性 · 单数 · 位格（Loc. Sg.）',
    detail: '表示位置或范围：“在……之中”。',
  },
  {
    suffix: 'amhi',
    stemReplace: 'a',
    pos: '名词',
    grammar: '阳性/中性 · 单数 · 位格（Loc. Sg.）',
    detail: '-amhi 为单数位格常见变体。',
  },
  {
    suffix: 'asmā',
    stemReplace: 'a',
    pos: '名词',
    grammar: '阳性/中性 · 单数 · 从格（Abl. Sg.）',
    detail: '表示来源、原因或分离：“从……、由于……”。',
  },
  {
    suffix: 'amhā',
    stemReplace: 'a',
    pos: '名词',
    grammar: '阳性/中性 · 单数 · 从格（Abl. Sg.）',
    detail: '-amhā 为单数从格变体。',
  },
  {
    suffix: 'assa',
    stemReplace: 'a',
    pos: '名词 / 形容词',
    grammar: '阳性/中性 · 单数 · 属格/与格',
    detail: '-assa 表示所属（……的）或对象（对于……）。',
  },
  {
    suffix: 'ena',
    stemReplace: 'a',
    pos: '名词 / 形容词',
    grammar: '阳性/中性 · 单数 · 工具格（Inst. Sg.）',
    detail: '-ena 表示手段、方式或施事者：“以……、借由……”。',
  },
  {
    suffix: 'āya',
    stemReplace: 'a',
    pos: '名词',
    grammar: '单数 · 与格（阳性/中性）或工具/属/位格（阴性）',
    detail: '阳性/中性表目的“为了……”；阴性 -ā 词干可表工具、属格或位格。',
  },
  {
    suffix: 'āni',
    stemReplace: 'a',
    pos: '名词',
    grammar: '中性 · 复数 · 主格/宾格',
    detail: '-āni 是中性 -a 词干名词典型的复数词尾。',
  },
  {
    suffix: 'eyya',
    stemReplace: 'ati',
    pos: '动词',
    grammar: '祈愿语气（Optative）· 第三人称 · 单数',
    detail: '祈愿/劝诫语气，在《法句经》中极常见，译为“应当……、宜……”。',
  },
  {
    suffix: 'eyyuṁ',
    stemReplace: 'ati',
    pos: '动词',
    grammar: '祈愿语气（Optative）· 第三人称 · 复数',
    detail: '复数祈愿/劝诫语气：“（他们）应当……”。',
  },
  {
    suffix: 'anti',
    stemReplace: 'ati',
    pos: '动词',
    grammar: '现在时 · 第三人称 · 复数 · 主动语态',
    detail: '陈述复数主语的持续或普遍动作。',
  },
  {
    suffix: 'enti',
    stemReplace: 'eti',
    pos: '动词',
    grammar: '现在时 · 第三人称 · 复数（-e 类/使役动词）',
    detail: '常见于第十类或使役动词第三人称复数。',
  },
  {
    suffix: 'ati',
    stemReplace: 'ati',
    pos: '动词',
    grammar: '现在时 · 第三人称 · 单数 · 主动语态',
    detail: '巴利语最标准的陈述现在时三单形式。',
  },
  {
    suffix: 'eti',
    stemReplace: 'eti',
    pos: '动词',
    grammar: '现在时 · 第三人称 · 单数（-e 类/使役动词）',
    detail: '常表主动行为或使役动作（令……）。',
  },
  {
    suffix: 'oti',
    stemReplace: 'oti',
    pos: '动词',
    grammar: '现在时 · 第三人称 · 单数',
    detail: '如 karoti / hoti / pappoti 等动词三单形式。',
  },
  {
    suffix: 'asi',
    stemReplace: 'ati',
    pos: '动词',
    grammar: '现在时 · 第二人称 · 单数',
    detail: '对“你（tvaṁ）”所说之现在时动词。',
  },
  {
    suffix: 'āmi',
    stemReplace: 'ati',
    pos: '动词',
    grammar: '现在时 · 第一人称 · 单数',
    detail: '“我（ahaṁ）”的现在时主动动词。',
  },
  {
    suffix: 'tvā',
    stemReplace: 'ati',
    pos: '绝对分词（Gerund / Absolutive）',
    grammar: '不变词（先发动作）',
    detail: '-tvā 构成副动词，译为“……之后、既已……便……”。',
  },
  {
    suffix: 'itvā',
    stemReplace: 'ati',
    pos: '绝对分词（Gerund / Absolutive）',
    grammar: '不变词（先发动作）',
    detail: '-itvā 译为“完成……之后”。',
  },
  {
    suffix: 'tuṁ',
    stemReplace: 'ati',
    pos: '不定式（Infinitive）',
    grammar: '不变词（表目的）',
    detail: '-tuṁ 表示行为目的：“为了去……、得以……”。',
  },
  {
    suffix: 'anto',
    stemReplace: 'ati',
    pos: '现在分词',
    grammar: '阳性 · 单数 · 主格',
    detail: '表示伴随进行的状态：“正在……着”。',
  },
  {
    suffix: 'māno',
    stemReplace: 'ati',
    pos: '现在中间分词',
    grammar: '阳性 · 单数 · 主格',
    detail: '表示主语正处于某状态或正在执行某行为。',
  },
  {
    suffix: 'ttaṁ',
    stemReplace: 'tta',
    pos: '抽象名词',
    grammar: '中性 · 单数 · 主格/宾格',
    detail: '抽象名词后缀 -tta（相当于英文 -ness / -hood）。',
  },
  {
    suffix: 'tā',
    stemReplace: 'tā',
    pos: '抽象名词 / 过去分词',
    grammar: '阴性单数主格 / 阳性复数主格',
    detail: '既可能是抽象名词后缀 -tā，也可能是过去分词复数形式。',
  },
  {
    suffix: 'aṁ',
    stemReplace: 'a',
    pos: '名词 / 形容词',
    grammar: '单数 · 宾格（阳性）或主格/宾格（中性）',
    detail: '以 -aṁ 结尾，常见于直接宾语或中性单数主语。',
  },
  {
    suffix: 'o',
    stemReplace: 'a',
    pos: '名词 / 形容词',
    grammar: '阳性 · 单数 · 主格（Nom. Sg.）',
    detail: '-o 为阳性 -a 词干最典型的单数主格形态。',
  },
  {
    suffix: 'ā',
    stemReplace: 'a',
    pos: '名词 / 形容词',
    grammar: '阳性复数主格 / 阴性单数主格 / 单数从格',
    detail: '依语境可为阳性复数主语、阴性名词单数，或单数从格。',
  },
  {
    suffix: 'e',
    stemReplace: 'a',
    pos: '名词 / 形容词',
    grammar: '单数位格 / 阳性复数宾格',
    detail: '常表地点/情境（在……中），或阳性复数直接宾语。',
  },
  {
    suffix: 'ī',
    stemReplace: 'in',
    pos: '形容词 / 名词',
    grammar: '阳性单数主格（-in 词干）或阴性单数主格',
    detail: '如 dhamma-cārī（行法者）、medhāvī（有智者）表“具有……者”。',
  },
];

interface SandhiAttempt {
  parts: PaliComponentPart[];
  primaryStem: string;
  grammarNote: string;
}

function trySandhiSplit(norm: string): SandhiAttempt | null {
  if (norm.length < 5) return null;

  // Enclitic -va (iva = like) or -ca / -pi / -ti
  if (norm.endsWith('ṁva') && norm.length > 5) {
    const base = norm.slice(0, -2); // keep ṁ -> base + ṁ
    const baseStem = norm.slice(0, -3) + 'a';
    const baseEntry = PALI_CORE_LEXICON[base] || PALI_CORE_LEXICON[baseStem];
    return {
      primaryStem: baseEntry?.lemma ?? baseStem,
      grammarNote: '连音缩合：名词 + 喻词 iva（如同）',
      parts: [
        {
          part: base,
          glossZh: baseEntry?.meaningZh ?? '前词（主/宾格）',
          glossEn: baseEntry?.meaningEn ?? baseStem,
        },
        { part: '(i)va', glossZh: '如同、犹如', glossEn: 'like, as' },
      ],
    };
  }

  if (norm.endsWith('cāpi') && norm.length > 6) {
    const base = norm.slice(0, -4);
    return {
      primaryStem: base,
      grammarNote: '连音缩合：前词 + ca（且） + api（亦）',
      parts: [
        { part: base, glossZh: '前词', glossEn: base },
        { part: 'ca + api', glossZh: '而且也', glossEn: 'and even' },
      ],
    };
  }

  // Negative prefix a- / an- where stem exists in core lexicon
  if (norm.startsWith('an') && norm.length > 5) {
    const rest = norm.slice(2);
    if (PALI_CORE_LEXICON[rest]) {
      const e = PALI_CORE_LEXICON[rest];
      return {
        primaryStem: norm,
        grammarNote: '否定前缀 an- + 词干',
        parts: [
          { part: 'an-', glossZh: '无、非、不', glossEn: 'non-, without' },
          { part: rest, glossZh: e.meaningZh, glossEn: e.meaningEn },
        ],
      };
    }
  }

  if (norm.startsWith('a') && norm.length > 4) {
    const rest = norm.slice(1);
    if (PALI_CORE_LEXICON[rest]) {
      const e = PALI_CORE_LEXICON[rest];
      return {
        primaryStem: norm,
        grammarNote: '否定前缀 a- + 词干',
        parts: [
          { part: 'a-', glossZh: '无、非、不', glossEn: 'non-, without' },
          { part: rest, glossZh: e.meaningZh, glossEn: e.meaningEn },
        ],
      };
    }
  }

  return null;
}

/**
 * Synchronous Tier-1 + Tier-2 analysis (instant response on every word click).
 */
export function analyzePaliWordLocal(surfaceWord: string): WordAnalysis {
  const normalized = normalizePaliWord(surfaceWord);

  // Tier 1: Direct hit in curated DPD-modeled core lexicon
  const direct = PALI_CORE_LEXICON[normalized];
  if (direct) {
    return {
      surface: surfaceWord,
      normalized,
      ...direct,
      source: 'local-lexicon',
    };
  }

  // Tier 2A: Sandhi / Prefix decomposition check
  const sandhi = trySandhiSplit(normalized);

  // Tier 2B: Morphological suffix stripping & stem matching
  for (const rule of MORPHOLOGY_RULES) {
    if (normalized.length > rule.suffix.length + 1 && normalized.endsWith(rule.suffix)) {
      const candidateStem =
        normalized.slice(0, normalized.length - rule.suffix.length) + rule.stemReplace;
      const stemEntry = PALI_CORE_LEXICON[candidateStem];

      if (stemEntry) {
        return {
          surface: surfaceWord,
          normalized,
          lemma: stemEntry.lemma,
          root: stemEntry.root,
          pos: stemEntry.pos,
          grammar: rule.grammar,
          grammarDetail: rule.detail,
          components: sandhi?.parts ?? stemEntry.components,
          meaningZh: stemEntry.meaningZh,
          meaningEn: stemEntry.meaningEn,
          doctrinalNote: stemEntry.doctrinalNote,
          source: 'local-lexicon',
        };
      }

      return {
        surface: surfaceWord,
        normalized,
        lemma: sandhi?.primaryStem ?? candidateStem,
        pos: rule.pos,
        grammar: rule.grammar,
        grammarDetail: sandhi ? `${sandhi.grammarNote}；${rule.detail}` : rule.detail,
        components: sandhi?.parts,
        meaningZh: '正在联查 SuttaCentral 巴汉词典…',
        meaningEn: 'Looking up in SuttaCentral Pāli dictionary…',
        source: 'morphology-engine',
      };
    }
  }

  return {
    surface: surfaceWord,
    normalized,
    lemma: sandhi?.primaryStem ?? normalized,
    pos: '巴利词形',
    grammar: sandhi?.grammarNote ?? '词干 / 不变词 / 复合词形',
    components: sandhi?.parts,
    meaningZh: '正在联查 SuttaCentral 巴汉词典…',
    meaningEn: 'Looking up in SuttaCentral Pāli dictionary…',
    source: 'morphology-engine',
  };
}

// Client-side cache for SuttaCentral online dictionary enrichments
const remoteDictCache = new Map<
  string,
  { zhEntries: string[]; enEntries: { grammar?: string; definitions: string[] }[] }
>();

/**
 * Tier-3 asynchronous enrichment via `/api/dictionary/:word` (SuttaCentral CPED + PTS/NCPE).
 */
export async function enrichWordWithRemoteDictionary(
  local: WordAnalysis,
): Promise<WordAnalysis> {
  const candidates = Array.from(
    new Set([local.normalized, local.lemma].filter((w) => w && w.length >= 2)),
  );

  for (const term of candidates) {
    let data = remoteDictCache.get(term);
    if (!data) {
      try {
        const res = await fetch(`/api/dictionary/${encodeURIComponent(term)}`);
        if (res.ok) {
          const json = (await res.json()) as {
            zhEntries?: string[];
            enEntries?: { grammar?: string; definitions: string[] }[];
          };
          data = {
            zhEntries: json.zhEntries ?? [],
            enEntries: json.enEntries ?? [],
          };
          remoteDictCache.set(term, data);
        }
      } catch {
        // Silently degrade to local morphological analysis
      }
    }

    if (data && (data.zhEntries.length > 0 || data.enEntries.length > 0)) {
      const isLocalLexicon = local.source === 'local-lexicon';
      const firstZh = data.zhEntries[0];
      const firstEn = data.enEntries[0]?.definitions?.[0];
      const remoteGrammar = data.enEntries[0]?.grammar;

      return {
        ...local,
        lemma: isLocalLexicon ? local.lemma : term,
        meaningZh: isLocalLexicon
          ? local.meaningZh
          : firstZh || '（见下方英文词典释义与形态拆解）',
        meaningEn: isLocalLexicon
          ? local.meaningEn
          : firstEn || 'See Chinese CPED gloss above',
        grammar:
          !isLocalLexicon && remoteGrammar
            ? `${local.grammar} · ${remoteGrammar}`
            : local.grammar,
        source: isLocalLexicon ? 'local-lexicon' : 'suttacentral-dict',
        externalEntriesZh: data.zhEntries,
        externalEntriesEn: data.enEntries,
      };
    }
  }

  // If no remote hit either, make fallback message honest and clean
  if (local.source === 'morphology-engine') {
    return {
      ...local,
      meaningZh: '词典未直接收录此复合/连音变体，可参考上方词干还原与变格推断，或在“词典语法”页拆解词根查询。',
      meaningEn:
        'Compound or sandhi form not indexed verbatim; inspect the reconstructed lemma and grammatical ending above.',
    };
  }

  return local;
}
