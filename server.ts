import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import type {
  AiAnalysisResult,
  DynamicQuestion,
  GeneratedTask,
  GeneratedWeeklyPlan,
  GeneratedWeeklyTask,
  QuestionResponse,
} from './src/types/models.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_PROD = process.env.NODE_ENV === 'production';
const PORT = IS_PROD ? (Number(process.env.PORT) || 3000) : 3000;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ASSESSMENT_THEMES = [
  {
    id: 'aidiyet_dostluk_dijital',
    label: 'Sosyal aidiyet, samimi dostluklar ve dijital alışkanlıklar',
    subAngles: [
      'Arkadaş veya çevre içinde kendini doğal olarak kabul edilmiş ve ait hissetme düzeyi',
      'Dijital mesajlaşmaların gerçek yakınlık ve dostluk hissini ne ölçüde karşıladığı',
      'Sosyal medya veya çevrimiçi akışların yakın arkadaşlık bağlarına etkisi',
      'Güvenebileceğin bir dostla içtenlik ve karşılıklı paylaşım kurabilme',
      'Günlük dijital alışkanlıkların gerçek dünyadaki sosyal temas isteğine etkisi',
    ],
  },
  {
    id: 'yuz_yuze_kalabalik_paylasim',
    label: 'Yüz yüze iletişim, kalabalıktaki yabancılaşma hissi ve paylaşım',
    subAngles: [
      'Kalabalık veya sosyal bir ortamda bulunurken kendini ortama bağlı ya da uzak hissetme',
      'Yüz yüze sohbetlerde düşüncelerini ve hislerini rahatça paylaşabilme',
      'Gün içinde insanlarla kısa da olsa canlı, yüz yüze temas kurma sıklığı',
      'Başkalarıyla aynı fiziksel ortamı paylaşırken yaşanan yakınlık veya mesafe duygusu',
      'Duygu ve günlük olayları biriyle doğrudan konuşarak paylaşma deneyimi',
    ],
  },
  {
    id: 'duygusal_destek_enerji',
    label: 'Duygusal destek, derin sohbetler ve gün içi sosyal enerji',
    subAngles: [
      'İhtiyaç duyduğunda duygusal destek isteyebileceğin birine ulaşabilme hissi',
      'Gündelik nezaket cümlelerinin ötesine geçen derin ve anlamlı sohbet sıklığı',
      'İnsanlarla görüştükten sonra gün içindeki sosyal enerjinin nasıl etkilendiği',
      'Önemli bir konuyu yargılanma kaygısı olmadan biriyle konuşabilme',
      'Günlük tempoda başkalarıyla iletişim başlatmaya yönelik içsel enerji düzeyi',
    ],
  },
  {
    id: 'yakin_cevre_dinlenilme_ekran',
    label: 'Yakın çevre ile bağlar, dinlenilme ihtiyacı ve ekran sonrası hisler',
    subAngles: [
      'Aile veya yakın çevrenin seni gerçekten dinlediğini ve anladığını hissetme',
      'Uzun ekran veya telefon kullanımını kapattıktan sonra beliren sosyal duygu durumu',
      'Anlatmak istediklerini bölen olmadan, dikkatle dinleyen birini bulabilme',
      'Yakınlarınla aynı ortamdayken telefon ve ekranların etkileşime etkisi',
      'Yakın çevrenden duygusal yakınlık ve ilgi görme düzeyi',
    ],
  },
  {
    id: 'topluluk_yalniz_zaman_niteligi',
    label: 'Topluluk hissi, içten arkadaşlıklar ve yalnız geçirilen zamanın niteliği',
    subAngles: [
      'Tek başına geçirilen zamanın dinlendirici mi yoksa boşluk verici mi deneyimlendiği',
      'Ortak ilgi alanı, hobi veya değer paylaştığın bir topluluğa dahil olma hissi',
      'Birlikte plan yapıp vakit geçirebileceğin içten arkadaşlıkların varlığı',
      'Kendi başına kaldığın saatlerde huzurlu ve dengeli hissedebilme',
      'Çevrendeki insanlarla ortak bir amaç veya yaşam ritmi paylaşma duygusu',
    ],
  },
];

const STOP_WORDS = new Set([
  'bu', 'hafta', 'son', 'gün', 'gun', 'günlerde', 'gunlerde', 'içinde', 'icinde',
  'ne', 'kadar', 'sıklıkla', 'siklikla', 'kez', 'kere', 'mi', 'mı', 'mu', 'mü',
  've', 'veya', 'ile', 'bir', 'olarak', 'daha', 'çok', 'cok', 'az', 'kendini',
  'hissettin', 'hissediyorsun', 'hissediyor', 'musun', 'mısın', 'var', 'mıydı',
  'oldu', 'oluyor', 'sence', 'nasıl', 'nasil', 'göre', 'gore', 'hakkında', 'hakkinda',
]);

function normalizeTurkish(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function meaningfulTokens(text: string): Set<string> {
  const tokens = normalizeTurkish(text)
    .split(' ')
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t))
    .map((t) => (t.length > 5 ? t.slice(0, 5) : t));
  return new Set(tokens);
}

function isDuplicateOrTooSimilar(candidate: string, existing: string[]): boolean {
  const normCand = normalizeTurkish(candidate);
  if (!normCand) return true;
  const candTokens = meaningfulTokens(candidate);
  for (const other of existing) {
    if (normCand === normalizeTurkish(other)) return true;
    const otherTokens = meaningfulTokens(other);
    if (candTokens.size >= 3 && otherTokens.size >= 3) {
      let inter = 0;
      for (const tok of candTokens) {
        if (otherTokens.has(tok)) inter++;
      }
      const union = new Set([...candTokens, ...otherTokens]).size;
      if (union > 0 && inter / union >= 0.7) return true;
    }
  }
  return false;
}

