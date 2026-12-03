import express from 'express';
import {
  FALLBACK_VAGGA_1_VERSES,
  VAGGAS,
  VAGGA_BY_UID,
} from '../src/data/vaggas.ts';
import type {
  EnglishTranslator,
  VaggaMeta,
  VaggaPayload,
  VerseItem,
  VerseSegment,
} from '../src/types/dhammapada.ts';

const app = express();
app.use(express.json());

// Bounded in-memory caches (warm serverless instances + local Express server)
const vaggaCache = new Map<string, { payload: VaggaPayload; ts: number }>();
const dictCache = new Map<string, { payload: unknown; ts: number }>();
const audioGuidCache = new Map<string, string>();
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

// Vercel Edge CDN cache header for immutable SuttaCentral scripture/dictionary/audio
const CDN_CACHE_HEADER = 'public, s-maxage=86400, stale-while-revalidate=604800';

function stripHtml(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function parseChineseHtml(html: string, meta: VaggaMeta): Map<number, string[]> {
  const result = new Map<number, string[]>();
  if (!html) return result;

  const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
  const extracted: { scNum: number; lines: string[] }[] = [];

  let match: RegExpExecArray | null;
  while ((match = pRegex.exec(html)) !== null) {
    const inner = match[1];
    const refMatch = inner.match(/id=['"]sc(\d+)['"]/i);
    if (!refMatch) continue;
    const scNum = Number(refMatch[1]);
    const cleanedHtml = inner.replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, '');
    const lines = stripHtml(cleanedHtml)
      .split('\n')
      .map((l) => l.replace(/\s+/g, '').trim())
      .filter(Boolean);
    if (lines.length > 0) {
      extracted.push({ scNum, lines });
    }
  }

  const matchesAbsolute = extracted.some(
    (e) => e.scNum >= meta.startVerse && e.scNum <= meta.endVerse,
  );

  for (let i = 0; i < extracted.length; i++) {
    const item = extracted[i];
    let verseNum: number;
    if (matchesAbsolute && item.scNum >= meta.startVerse && item.scNum <= meta.endVerse) {
      verseNum = item.scNum;
    } else if (item.scNum >= 1 && item.scNum <= meta.verseCount) {
      verseNum = meta.startVerse + item.scNum - 1;
    } else {
      verseNum = meta.startVerse + i;
    }
    if (verseNum >= meta.startVerse && verseNum <= meta.endVerse) {
      const existing = result.get(verseNum);
      if (existing) {
        result.set(verseNum, [...existing, ...item.lines]);
      } else {
        result.set(verseNum, item.lines);
      }
    }
  }

  return result;
}

interface BilaraResponse {
  root_text?: Record<string, string>;
  translation_text?: Record<string, string>;
  comment_text?: Record<string, string>;
  keys_order?: string[];
}

function buildVersesFromBilara(
  bilara: BilaraResponse,
  zhMap: Map<number, string[]>,
  meta: VaggaMeta,
): VerseItem[] {
  const keys = bilara.keys_order ?? Object.keys(bilara.root_text ?? {});
  const rootText = bilara.root_text ?? {};
  const transText = bilara.translation_text ?? {};
  const commentText = bilara.comment_text ?? {};

  const byVerse = new Map<
    number,
    {
      storyTitlePali?: string;
      segments: VerseSegment[];
      scholarlyNotes: string[];
    }
  >();

  for (const key of keys) {
    const m = key.match(/^dhp(\d+):(.+)$/);
    if (!m) continue;
    const verseNum = Number(m[1]);
    const sub = m[2];
    if (verseNum < meta.startVerse || verseNum > meta.endVerse) continue;

    if (!byVerse.has(verseNum)) {
      byVerse.set(verseNum, { segments: [], scholarlyNotes: [] });
    }
    const bucket = byVerse.get(verseNum)!;
    const paliRaw = (rootText[key] ?? '').trim();
    const enRaw = (transText[key] ?? '').trim();
    const commentRaw = (commentText[key] ?? '').trim();

    if (commentRaw) {
      const cleanComment = stripHtml(commentRaw);
      if (cleanComment && !bucket.scholarlyNotes.includes(cleanComment)) {
        bucket.scholarlyNotes.push(cleanComment);
      }
    }

    if (sub === '0' || sub === '0.4') {
      if (paliRaw && !paliRaw.includes('Khuddakanikāya') && !paliRaw.includes('Dhammapada')) {
        bucket.storyTitlePali = paliRaw;
      }
      continue;
    }
    if (sub.startsWith('0.')) continue;

    if (paliRaw || enRaw) {
      bucket.segments.push({
        segmentId: key,
        pali: paliRaw,
        en: enRaw,
        comment: commentRaw ? stripHtml(commentRaw) : undefined,
      });
    }
  }

  const verses: VerseItem[] = [];
  for (let v = meta.startVerse; v <= meta.endVerse; v++) {
    const bucket = byVerse.get(v);
    if (!bucket || bucket.segments.length === 0) continue;
    const paliLines = bucket.segments.map((s) => s.pali).filter(Boolean);
    const enLines = bucket.segments.map((s) => s.en).filter(Boolean);
    const zhLines = zhMap.get(v) ?? [];

    verses.push({
      verseNumber: v,
      vaggaUid: meta.uid,
      storyTitlePali: bucket.storyTitlePali,
      segments: bucket.segments,
      paliFull: paliLines.join(' '),
      zhLines,
      enLines,
      scholarlyNotes: bucket.scholarlyNotes,
    });
  }

  return verses;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 10000): Promise<T> {
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'DhammapadaStudio/1.0 (+https://suttacentral.net)',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return (await res.json()) as T;
}

// 1. Catalog of all 26 Vaggas
app.get('/api/vaggas', (_req, res) => {
  res.setHeader('Cache-Control', CDN_CACHE_HEADER);
  res.json({ vaggas: VAGGAS });
});

// 2. Fetch full vagga with Pali root + English (Sujato / Suddhaso) + Chinese (Ye Jun / Liaocan)
app.get('/api/vagga/:uid', async (req, res) => {
  const uid = String(req.params.uid || '').trim();
  const meta = VAGGA_BY_UID[uid];
  if (!meta) {
    res.status(400).json({ error: '无效的品目编号' });
    return;
  }

  const rawTranslator = String(req.query.translator || 'sujato');
  const translator: EnglishTranslator =
    rawTranslator === 'suddhaso' ? 'suddhaso' : 'sujato';
  const cacheKey = `${uid}:${translator}`;

  const cached = vaggaCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    res.setHeader('Cache-Control', CDN_CACHE_HEADER);
    res.json(cached.payload);
    return;
  }

  try {
    const bilaraUrl = `https://suttacentral.net/api/bilarasuttas/${uid}/${translator}`;
    const zhUrl = `https://suttacentral.net/api/suttas/${uid}/yun?lang=zh`;

    const [bilaraResult, zhResult] = await Promise.allSettled([
      fetchJsonWithTimeout<BilaraResponse>(bilaraUrl, 12000),
      fetchJsonWithTimeout<{ translation?: { text?: string } }>(zhUrl, 12000),
    ]);

    if (bilaraResult.status !== 'fulfilled') {
      throw bilaraResult.reason;
    }

    const zhHtml =
      zhResult.status === 'fulfilled'
        ? zhResult.value?.translation?.text ?? ''
        : '';
    const zhMap = parseChineseHtml(zhHtml, meta);
    const verses = buildVersesFromBilara(bilaraResult.value, zhMap, meta);

    if (verses.length === 0) {
      throw new Error('Empty verse list from SuttaCentral');
    }

    const payload: VaggaPayload = {
      meta,
      translator,
      zhTranslator: '了参法师（叶均）译',
      enTranslatorName:
        translator === 'suddhaso' ? 'Bhante Suddhāso' : 'Bhikkhu Sujato',
      verses,
      source: 'suttacentral-live',
    };

    vaggaCache.set(cacheKey, { payload, ts: Date.now() });
    res.setHeader('Cache-Control', CDN_CACHE_HEADER);
    res.json(payload);
  } catch (err) {
    console.error(`[api/vagga/${uid}] upstream fetch failed:`, err);
    if (uid === 'dhp1-20') {
      const fallbackPayload: VaggaPayload = {
        meta,
        translator,
        zhTranslator: '了参法师（叶均）译',
        enTranslatorName: 'Bhikkhu Sujato',
        verses: FALLBACK_VAGGA_1_VERSES,
        source: 'local-fallback',
      };
      res.json(fallbackPayload);
      return;
    }
    res.status(502).json({
      error: '暂时无法连接 SuttaCentral 经文源，请稍后重试。',
    });
  }
});

// 3. Dictionary lookup proxy (SuttaCentral CPED Chinese + NCPE/PTS English)
app.get('/api/dictionary/:word', async (req, res) => {
  const rawWord = String(req.params.word || '').trim().toLowerCase();
  if (!rawWord || rawWord.length > 64 || !/^[\p{L}\-’']+$/u.test(rawWord)) {
    res.status(400).json({ error: '无效的巴利词条' });
    return;
  }

  const cached = dictCache.get(rawWord);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    res.setHeader('Cache-Control', CDN_CACHE_HEADER);
    res.json(cached.payload);
    return;
  }

  const encoded = encodeURIComponent(rawWord.replace(/ṃ/g, 'ṁ'));

  try {
    const [zhRes, enRes] = await Promise.allSettled([
      fetchJsonWithTimeout<
        { entry?: string; definition?: string | string[]; dictname?: string }[]
      >(`https://suttacentral.net/api/dictionary_full/${encoded}?language=zh`, 8000),
      fetchJsonWithTimeout<
        { entry?: string; grammar?: string; definition?: string | string[] }[]
      >(`https://suttacentral.net/api/dictionary_full/${encoded}?language=en`, 8000),
    ]);

    const zhEntries: string[] = [];
    if (zhRes.status === 'fulfilled' && Array.isArray(zhRes.value)) {
      for (const item of zhRes.value.slice(0, 4)) {
        if (typeof item.definition === 'string' && item.definition.trim()) {
          zhEntries.push(stripHtml(item.definition));
        } else if (Array.isArray(item.definition)) {
          zhEntries.push(
            ...item.definition.slice(0, 3).map((d) => stripHtml(String(d))),
          );
        }
      }
    }

    const enEntries: { grammar?: string; definitions: string[] }[] = [];
    if (enRes.status === 'fulfilled' && Array.isArray(enRes.value)) {
      for (const item of enRes.value.slice(0, 3)) {
        const defs = Array.isArray(item.definition)
          ? item.definition.slice(0, 4).map((d) => stripHtml(String(d)))
          : typeof item.definition === 'string'
            ? [stripHtml(item.definition)]
            : [];
        if (defs.length > 0) {
          enEntries.push({
            grammar: item.grammar ? stripHtml(item.grammar) : undefined,
            definitions: defs,
          });
        }
      }
    }

    const payload = {
      word: rawWord,
      zhEntries: Array.from(new Set(zhEntries)),
      enEntries,
    };
    dictCache.set(rawWord, { payload, ts: Date.now() });
    res.setHeader('Cache-Control', CDN_CACHE_HEADER);
    res.json(payload);
  } catch (err) {
    console.error(`[api/dictionary/${rawWord}] lookup failed:`, err);
    res.status(502).json({ word: rawWord, zhEntries: [], enEntries: [] });
  }
});

// 4. SuttaCentral Voice (SC-Voice) Pali Audio Proxy
app.get('/api/audio/:uid/:segmentId', async (req, res) => {
  const uid = String(req.params.uid || '').trim();
  const segmentId = String(req.params.segmentId || '').trim();

  if (!VAGGA_BY_UID[uid] || !/^dhp\d+:\d+(\.\d+)?$/.test(segmentId)) {
    res.status(400).json({ error: '无效的音频段编号' });
    return;
  }

  const cacheKey = `${uid}:${segmentId}`;
  try {
    let guid = audioGuidCache.get(cacheKey);
    if (!guid) {
      const metaUrl = `https://www.api.sc-voice.net/scv/play/segment/${encodeURIComponent(uid)}/pli/ms/${encodeURIComponent(segmentId)}/Aditi/sujato_pli`;
      const metaJson = await fetchJsonWithTimeout<{
        segment?: { audio?: { pli?: string } };
      }>(metaUrl, 7000);
      guid = metaJson?.segment?.audio?.pli;
      if (!guid || !/^[a-f0-9]{16,64}$/i.test(guid)) {
        res.status(404).json({ error: '该句段暂无 SC-Voice 音频' });
        return;
      }
      audioGuidCache.set(cacheKey, guid);
    }

    const audioUrl = `https://www.api.sc-voice.net/scv/audio/${encodeURIComponent(uid)}/pli/ms/Aditi/${guid}`;
    const audioRes = await fetch(audioUrl, {
      signal: AbortSignal.timeout(9000),
    });
    if (!audioRes.ok) {
      res.status(502).json({ error: '上游音频流不可用' });
      return;
    }

    const buffer = Buffer.from(await audioRes.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', CDN_CACHE_HEADER);
    res.send(buffer);
  } catch (err) {
    console.error(`[api/audio/${uid}/${segmentId}] error:`, err);
    res.status(502).json({ error: '音频请求超时' });
  }
});

export default app;
