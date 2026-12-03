export interface PronunciationItem {
  symbol: string;
  category: string;
  guideZh: string;
  example: string;
}

export interface DeclensionRow {
  caseNameZh: string;
  caseNameEn: string;
  functionZh: string;
  mascA: string; // dhamma
  neutA: string; // citta
  femAA: string; // kaññā
  mascU: string; // bhikkhu
}

export interface ConjugationRow {
  personZh: string;
  presentSg: string;
  presentPl: string;
  optativeSg: string;
  imperativeSg: string;
}

export interface SandhiRuleItem {
  title: string;
  pattern: string;
  dhpExample: string;
  verseRef: string;
  explanationZh: string;
}

export const PALI_DIACRITICS = ['ā', 'ī', 'ū', 'ṅ', 'ñ', 'ṭ', 'ḍ', 'ṇ', 'ḷ', 'ṁ'];

export const PRONUNCIATION_GUIDE: PronunciationItem[] = [
  {
    symbol: 'a / ā',
    category: '短元音与长元音',
    guideZh: 'a 读短促的“阿”(u in but)；ā 延长约两倍读“啊”(father)。长短元音区分词义与格律。',
    example: 'dhamma（法）vs dhammā（诸法）',
  },
  {
    symbol: 'i / ī · u / ū',
    category: '短元音与长元音',
    guideZh: 'i/u 短促，ī/ū 延长两倍，类似汉语“衣/乌”之长短对比。',
    example: 'sati（正念）、bhikkhu（比丘）',
  },
  {
    symbol: 'e · o',
    category: '单元音',
    guideZh: '在开音节中为长音，在双辅音前读短音；不滑动成英文双元音。',
    example: 'veraṁ（怨恨）、mano（心意）',
  },
  {
    symbol: 'ṁ / ṃ (Niggahīta)',
    category: '随韵鼻音',
    guideZh: '闭口或舌根轻鼻化，读如轻柔的 -ng / -m，在句尾常读作闭口“姆/昂”。',
    example: 'cittaṁ（心）、nibbānaṁ（涅槃）',
  },
  {
    symbol: 'c · j · ñ',
    category: '硬腭音',
    guideZh: 'c 不送气读如“基/知”(ch 不送气)，j 如“吉”，ñ 如西班牙语 ñ（约“尼”的鼻音）。',
    example: 'cakkaṁ（车轮）、paññā（智慧）',
  },
  {
    symbol: 'ṭ · ḍ · ṇ · ḷ',
    category: '卷舌音（顶音）',
    guideZh: '舌尖微微卷起轻触上腭发出，区别于齿音 t / d / n / l。',
    example: 'paṇḍita（智者）、paduṭṭha（染污）',
  },
  {
    symbol: 'kh · gh · th · dh · ph · bh',
    category: '送气辅音',
    guideZh: '带明显气流送出（如 bh = b + 浊气流），切勿读成英文 th / ph(f)！',
    example: 'dhamma（达+气）、bhikkhu（比+气）',
  },
];

export const NOUN_DECLENSION_TABLE: DeclensionRow[] = [
  {
    caseNameZh: '主格（Nom.）',
    caseNameEn: 'Nominative',
    functionZh: '主语、表语',
    mascA: 'dhammo / dhammā',
    neutA: 'cittaṁ / cittāni',
    femAA: 'kaññā / kaññāyo',
    mascU: 'bhikkhu / bhikkhavo',
  },
  {
    caseNameZh: '宾格（Acc.）',
    caseNameEn: 'Accusative',
    functionZh: '直接宾语、趋向目标',
    mascA: 'dhammaṁ / dhamme',
    neutA: 'cittaṁ / cittāni',
    femAA: 'kaññaṁ / kaññāyo',
    mascU: 'bhikkhuṁ / bhikkhavo',
  },
  {
    caseNameZh: '工具格（Inst.）',
    caseNameEn: 'Instrumental',
    functionZh: '手段、伴随、“以……”',
    mascA: 'dhammena / dhammehi',
    neutA: 'cittena / cittehi',
    femAA: 'kaññāya / kaññāhi',
    mascU: 'bhikkhunā / bhikkhūhi',
  },
  {
    caseNameZh: '与格（Dat.）',
    caseNameEn: 'Dative',
    functionZh: '间接宾语、目的、“为了……”',
    mascA: 'dhammassa / dhammānaṁ',
    neutA: 'cittassa / cittānaṁ',
    femAA: 'kaññāya / kaññānaṁ',
    mascU: 'bhikkhuno / bhikkhūnaṁ',
  },
  {
    caseNameZh: '从格（Abl.）',
    caseNameEn: 'Ablative',
    functionZh: '来源、原因、分离、“从……”',
    mascA: 'dhammā (-asmā) / dhammehi',
    neutA: 'cittā (-asmā) / cittehi',
    femAA: 'kaññāya / kaññāhi',
    mascU: 'bhikkhunā / bhikkhūhi',
  },
  {
    caseNameZh: '属格（Gen.）',
    caseNameEn: 'Genitive',
    functionZh: '所属关系、“……的”',
    mascA: 'dhammassa / dhammānaṁ',
    neutA: 'cittassa / cittānaṁ',
    femAA: 'kaññāya / kaññānaṁ',
    mascU: 'bhikkhuno / bhikkhūnaṁ',
  },
  {
    caseNameZh: '位格（Loc.）',
    caseNameEn: 'Locative',
    functionZh: '地点、时间、范围、“在……中”',
    mascA: 'dhamme (-asmiṁ) / dhammesu',
    neutA: 'citte (-asmiṁ) / cittesu',
    femAA: 'kaññāyaṁ / kaññāsu',
    mascU: 'bhikkhusmiṁ / bhikkhūsu',
  },
  {
    caseNameZh: '呼格（Voc.）',
    caseNameEn: 'Vocative',
    functionZh: '直接称呼对象',
    mascA: 'dhamma / dhammā',
    neutA: 'citta / cittāni',
    femAA: 'kaññe / kaññāyo',
    mascU: 'bhikkhu / bhikkhavo',
  },
];