function cleanJson(raw: string): string {
  let s = raw.trim();
  if (s.startsWith('```json')) s = s.slice(7);
  else if (s.startsWith('```')) s = s.slice(3);
  if (s.endsWith('```')) s = s.slice(0, -3);
  return s.trim();
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getFallbackLevelLabel(score: number): string {
  if (score >= 76) return 'Şiddetli Yalnızlık';
  if (score >= 51) return 'Yüksek Yalnızlık';
  if (score >= 26) return 'Orta Seviye';
  return 'Düşük Yalnızlık (İyi)';
}

function getFallbackTasks(score: number): GeneratedTask[] {
  if (score >= 51) {
    return [
      { title: 'Günün sonunda hissettiğin bir duyguyu buraya tek bir cümleye dök.', category: 'İlk Adım' },
      { title: "Eski bir dostuna sadece 'Nasılsın, aklıma geldin' mesajı yaz.", category: 'Sosyal' },
      { title: 'Uyumadan önceki son 30 dakikayı ekransız, sakin bir müzikle geçir.', category: 'Dijital Detoks' },
      { title: 'En sevdiğin kafeye gidip sadece anı hissederek bir kahve iç.', category: 'Aktivite' },
    ];
  }
  return [
    { title: 'Bugün seni mutlu eden veya şükrettiğin 1 şeyi tek bir cümleye dök.', category: 'İlk Adım' },
    { title: 'Bir arkadaşına veya çalışma arkadaşına içten bir tebessümle günaydın de.', category: 'Sosyal' },
    { title: 'Hafta sonu için sevdiklerinle ortak keyifli bir buluşma planı yap.', category: 'Aktivite' },
    { title: 'Akşam yemeğinde telefonu masadan uzak tutarak sevdiklerine odaklan.', category: 'Dijital Detoks' },
  ];
}

function calculateHeuristicScore(responses: QuestionResponse[], screenHours: number): number {
  const valid = responses.filter(
    (r) => r.selectedOptionIndex !== null && r.selectedOptionIndex >= 0 && r.selectedOptionIndex <= 4
  );
  if (valid.length === 0) return 25;

  let rawSum = 0;
  for (const r of valid) {
    const idx = r.selectedOptionIndex!;
    const points = r.question.isPositive ? 4 - idx : idx;
    rawSum += points;
  }

  const maxPossible = valid.length * 4;
  const fraction = Math.max(0, Math.min(1, rawSum / maxPossible));
  let calculatedScore = Math.round(fraction * 100);

  if (calculatedScore >= 1 && calculatedScore <= 99) {
    if (screenHours > 7.0) calculatedScore += 3;
    else if (screenHours < 3.0 && screenHours > 0.1) calculatedScore -= 3;
  }

  return Math.max(0, Math.min(100, calculatedScore));
}

function getFallbackWeeklyPlan(params: {
  score: number;
  difficultyPreference?: string | null;
  preferredCategory?: string | null;
  easyCategories?: string[];
  hardCategories?: string[];
}): GeneratedWeeklyPlan {
  const {
    score,
    difficultyPreference = null,
    preferredCategory = null,
    easyCategories = [],
    hardCategories = [],
  } = params;

  let balanceDelta = 0;
  if (hardCategories.length >= easyCategories.length + 2) balanceDelta = 10;
  else if (easyCategories.length >= hardCategories.length + 2) balanceDelta = -8;

  let difficultyDelta = 0;
  if (difficultyPreference) {
    const lower = difficultyPreference.toLocaleLowerCase('tr-TR');
    if (lower.includes('çok kolay') || lower.includes('kolaydı')) difficultyDelta = -12;
    else if (lower.includes('fazla zor') || lower.includes('zorlandım') || lower.includes('tamamlayamadım')) difficultyDelta = 15;
    else if (lower.includes('biraz zorladı')) difficultyDelta = 8;
  }

  const effectiveScore = Math.max(0, Math.min(100, score + difficultyDelta + balanceDelta));

  let basePlan: GeneratedWeeklyPlan;
  if (effectiveScore >= 76) {
    basePlan = {
      mainGoal: 'Bu hafta kendine baskı yapmadan, 1-2 dakikalık güvenli adımlarla zihnini ve duygularını yumuşat.',
      focusArea: 'Öz Şefkat & İlk Adımlar',
      tasks: [
        { dayNumber: 1, dayLabel: '1. Gün', title: 'Bugün nasıl hissettiğini tek kelimeyle yaz.', description: 'Kendini yargılamadan sadece şu anki hissini buraya not al.', category: 'İlk Adım' },
        { dayNumber: 2, dayLabel: '2. Gün', title: 'Pencereyi açıp 3 dakika derin nefes al.', description: 'Dış dünyayla sessiz ve sakin bir temas kur.', category: 'Aktivite' },
        { dayNumber: 3, dayLabel: '3. Gün', title: 'Uyumadan 15 dakika önce ekranı bırak.', description: 'Zihnini yoran bildirimlerden kısa bir süreliğine uzaklaş.', category: 'Dijital Detoks' },
        { dayNumber: 4, dayLabel: '4. Gün', title: 'Güvendiğin birine sadece bir emoji veya kısa selam at.', description: 'Uzun bir sohbet beklemeden küçük bir varlık işareti gönder.', category: 'Sosyal' },
        { dayNumber: 5, dayLabel: '5. Gün', title: 'Seni rahatlatan bir şarkı veya sıcak bir içecek seç.', description: 'Kendine küçük bir özen anı armağan et.', category: 'Aktivite' },
        { dayNumber: 6, dayLabel: '6. Gün', title: 'Kısa bir sesli veya yazılı günlük cümlesi ekle.', description: 'İçinden geçen tek bir düşünceyi cümleye dök.', category: 'İlk Adım' },
        { dayNumber: 7, dayLabel: '7. Gün', title: 'Haftalık ölçümünü kendi hızında tamamla.', description: 'Bu haftanın nasıl geçtiğini yargılamadan gözden geçir.', category: 'İlk Adım' },
      ],
    };
  } else if (effectiveScore >= 51) {
    basePlan = {
      mainGoal: 'Bu hafta kendini zorlamadan, küçük ve güvenli temaslarla sosyal enerjini yeniden canlandır.',
      focusArea: 'Küçük Adımlar & Öz Şefkat',
      tasks: [
        { dayNumber: 1, dayLabel: '1. Gün', title: 'Günün hissini tek cümleye dök.', description: 'Bugün seni en çok düşündüren hissi buraya yazarak farkındalık oluştur.', category: 'İlk Adım' },
        { dayNumber: 2, dayLabel: '2. Gün', title: 'Eski bir dosta kısa bir selam ver.', description: "Aklına gelen bir yakınına 'Aklıma geldin, nasılsın?' mesajı ilet.", category: 'Sosyal' },
        { dayNumber: 3, dayLabel: '3. Gün', title: 'Akşam 30 dakika ekransız dinlen.', description: 'Sosyal medya akışı yerine sevdiğin sakin bir uğraşa vakit ayır.', category: 'Dijital Detoks' },
        { dayNumber: 4, dayLabel: '4. Gün', title: 'Günün içinde birine içten teşekkür et.', description: 'Ailenden birine, arkadaşına veya esnafa içten bir tebessümle teşekkür et.', category: 'Sosyal' },
        { dayNumber: 5, dayLabel: '5. Gün', title: 'Kısa bir sesli mesajla hal hatır sor.', description: 'Yazışmak yerine 15 saniyelik samimi bir ses kaydı gönder.', category: 'Sosyal' },
        { dayNumber: 6, dayLabel: '6. Gün', title: 'Açık havada ekransız 20 dakika yürü.', description: 'Çevrendeki sesleri ve canlılığı fark ederek kısa bir yürüyüş yap.', category: 'Aktivite' },
        { dayNumber: 7, dayLabel: '7. Gün', title: 'Haftalık değerlendirmeni tamamla.', description: 'Bu hafta hangi adımların sana iyi geldiğini gözden geçir.', category: 'İlk Adım' },
      ],
    };
  } else if (effectiveScore >= 26) {
    basePlan = {
      mainGoal: 'Bu hafta mevcut arkadaşlıklarını besleyen samimi sohbetler ve ekran dengesi oluştur.',
      focusArea: 'İçten İletişim & Denge',
      tasks: [
        { dayNumber: 1, dayLabel: '1. Gün', title: 'Haftaya dair olumlu bir niyetini cümleye dök.', description: 'Bu hafta kiminle nasıl bir an paylaşmak istediğini not et.', category: 'İlk Adım' },
        { dayNumber: 2, dayLabel: '2. Gün', title: 'Bir arkadaşına ilginç bir içerik veya şarkı öner.', description: 'Küçük bir paylaşım üzerinden doğal bir sohbet başlat.', category: 'Sosyal' },
        { dayNumber: 3, dayLabel: '3. Gün', title: 'Akşam yemeğinde telefonu masadan uzak tut.', description: 'Ekrandan bağımsız, anın lezzetine ve ortamına odaklan.', category: 'Dijital Detoks' },
        { dayNumber: 4, dayLabel: '4. Gün', title: 'Yakın bir dostunla 15 dakikalık kahve veya telefon sohbeti yap.', description: 'Günlük koşturmacanın dışında birbirinizi gerçekten dinleyin.', category: 'Sosyal' },
        { dayNumber: 5, dayLabel: '5. Gün', title: 'Seni heyecanlandıran bir konuyu biriyle paylaş.', description: 'Okuduğun bir kitabı, filmi veya haberi birine anlat.', category: 'Aktivite' },
        { dayNumber: 6, dayLabel: '6. Gün', title: 'Ortak bir aktivite veya yürüyüş planla.', description: 'Sevdiğin biriyle açık havada kısa bir buluşma ayarla.', category: 'Aktivite' },
        { dayNumber: 7, dayLabel: '7. Gün', title: 'Haftalık değerlendirmeni tamamla.', description: 'Sosyal bağlantılarındaki değişimi gözden geçir.', category: 'İlk Adım' },
      ],
    };
  } else {
    basePlan = {
      mainGoal: 'Bu hafta güçlü sosyal bağlarını derinleştir ve çevrene ilham veren yüz yüze paylaşımlar inşa et.',
      focusArea: 'Derin Bağlar & Topluluk',
      tasks: [
        { dayNumber: 1, dayLabel: '1. Gün', title: 'Seni en çok mutlu eden bir bağını cümleye dök.', description: 'Hayatında değer verdiğin bir kişiye duyduğun minneti yaz.', category: 'İlk Adım' },
        { dayNumber: 2, dayLabel: '2. Gün', title: 'Uzun zamandır görmediğin bir dostunla buluşma ayarla.', description: 'Yüz yüze sıcak bir kahve veya yemek planı başlat.', category: 'Sosyal' },
        { dayNumber: 3, dayLabel: '3. Gün', title: 'Buluşmalarda telefonu sessize alıp çantada tut.', description: 'Karşındaki kişiye tam ve kesintisiz dikkatini sun.', category: 'Dijital Detoks' },
        { dayNumber: 4, dayLabel: '4. Gün', title: 'Bir yakınına içten bir takdir veya destek mesajı ilet.', description: 'Onun hayatındaki güzel bir yönünü dile getir.', category: 'Sosyal' },
        { dayNumber: 5, dayLabel: '5. Gün', title: 'Bir grup etkinliği, hobi kulübü veya arkadaş buluşmasına katıl.', description: 'Topluluk enerjisini deneyimleyeceğin aktif bir ortama dahil ol.', category: 'Aktivite' },
        { dayNumber: 6, dayLabel: '6. Gün', title: 'Sevdiklerinle telefonsuz doğa veya kültür gezisi yap.', description: 'Anıyı dijital kayda değil, gerçek paylaşıma odakla.', category: 'Aktivite' },
        { dayNumber: 7, dayLabel: '7. Gün', title: 'Haftalık değerlendirmeni tamamla.', description: 'Bu haftaki güçlü bağlarını ve kazandığın içgörüyü kaydet.', category: 'İlk Adım' },
      ],
    };
  }

  const easyFreq = new Map<string, number>();
  for (const cat of easyCategories) {
    easyFreq.set(cat, (easyFreq.get(cat) ?? 0) + 1);
  }
  let topEasy: string | null = null;
  let topCount = 0;
  for (const [k, v] of easyFreq.entries()) {
    if (v > topCount) {
      topEasy = k;
      topCount = v;
    }
  }
  const primaryEaseCategory =
    preferredCategory && preferredCategory.trim() && !preferredCategory.toLocaleLowerCase('tr-TR').includes('hepsi')
      ? preferredCategory
      : topEasy;

  const hardSet = hardCategories.map((c) => c.toLocaleLowerCase('tr-TR'));

  const tweakedTasks = basePlan.tasks.map((task) => {
    const isTaskInHard = hardSet.some((hc) => task.category.toLocaleLowerCase('tr-TR').includes(hc));
    if (isTaskInHard && (task.dayNumber === 3 || task.dayNumber === 5)) {
      return {
        ...task,
        title: 'Kendine 5 dakikalık sakin bir mola ver.',
        description: 'Geçen hafta zorlandığın adım yerine kısa, baskısız ve dinlendirici bir nefes anı ayır.',
        category: 'İlk Adım',
      };
    }
    const easeLower = primaryEaseCategory?.toLocaleLowerCase('tr-TR') ?? '';
    if (easeLower.includes('sosyal') && task.dayNumber === 5) {
      return {
        ...task,
        title: 'Sevdiğin biriyle kısa bir sesli veya yüz yüze sohbet et.',
        description: 'Rahat bulduğun iletişim türüne uygun sıcak bir paylaşım başlat.',
        category: 'Sosyal',
      };
    }
    if (easeLower.includes('aktivite') && task.dayNumber === 4) {
      return {
        ...task,
        title: 'Gün ışığında 15 dakikalık tempolu bir yürüyüş yap.',
        description: 'Açık havada zihnini tazeleyen küçük bir hareket anı ayır.',
        category: 'Aktivite',
      };
    }
    if ((easeLower.includes('ekran') || easeLower.includes('detoks') || easeLower.includes('sakin')) && task.dayNumber === 5) {
      return {
        ...task,
        title: 'Akşam 45 dakika bildirimleri kapatıp dinlen.',
        description: 'Ekran gürültüsünden uzaklaşarak zihnini sakinleştir.',
        category: 'Dijital Detoks',
      };
    }
    return task;
  });

  return { ...basePlan, tasks: tweakedTasks };
}

function parseGeneratedQuestionsJson(rawJson: string): DynamicQuestion[] {
  const trimmed = cleanJson(rawJson);
  const parsed = JSON.parse(trimmed);
  const arr: any[] = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : [];
  const list: DynamicQuestion[] = [];
  const seenTexts: string[] = [];
  const usedIds = new Set<number>();

  for (const obj of arr) {
    const text = String(obj?.text ?? '').trim();
    if (!text) continue;
    if (isDuplicateOrTooSimilar(text, seenTexts)) continue;
    const opts = Array.isArray(obj?.options)
      ? obj.options.map((o: unknown) => String(o ?? '').trim()).filter((o: string) => o.length > 0)
      : [];
    if (opts.length !== 5) continue;

    let uniqueId = Number(obj?.id) || list.length + 1;
    if (uniqueId <= 0 || usedIds.has(uniqueId)) {
      uniqueId = list.length + 1;
      while (usedIds.has(uniqueId)) uniqueId++;
    }
    usedIds.add(uniqueId);
    seenTexts.push(text);
    list.push({
      id: uniqueId,
      text,
      isPositive: typeof obj?.isPositive === 'boolean' ? obj.isPositive : true,
      options: opts,
      theme: String(obj?.theme ?? '').trim(),
    });
  }

  return list.slice(0, 5);
}

async function generateWithTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isTransientError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLocaleLowerCase('en-US');
  if (/\b(?:400|401|403)\b/.test(msg)) return false;
  return (
    msg.includes('timeout') ||
    /\b(?:429|503|504)\b/.test(msg) ||
    msg.includes('unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('high demand') ||
    msg.includes('resource_exhausted') ||
    msg.includes('resource exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('deadline exceeded')
  );
}

async function callQuestionModel(
  ai: GoogleGenAI,
  prompt: string,
  model: string,
  thinkingLevel: ThinkingLevel,
  timeoutMs: number
): Promise<string> {
  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      questions: {
        type: Type.ARRAY,
        description: 'Exactly 5 unique, non-leading Turkish questions, one for each of the 5 themes',
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.INTEGER, description: '1-based question index from 1 to 5' },
            theme: { type: Type.STRING, description: 'Exact theme title from the 5 assigned themes' },
            text: { type: Type.STRING, description: 'Neutral, non-leading Turkish assessment question' },
            isPositive: {
              type: Type.BOOLEAN,
              description:
                'True if higher option means stronger connection/belonging, false if higher option means more isolation/loneliness',
            },
            options: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                'Exactly 5 balanced, ordered Turkish answer options matching the question grammar from least (index 0) to most (index 4)',
            },
          },
          required: ['id', 'theme', 'text', 'isPositive', 'options'],
        },
      },
    },
    required: ['questions'],
  };

  const res = await generateWithTimeout(
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema,
        thinkingConfig: { thinkingLevel },
      },
    }),
    timeoutMs
  );
  return res.text ?? '';
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.post('/api/ai/questions', async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Yapay zeka servisi şu anda yapılandırılmamış. Lütfen GEMINI_API_KEY ayarını kontrol et.',
    });
    return;
  }

  const avoidQuestions: string[] = Array.isArray(req.body?.avoidQuestions)
    ? req.body.avoidQuestions.map((q: unknown) => String(q ?? '').trim()).filter(Boolean)
    : [];

  const requestSet = async (extraExclusion: string[]): Promise<DynamicQuestion[]> => {
    const uniqueSeed = Math.random().toString(36).slice(2, 10);
    const shuffledAssignments = shuffleArray(ASSESSMENT_THEMES)
      .map((theme, idx) => {
        const angle = theme.subAngles[Math.floor(Math.random() * theme.subAngles.length)];
        return `${idx + 1}. Tema: "${theme.label}"\n   Rastgele Odak Açısı: ${angle}`;
      })
      .join('\n');

    const combinedAvoid = Array.from(new Set([...avoidQuestions, ...extraExclusion])).slice(0, 25);
    const avoidSection =
      combinedAvoid.length > 0
        ? `4. ÖNCEKİ TESTLERDE SORULAN SORULARI TEKRAR ETME:\nAşağıdaki sorular önceki testlerde kullanıldı. Bunların aynısını, kelimeleri hafifçe değiştirilmiş halini veya aynı durumu soran kopyalarını KESİNLİKLE yazma:\n${combinedAvoid
            .map((q) => `- ${q}`)
            .join('\n')}`
        : '4. ÖZGÜNLÜK: Her soru kalıp ifadelerden uzak, güncel ve özgün şekilde kurulmalıdır.';

    const prompt = `Kullanıcının haftalık sosyal refah ve yalnızlık düzeyini objektif biçimde ölçmek için TAM OLARAK 5 ADET özgün Türkçe soru üret (Seed: ${uniqueSeed}).

ZORUNLU KURALLAR:
1. 5 TEMANIN TAMAMINI KULLAN:
Aşağıdaki 5 temanın HER BİRİNDEN tam olarak 1 soru üret (toplam 5 soru). Hiçbir tema atlanmamalı, hiçbir tema iki kez kullanılmamalıdır:
${shuffledAssignments}

2. AYNI TESTTE TEKRAR YOK VE ÖLÇTÜĞÜ ÖZELLİK FARKLI OLMALI:
5 sorunun her biri farklı bir yaşam bağlamını, farklı bir duyguyu veya farklı bir sosyal boyutu ölçmelidir. Aynı test içinde benzer anlamı veya benzer durumu tekrarlayan iki soru kesinlikle olmamalıdır.

3. YÖNLENDİRİCİ OLMAYAN, TAMAMEN TARAFSIZ DİL:
Kullanıcıyı belirli bir cevaba ("yalnızım", "kötüyüm", "her şey harika" vb.) yönlendiren, varsayım içeren veya duygusal baskı kuran ifadeler KULLANMA.
- YASAK örn: "Telefon yüzünden çevrenden koptuğunu hissediyor musun?", "Kimsenin seni anlamadığını düşünüyor musun?", "İyi anlaşıyorsun, değil mi?", "Hâlâ kendini boşlukta mı buluyorsun?"
- DOĞRU örn: "Ekran kullanımından sonra sosyal açıdan kendini nasıl hissediyorsun?", "Bu hafta seni dikkatle dinleyen biriyle konuşma fırsatın ne sıklıkla oldu?"
- Pozitif (isPositive = true) ve negatif (isPositive = false) yönlü soruları dengeli dağıt (örneğin 2-3 pozitif, 2-3 negatif), fakat soru cümlesi her iki durumda da tarafsız ve nötr olsun.

${avoidSection}

5. SEÇENEKLERİN SORUYLA GRAMER VE TARAFSIZ DENGE UYUMU:
Her soru için tam olarak 5 adet seçenek (options) üret. Seçenekler sorunun soru köküne gramer ve anlam açısından TAM UYUMLU, dengeli ve en azdan (indeks 0) en çoğa (indeks 4) sıralı olmalıdır:
- "kaç kere / kaç kez / ne kadar sık" -> ["Hiç olmadı", "1-2 kere", "Birkaç kere", "Çok sık", "Neredeyse her gün"]
- "hissediyor musun / hissediyorsun / var mı" -> ["Hiç", "Çok az", "Kısmen", "Büyük ölçüde", "Tamamen"]
- "ne sıklıkla / olur mu" -> ["Hiçbir zaman", "Çok nadir", "Ara sıra", "Çoğu zaman", "Her zaman"]
- Katılma / değerlendirme sorusu -> ["Kesinlikle katılmıyorum", "Katılmıyorum", "Kararsızım", "Katılıyorum", "Tamamen katılıyorum"]

isPositive KURALI:
- İndeks 4 seçildiğinde yüksek sosyal bağ, aidiyet, destek veya huzur ifade ediyorsa: true
- İndeks 4 seçildiğinde yüksek yalnızlık, yabancılaşma, kopukluk veya boşluk ifade ediyorsa: false

Çıktıyı JSON şemasına uygun olarak ("questions" dizisi içinde tam 5 soru: id, theme, text, isPositive, options) döndür.`;

    let rawText: string;
    try {
      rawText = await callQuestionModel(ai, prompt, 'gemini-4-hydrogen', ThinkingLevel.LOW, 25000);
    } catch (err) {
      if (!isTransientError(err)) throw err;
      rawText = await callQuestionModel(ai, prompt, 'gemini-3.1-flash-lite', ThinkingLevel.MINIMAL, 35000);
    }

    if (!rawText.trim()) {
      throw new Error('Yapay zeka boş yanıt döndürdü.');
    }
    return parseGeneratedQuestionsJson(rawText);
  };

  try {
    const firstAttempt = await requestSet([]);
    const hasHistoryRepeat =
      avoidQuestions.length > 0 && firstAttempt.some((q) => isDuplicateOrTooSimilar(q.text, avoidQuestions));
    const distinctThemes = new Set(firstAttempt.map((q) => normalizeTurkish(q.theme)).filter(Boolean)).size;

    let finalQuestions = firstAttempt;
    if (firstAttempt.length < 5 || hasHistoryRepeat || (distinctThemes >= 1 && distinctThemes <= 4)) {
      const secondAttempt = await requestSet(firstAttempt.map((q) => q.text));
      if (secondAttempt.length >= firstAttempt.length) {
        finalQuestions = secondAttempt;
      }
    }

    if (finalQuestions.length < 3) {
      res.status(502).json({ error: `Yeterli sayıda dinamik soru üretilemedi (${finalQuestions.length}).` });
      return;
    }

    res.json({ questions: finalQuestions });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sorular yapay zeka tarafından oluşturulamadı.';
    const status = message.toLocaleLowerCase('en-US').includes('timeout') ? 504 : 502;
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/evaluate', async (req, res) => {
  const responses: QuestionResponse[] = Array.isArray(req.body?.responses) ? req.body.responses : [];
  const screenHours = Number(req.body?.screenHours ?? 4.0);
  const userNotes = String(req.body?.userNotes ?? '');

  const answersSummary = responses
    .map((r) => {
      const optPart =
        r.selectedOptionIndex !== null
          ? `Seçenek: ${r.answerText} (indeks ${r.selectedOptionIndex}/4, isPositive=${r.question.isPositive})`
          : `Serbest Yazı: ${r.answerText}`;
      const notePart = r.customNote?.trim() ? ` | Ek Not: ${r.customNote}` : '';
      return `- Soru: "${r.question.text}" -> ${optPart}${notePart}`;
    })
    .join('\n');

  const prompt = `Kullanıcı bir sosyal refah ve yalnızlık ölçeğini tamamladı.
Ekran Süresi: ${screenHours} saat
Genel Kullanıcı Duygu Notu: "${userNotes.trim() ? userNotes : 'Belirtilmedi'}"
Kullanıcının Soru Bazlı Yanıtları ve Özel Yazdığı Açıklamalar:
${answersSummary}

SKORLAMA KURALI (0 ile 100 Puan Skalası):
- 0 PUAN: En düşük yalnızlık, en güçlü sosyal bağlar, yüksek aidiyet.
- 100 PUAN: En şiddetli yalnızlık ve derin izolasyon.
- 0 - 25: "Düşük Yalnızlık (İyi)" (Güçlü bağlar, canlı iletişim).
- 26 - 50: "Orta Seviye" (Sosyal denge yerinde, ufak iniş çıkışlar).
- 51 - 75: "Yüksek Yalnızlık" (İçine kapanma, kopukluk hissi).
- 76 - 100: "Şiddetli Yalnızlık" (Derin izolasyon).

ÖNEMLİ: Kullanıcının soru bazında kendi yazdığı özel serbest metinleri ve hislerini DİKKATE AL; durumu özetlerken ve öneri üretirken bu yazılan detaylara bizzat değin!
Klinik tanı veya tıbbi teşhis koyma; şefkatli bir sosyal koç gibi yaklaş.

GÖREVİN:
1. Puanı 0 ile 100 arasında hesapla (score: tamsayı).
2. Seviye etiketini belirle ("Düşük Yalnızlık (İyi)", "Orta Seviye", "Yüksek Yalnızlık", "Şiddetli Yalnızlık").
3. Şefkatli, kullanıcının yazdığı detayları anlayan 2-3 cümlelik samimi Türkçe durum özeti (summary) yaz.
4. 3 adet uygulanabilir mikro-görev (tasks) oluştur. Birisi mutlaka 'cümleye dökme' önerisi olsun.
5. Gerçek bir düşünürden/yazardan motivasyon sözü (motivationQuote) ve sahibini (motivationAuthor) ekle.

Çıktıyı SADECE JSON formatında ver.`;

  const ai = getAiClient();
  if (ai) {
    try {
      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.INTEGER },
          levelLabel: { type: Type.STRING },
          summary: { type: Type.STRING },
          motivationQuote: { type: Type.STRING },
          motivationAuthor: { type: Type.STRING },
          tasks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                category: { type: Type.STRING },
              },
              required: ['title', 'category'],
            },
          },
        },
        required: ['score', 'levelLabel', 'summary', 'motivationQuote', 'motivationAuthor', 'tasks'],
      };

      const aiRes = await generateWithTimeout(
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
        14000
      );

      const rawText = aiRes.text;
      if (rawText && rawText.trim()) {
        const json = JSON.parse(cleanJson(rawText));
        const score = Math.max(0, Math.min(100, Math.round(Number(json.score) || 25)));
        const tasks: GeneratedTask[] = Array.isArray(json.tasks)
          ? json.tasks
              .filter((t: any) => t?.title)
              .map((t: any) => ({
                title: String(t.title),
                category: String(t.category || 'İlk Adım'),
              }))
          : [];

        const result: AiAnalysisResult = {
          score,
          levelLabel: String(json.levelLabel || getFallbackLevelLabel(score)),
          summary: String(json.summary || ''),
          motivationQuote: String(json.motivationQuote || 'İnsan, insanın sığınağıdır.'),
          motivationAuthor: String(json.motivationAuthor || 'Cemil Meriç'),
          tasks: tasks.length > 0 ? tasks : getFallbackTasks(score),
        };
        res.json(result);
        return;
      }
    } catch (err) {
      console.warn('AI evaluation fallback triggered:', err instanceof Error ? err.message : err);
    }
  }

  const fallbackScore = calculateHeuristicScore(responses, screenHours);
  const quotes = [
    ['İnsan, insanın kurdu değil; insan, insanın sığınağıdır.', 'Cemil Meriç'],
    ['Yalnız kalma cesaretini gösteremeyen insan, başkalarıyla da sahici bir bağ kuramaz.', 'Erich Fromm'],
    ['Karanlığa küfredeceğine bir mum yak.', 'Konfüçyüs'],
    ['Yalnızlık paylaşılamaz; paylaşılsa yalnızlık olmaz.', 'Özdemir Asaf'],
    ['Bir insanı sevmekle başlar her şey.', 'Sait Faik Abasıyanık'],
    ['Sevgiyle bakılan her şey güzeldir.', 'Mevlânâ'],
  ];
  const [quote, author] = quotes[Math.floor(Math.random() * quotes.length)];

  const summary =
    fallbackScore <= 25
      ? 'Harika bir sosyal bağ gücün var! Çevrendeki insanlarla olan iletişimin sana huzur ve güçlü bir aidiyet kazandırıyor.'
      : fallbackScore <= 50
      ? 'Sosyal hayatında genel olarak dengeli bir dönemdesin. Sevdiklerinle yapacağın küçük ve samimi paylaşımlar sana çok iyi gelecektir.'
      : fallbackScore <= 75
      ? 'Son günlerde biraz içine çekilmiş ve insanlarla arandaki mesafeyi açmış olabilirsin. Küçük adımlarla bağlarını tazeleyebilirsin.'
      : 'Yoğun bir yalnızlık veya kopukluk hissettiğin bir süreçtesin. Kendine şefkat gösterip güvendiğin bir dostuna ulaşmak iyi bir ilk adım olacaktır.';

  res.json({
    score: fallbackScore,
    levelLabel: getFallbackLevelLabel(fallbackScore),
    summary,
    motivationQuote: quote,
    motivationAuthor: author,
    tasks: getFallbackTasks(fallbackScore),
  } satisfies AiAnalysisResult);
});

