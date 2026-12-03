import type { Flashcard, ReviewQuality } from '../types/dhammapada.ts';

export type MasteryBucket = 'new' | 'learning' | 'mastered';

const QUALITY_MAP: Record<ReviewQuality, number> = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
};

/**
 * Compute next SM-2 scheduling state for a flashcard.
 */
export function scheduleSM2(
  card: Flashcard,
  quality: ReviewQuality,
  now = new Date(),
): Flashcard {
  const q = QUALITY_MAP[quality];
  let repetitions = card.repetitions;
  let intervalDays = card.intervalDays;
  let easeFactor = card.easeFactor;

  if (q < 3) {
    repetitions = 0;
    intervalDays = 0; // Review again within this session / shortly
  } else {
    if (repetitions === 0) {
      intervalDays = quality === 'easy' ? 4 : quality === 'hard' ? 1 : 1;
    } else if (repetitions === 1) {
      intervalDays = quality === 'easy' ? 7 : quality === 'hard' ? 3 : 6;
    } else {
      const multiplier = quality === 'hard' ? 0.8 : quality === 'easy' ? 1.3 : 1;
      intervalDays = Math.max(1, Math.round(intervalDays * easeFactor * multiplier));
    }
    repetitions += 1;
  }

  easeFactor = Math.max(
    1.3,
    Number((easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2)),
  );

  const next = new Date(now);
  if (intervalDays === 0) {
    next.setMinutes(next.getMinutes() + 1);
  } else {
    next.setDate(next.getDate() + intervalDays);
  }

  return {
    ...card,
    repetitions,
    intervalDays,
    easeFactor,
    nextReviewAt: next.toISOString(),
    lastReviewedAt: now.toISOString(),
  };
}

export function previewNextIntervalLabel(
  card: Flashcard,
  quality: ReviewQuality,
): string {
  const simulated = scheduleSM2(card, quality);
  if (simulated.intervalDays === 0) return '1 分钟内';
  if (simulated.intervalDays === 1) return '1 天';
  if (simulated.intervalDays < 30) return `${simulated.intervalDays} 天`;
  const months = Math.round(simulated.intervalDays / 30);
  return `${months} 个月`;
}

export function isCardDue(card: Flashcard, now = new Date()): boolean {
  return new Date(card.nextReviewAt).getTime() <= now.getTime();
}

export function getCardMasteryBucket(card: Flashcard): MasteryBucket {
  if (card.repetitions === 0) return 'new';
  if (card.intervalDays >= 14 && card.repetitions >= 3) return 'mastered';
  return 'learning';
}

export function createStarterFlashcards(): Flashcard[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'starter-manopubbangama',
      paliWord: 'Manopubbaṅgamā',
      lemma: 'manopubbaṅgama',
      root: '√man + √gam',
      pos: '复合形容词',
      grammar: '阳性 · 复数 · 主格',
      meaningZh: '以意为先导的、心意领先的',
      meaningEn: 'preceded by mind; having intention as forerunner',
      componentsSummary: 'mano（意）+ pubbaṁ（先）+ gama（行）',
      exampleVerseNumber: 1,
      exampleVaggaUid: 'dhp1-20',
      examplePali: 'Manopubbaṅgamā dhammā, manoseṭṭhā manomayā.',
      exampleZh: '诸法意先导，意主意造作。',
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      nextReviewAt: now,
      createdAt: now,
    },
    {
      id: 'starter-dhamma',
      paliWord: 'dhammā',
      lemma: 'dhamma',
      root: '√dhar',
      pos: '名词',
      grammar: '阳性 · 复数 · 主格',
      meaningZh: '诸法、心所现象、真理与教法',
      meaningEn: 'phenomena, mental states, truth, teaching',
      exampleVerseNumber: 1,
      exampleVaggaUid: 'dhp1-20',
      examplePali: 'Manopubbaṅgamā dhammā, manoseṭṭhā manomayā.',
      exampleZh: '诸法意先导，意主意造作。',
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      nextReviewAt: now,
      createdAt: now,
    },
    {
      id: 'starter-averena',
      paliWord: 'averena',
      lemma: 'avera',
      pos: '名词',
      grammar: '中性 · 单数 · 工具格',
      meaningZh: '以无怨、以慈爱宽容',
      meaningEn: 'by non-hatred, through love',
      componentsSummary: 'a-（无）+ vera（怨恨）+ -ena（工具格）',
      exampleVerseNumber: 5,
      exampleVaggaUid: 'dhp1-20',
      examplePali: 'Averena ca sammanti, esa dhammo sanantano.',
      exampleZh: '唯以忍止怨，此古圣常法。',
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      nextReviewAt: now,
      createdAt: now,
    },
    {
      id: 'starter-appamada',
      paliWord: 'appamādo',
      lemma: 'appamāda',
      root: 'a- + pa- + √mad',
      pos: '名词',
      grammar: '阳性 · 单数 · 主格',
      meaningZh: '不放逸、警觉精进',
      meaningEn: 'heedfulness, diligence, vigilance',
      componentsSummary: 'a-（不）+ pamāda（放逸）',
      exampleVerseNumber: 21,
      exampleVaggaUid: 'dhp21-32',
      examplePali: 'Appamādo amatapadaṁ, pamādo maccuno padaṁ.',
      exampleZh: '无逸不死道，放逸趣死路。',
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      nextReviewAt: now,
      createdAt: now,
    },
    {
      id: 'starter-citta',
      paliWord: 'cittaṁ',
      lemma: 'citta',
      root: '√cit',
      pos: '名词',
      grammar: '中性 · 单数 · 主格/宾格',
      meaningZh: '心、心识、心念',
      meaningEn: 'mind, heart, thought',
      exampleVerseNumber: 35,
      exampleVaggaUid: 'dhp33-43',
      examplePali: 'Cittassa damatho sādhu, cittaṁ dantaṁ sukhāvahaṁ.',
      exampleZh: '调御其心善，心调得安乐。',
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      nextReviewAt: now,
      createdAt: now,
    },
    {
      id: 'starter-sankhara',
      paliWord: 'saṅkhārā',
      lemma: 'saṅkhāra',
      root: 'sam- + √kar',
      pos: '名词',
      grammar: '阳性 · 复数 · 主格',
      meaningZh: '诸行、一切因缘和合的有为法',
      meaningEn: 'conditioned phenomena, formations',
      exampleVerseNumber: 277,
      exampleVaggaUid: 'dhp273-289',
      examplePali: 'Sabbe saṅkhārā aniccāti, yadā paññāya passati.',
      exampleZh: '一切行无常，以慧观照时。',
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      nextReviewAt: now,
      createdAt: now,
    },
  ];
}