export const VERB_CONJUGATION_TABLE: ConjugationRow[] = [
  {
    personZh: '第三人称（他/他们）',
    presentSg: 'bhāsati（他说）',
    presentPl: 'bhāsanti（他们说）',
    optativeSg: 'bhāseyya（他应当说）',
    imperativeSg: 'bhāsatu（愿他说）',
  },
  {
    personZh: '第二人称（你/你们）',
    presentSg: 'bhāsasi（你说）',
    presentPl: 'bhāsatha（你们说）',
    optativeSg: 'bhāseyyāsi（你应当说）',
    imperativeSg: 'bhāsa（说吧！）',
  },
  {
    personZh: '第一人称（我/我们）',
    presentSg: 'bhāsāmi（我说）',
    presentPl: 'bhāsāma（我们说）',
    optativeSg: 'bhāseyyāmi（我应当说）',
    imperativeSg: 'bhāsāmi（愿我说）',
  },
];

export const SANDHI_RULES: SandhiRuleItem[] = [
  {
    title: '随韵鼻音遇元音变 m',
    pattern: '-ṁ + 元音 → -m- + 元音',
    dhpExample: 'dukkhaṁ + anveti → dukkhamanveti',
    verseRef: 'Dhp 1（双品第 1 偈）',
    explanationZh: '词尾 ṁ 后接元音开头词时，鼻音实体化为 m 并连写，如 tam + ahaṁ → tamahaṁ。',
  },
  {
    title: '喻词 iva 省略首元音 i',
    pattern: '词尾 + iva → 词尾 + va',
    dhpExample: 'cakkaṁ + iva → cakkaṁva；chāyā + iva → chāyāva',
    verseRef: 'Dhp 1–2（双品第 1–2 偈）',
    explanationZh: '法句经极常用的比喻连音，“如车轮”、“如影子”均由 iva 省去 i 连写而成。',
  },
  {
    title: '否定词 na 与后接元音融合',
    pattern: 'na + u-/a- → nu- / nā-',
    dhpExample: 'na + upanayhanti → nupanayhanti；na + atthi → natthi',
    verseRef: 'Dhp 4（双品第 4 偈）',
    explanationZh: '否定词 na 遇元音开头动词时脱落自身元音 a，直接与后续词连成一词。',
  },
  {
    title: '同类短元音相逢拉长',
    pattern: '-i + i- → -ī-；-a + a- → -ā-',
    dhpExample: 'sammanti + idha → sammantīdha',
    verseRef: 'Dhp 5（双品第 5 偈）',
    explanationZh: '两词交界处的短元音 i + i 合并为长元音 ī，读诵时需保持长音节拍。',
  },
  {
    title: '复数属格 tesaṁ 遇 u 变长 ū',
    pattern: '-aṁ + u- → -ū-',
    dhpExample: 'tesaṁ + upasammati → tesūpasammati',
    verseRef: 'Dhp 4（双品第 4 偈）',
    explanationZh: '偈颂格律常省去 ṁ 并将后续短元音 u 补偿拉长为 ū，以维持八音节诗律。',
  },
];