app.post('/api/ai/weekly-plan', async (req, res) => {
  const score = Math.max(0, Math.min(100, Number(req.body?.score ?? 50)));
  const userPreferences = String(req.body?.userPreferences ?? '');
  const previousReview: string | null = req.body?.previousReview ?? null;
  const previousScore: number | null = typeof req.body?.previousScore === 'number' ? req.body.previousScore : null;
  const completedTasksSummary = String(req.body?.completedTasksSummary ?? '');
  const uncompletedTasksSummary = String(req.body?.uncompletedTasksSummary ?? '');
  const difficultyPreference: string | null = req.body?.difficultyPreference ?? null;
  const preferredCategory: string | null = req.body?.preferredCategory ?? null;
  const easyTasksSummary = String(req.body?.easyTasksSummary ?? '');
  const hardTasksSummary = String(req.body?.hardTasksSummary ?? '');
  const challengeReasons = String(req.body?.challengeReasons ?? '');
  const easyCategories: string[] = Array.isArray(req.body?.easyCategories) ? req.body.easyCategories : [];
  const hardCategories: string[] = Array.isArray(req.body?.hardCategories) ? req.body.hardCategories : [];

  let trendSummary = 'İlk haftalık ölçüm (önceki hafta verisi yok).';
  if (previousScore !== null) {
    const diff = score - previousScore;
    if (diff <= -5) {
      trendSummary = `İyileşme trendi var (Önceki skor: ${previousScore} -> Yeni skor: ${score}). Kullanıcı sosyal olarak daha iyi hissediyor; bağları derinleştiren bir adım ileri görevler verebilirsin.`;
    } else if (diff >= 5) {
      trendSummary = `Zorlanma / Yalnızlık artışı var (Önceki skor: ${previousScore} -> Yeni skor: ${score}). Baskıyı tamamen azalt; çok daha şefkatli, düşük enerjili, evde veya güvenli alanda yapılabilen 1-2 dakikalık adımlar seç.`;
    } else {
      trendSummary = `Durum stabil seyrediyor (Önceki skor: ${previousScore} -> Yeni skor: ${score}). Mevcut ritmi koruyan sürdürülebilir mikro-adımlar üret.`;
    }
  }

  const categoryHint = preferredCategory?.trim()
    ? `Kullanıcı özellikle '${preferredCategory}' türündeki adımların kendisine daha iyi geldiğini belirtti; yeni haftada bu türe hafifçe biraz daha fazla yer ver.`
    : 'Kategorileri dengeli dağıt.';

  const prompt = `Kullanıcı için bugünden başlayarak önümüzdeki 7 gün boyunca uygulanacak kişisel sosyal gelişim ve denge programı hazırla.
Güncel Yalnızlık Skoru: ${score} / 100 (0 = en düşük yalnızlık, 100 = en yüksek yalnızlık)
Durum Değişim Trendi: ${trendSummary}
Kullanıcı Tercihleri / Zorluk Yönlendirmesi: "${userPreferences.trim() || 'Genel sosyal denge'}"
Tercih Edilen Adım Türü İpucu: ${categoryHint}
Önceki Hafta Değerlendirmesi: "${previousReview || 'İlk hafta başlangıcı'}"
Kullanıcının Yapmakta Zorlanmadığı (Rahat Bulduğu) Görevler: ${easyTasksSummary || 'Özel olarak işaretlenmedi.'}
Kullanıcının Zorlandığı Görevler: ${hardTasksSummary || 'Zorlanılan görev işaretlenmedi.'}
Zorlanma Nedenleri: ${challengeReasons || 'Belirtilmedi.'}
Geçen Hafta Tamamlanan Görevler ve Kullanıcı Notları:
${completedTasksSummary || 'Henüz tamamlanmış görev kaydı yok.'}
Geçen Hafta Tamamlanamayan / Atlanan Görevler:
${uncompletedTasksSummary || 'Tamamlanmayan görev yok.'}

ADAPTASYON KURALLARI:
- Kullanıcının zorlanmadığı görev türlerini ve olumlu deneyimlerini baz alarak güven verici devam adımları öner.
- Kullanıcının zorlandığı görevleri birebir tekrarlama; zorlanma nedenine ("zaman", "enerji", "çekinme", "büyük adım") göre bunları çok daha kısa, nazik ve ulaşılabilir alternatiflere dönüştür.
- Hafta sonu anketindeki zorluk ve adım türü tercihine hafifçe uyum sağla ancak sağlıklı çeşitliliği koru.
- Sabit Pazartesi-Pazar günü adı YAZMA; program kullanıcının değerlendirmeyi yaptığı günden itibaren "1. Gün" .. "7. Gün" olarak akacaktır.

GEREKSİNİMLER:
1. Haftalık Ana Hedef (mainGoal): Ulaşılabilir, şefkatli, motive edici 1 cümlelik haftalık ana amaç.
2. Odak Alanı (focusArea): "Sosyal Bağlar", "Dijital Farkındalık", "İçten İletişim" veya "Yeni Adımlar".
3. 7 Günlük Görevler (tasks): 1. Günden 7. Güne sıralı, zorlayıcı olmayan, gerçekçi 7 mikro eylem.
   Her görev için dayNumber (1-7), dayLabel ("1. Gün".."7. Gün"), title, 1-2 cümlelik açıklayıcı description ve category ("Sosyal", "Dijital Detoks", "Aktivite", "İlk Adım") belirle.`;

  const ai = getAiClient();
  if (ai) {
    try {
      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          mainGoal: { type: Type.STRING },
          focusArea: { type: Type.STRING },
          tasks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                dayNumber: { type: Type.INTEGER },
                dayLabel: { type: Type.STRING },
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                category: { type: Type.STRING },
              },
              required: ['dayNumber', 'dayLabel', 'title', 'description', 'category'],
            },
          },
        },
        required: ['mainGoal', 'focusArea', 'tasks'],
      };

      const aiRes = await generateWithTimeout(
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
        14000
      );

      const rawText = aiRes.text;
      if (rawText && rawText.trim()) {
        const json = JSON.parse(cleanJson(rawText));
        const tasks: GeneratedWeeklyTask[] = Array.isArray(json.tasks)
          ? json.tasks.map((obj: any, i: number) => ({
              dayNumber: Number(obj?.dayNumber) || i + 1,
              dayLabel: String(obj?.dayLabel || `${i + 1}. Gün`),
              title: String(obj?.title || ''),
              description: String(obj?.description || ''),
              category: String(obj?.category || 'Sosyal'),
            }))
          : [];

        if (tasks.length === 7 && json.mainGoal) {
          res.json({
            mainGoal: String(json.mainGoal),
            focusArea: String(json.focusArea || 'Sosyal Bağlar'),
            tasks,
          } satisfies GeneratedWeeklyPlan);
          return;
        }
      }
    } catch (err) {
      console.warn('AI weekly plan fallback triggered:', err instanceof Error ? err.message : err);
    }
  }

  res.json(
    getFallbackWeeklyPlan({
      score,
      difficultyPreference,
      preferredCategory,
      easyCategories,
      hardCategories,
    })
  );
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sosyal Pusula server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
