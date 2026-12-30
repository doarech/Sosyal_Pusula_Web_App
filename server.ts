import express from 'express';
import { AiGate, AiBusyError, isQuotaError } from './server/aiGate.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import type {
  AiAnalysisResult,
  AiLearnedProfile,
  DynamicQuestion,
  GeneratedTask,
  GeneratedWeeklyPlan,
  GeneratedWeeklyTask,
  QuestionResponse,
} from './src/types/models.ts';
import {
  calibrateAiScore,
  computeObjectiveLikertSummary,
  getLevelLabelForScore,
} from './src/utils/scoreCalibration.ts';
import {
  analyzePlanTaskNovelty,
  type TaskSummaryLike,
} from './src/utils/taskNovelty.ts';
import { sanitizeAiLearnedProfile } from './src/utils/userLearningProfile.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadLocalEnvFile() {
  try {
    const envPath = path.join(__dirname, '.env');
    if (!fs.existsSync(envPath)) return;
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]?.trim() && val) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore when .env is unreadable
  }
}

loadLocalEnvFile();

const IS_PROD = process.env.NODE_ENV === 'production';
const PORT = IS_PROD ? (Number(process.env.PORT) || 3000) : 3000;

function getAiClient(): GoogleGenAI | null {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.MY_GEMINI_API_KEY?.trim() ||
    process.env.API_KEY?.trim();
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

function parseRecentCompletedTasks(raw: unknown): TaskSummaryLike[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item: any) => ({
      title: String(item?.title ?? '').trim().slice(0, 180),
      category: String(item?.category ?? '').trim().slice(0, 48),
    }))
    .filter((t) => t.title.length > 0)
    .slice(0, 25);
}

function buildCompletedTaskNoveltySection(
  completedHistory: TaskSummaryLike[],
  extraRepeatedTitles: string[]
): string {
  const parts: string[] = [];

  if (completedHistory.length > 0) {
    parts.push(
      `TEKRAR ÖNLEME VE YENİLİK KURALI (ÇOK ÖNEMLİ): Kullanıcının önceki haftalarda zaten tamamladığı aşağıdaki görevlerin birebir aynısını veya ufak kelime değişiklikleriyle çok benzer türevlerini — kullanıcının güncel notu veya durumu bunu gerçekten zorunlu kılmadığı sürece — yeni haftada TEKRAR VERME (benzer görevleri en aza indir). Bunun yerine aynı hedefi destekleyen taze, farklı ve yaratıcı mikro-adımlar öner:\n${completedHistory
        .map((t) => `- ${t.category ? `[${t.category}] ` : ''}${t.title}`)
        .join('\n')}`
    );
  }

  if (extraRepeatedTitles.length > 0) {
    parts.push(
      `HEDEF DEĞİŞİM (TEKRARLARI YENİLE): Aşağıdaki başlıklar önceki tamamlanan görevlerle veya aynı haftadaki diğer adımlarla çok benziyor; gerekli değilse bunları mutlaka farklı ve özgün alternatiflerle değiştir:\n${extraRepeatedTitles
        .map((title) => `- ${title}`)
        .join('\n')}`
    );
  }

  return parts.join('\n\n');
}

function parseLearningContextText(raw: unknown): string {
  return String(raw ?? '').trim().slice(0, 6500);
}

const LEARNED_PROFILE_SCHEMA = {
  type: Type.OBJECT,
  description:
    'Evolving persistent personal profile capturing what the AI has learned about this specific user across weeks.',
  properties: {
    personaSummary: {
      type: Type.STRING,
      description: '2-3 concise Turkish sentences describing key behavioral patterns and social needs of this user.',
    },
    preferredRhythm: {
      type: Type.STRING,
      description: '1 short Turkish sentence on what daily/weekly rhythm and pace fits this user best.',
    },
    adaptationRule: {
      type: Type.STRING,
      description: '1 concrete personalization rule for future plans and questions.',
    },
    effectiveStrategies: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 to 4 short Turkish items representing approaches/task styles that work well for this user.',
    },
    watchouts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '1 to 4 short Turkish items representing triggers, overwhelming tasks, or friction areas to avoid.',
    },
  },
  required: ['personaSummary', 'preferredRhythm', 'adaptationRule', 'effectiveStrategies', 'watchouts'],
};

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

// Limits apply to this server process only. Set from the actual AI Studio
// project quota before opening enrolment; these are conservative defaults.
function positiveInt(value: string | undefined, fallback: number, max: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? Math.min(n, max) : fallback;
}
// Capacity pilot defaults to the existing Flash-Lite model. Hydrogen remains
// available for quality comparison; do not silently switch models on quota.
const aiModel = process.env.AI_PRIMARY_MODEL === 'gemini-4-hydrogen'
  ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite';
const aiThinking = aiModel === 'gemini-4-hydrogen' ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL;
const aiGate = new AiGate({
  rpm: positiveInt(process.env.AI_REQUESTS_PER_MINUTE, aiModel === 'gemini-4-hydrogen' ? 4 : 10, 600),
  concurrency: positiveInt(process.env.AI_MAX_CONCURRENT, 3, 20),
  queueLimit: positiveInt(process.env.AI_QUEUE_LIMIT, 16, 100),
  waitMs: 25000,
  cooldownMs: 60000,
});

async function callStructuredModel(
  ai: GoogleGenAI,
  prompt: string,
  responseSchema: Record<string, unknown>
): Promise<string> {
  const invoke = (model: string, thinkingLevel: ThinkingLevel): Promise<string> =>
    aiGate.run(async () => {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema,
            thinkingConfig: { thinkingLevel },
            httpOptions: { timeout: 45000, retryOptions: { attempts: 1 } },
            automaticContinuation: false,
          },
        });
        const text = res.text ?? '';
        if (!text.trim()) throw new Error('Yapay zeka boş yanıt döndürdü.');
        JSON.parse(cleanJson(text));
        return text;
      } catch (err) {
        if (isQuotaError(err)) {
          aiGate.pause();
          throw new AiBusyError(aiGate.retrySeconds());
        }
        throw err;
      }
    });

  try {
    return await invoke(aiModel, aiThinking);
  } catch (err) {
    // A quota or queue refusal is deliberate backpressure: never immediately
    // launch more model calls. Do not retry timeouts or invalid credentials.
    if (err instanceof AiBusyError) throw err;
    const message = String(err instanceof Error ? err.message : err).toLowerCase();
    const status = Number((err as { status?: unknown })?.status);
    if (!(status === 503 || /\b503\b|unavailable|high demand|overloaded/.test(message) ||
          err instanceof SyntaxError || message.includes('boş yanıt'))) throw err;
    await new Promise(resolve => setTimeout(resolve, 1500 + Math.random() * 1000));
    return invoke(aiModel, aiThinking);
  }
}

function sendAiError(res: express.Response, err: unknown, defaultMessage: string) {
  if (err instanceof AiBusyError) {
    res.set('Retry-After', String(err.retryAfterSeconds));
    res.status(429).json({
      error: 'Şu anda çok sayıda kişi değerlendirme yapıyor veya yapay zekâ kotası dolu. Yanıtlarını koruyup yaklaşık 1 dakika sonra tekrar dene. Günlük kota dolduysa daha sonra denemen gerekebilir.',
      retryAfterSeconds: err.retryAfterSeconds,
    });
    return;
  }
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const lower = rawMessage.toLocaleLowerCase('en-US');

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    /\b(?:401|403)\b/.test(lower)
  ) {
    res.status(500).json({
      error:
        'Gemini API anahtarı geçersiz veya yetkisiz görünüyor. Lütfen Ayarlar > Gizli Anahtarlar (Settings > Secrets) bölümünden API anahtarını kontrol et.',
    });
    return;
  }

  if (
    lower.includes('resource_exhausted') ||
    lower.includes('resource exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    /\b429\b/.test(lower)
  ) {
    res.set('Retry-After', '60');
    res.status(429).json({
      error: 'Gemini API kullanım kotası veya hız sınırı aşıldı. Lütfen kısa bir süre bekleyip tekrar dene.',
    });
    return;
  }

  if (
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    /\b503\b/.test(lower)
  ) {
    res.status(500).json({
      error: 'Yapay zeka servisi şu anda geçici yoğunluk yaşıyor. Lütfen birkaç saniye sonra tekrar dene.',
    });
    return;
  }

  if (lower.includes('timeout') || lower.includes('deadline exceeded') || /\b504\b/.test(lower)) {
    res.status(500).json({
      error: 'Yapay zeka yanıt süresi aşıldı. Lütfen tekrar dene.',
    });
    return;
  }

  res.status(500).json({
    error: defaultMessage,
  });
}

function sendMissingApiKeyError(res: express.Response) {
  res.status(500).json({
    error:
      'Yapay zeka servisi için GEMINI_API_KEY sunucu ortamında tanımlı değil. Lütfen Ayarlar > Gizli Anahtarlar (Settings > Secrets) bölümünden GEMINI_API_KEY ekleyip uygulamayı yeniden başlat.',
  });
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(getAiClient()),
  });
});

app.post('/api/ai/questions', async (req, res) => {
  const avoidQuestions: string[] = Array.isArray(req.body?.avoidQuestions)
    ? req.body.avoidQuestions.map((q: unknown) => String(q ?? '').trim()).filter(Boolean)
    : [];
  const userLearningContext = parseLearningContextText(req.body?.userLearningContext);
  const previousLearnedProfile = sanitizeAiLearnedProfile(req.body?.aiLearnedProfile);

  const ai = getAiClient();
  if (!ai) {
    sendMissingApiKeyError(res);
    return;
  }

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

    const personalizationBlock =
      userLearningContext || previousLearnedProfile
        ? `KİŞİYE ÖZEL ÖĞRENME BAĞLAMI (Soruları gizlice kişiselleştirmek için kullan):
${userLearningContext || previousLearnedProfile?.personaSummary || ''}
- UYARLAMA TALİMATI: Kullanıcının son skor eğilimini, ekran hassasiyetini, geçmiş görev yansımalarını ve zorlanma nedenlerini göz önünde bulundurarak 5 temadaki soruların açısını bu kişinin gerçek yaşamına duyarlı seç (örneğin ekran sonrası duygular, hafta sonu enerjisi veya yüz yüze temas rahatlığı). ANCAK soru cümlelerinde kullanıcının özel notunu ifşa etme ve YÖNLENDİRİCİ OLMA; sorular her zamanki gibi %100 tarafsız ve nötr olsun.`
        : '';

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

${personalizationBlock ? `${personalizationBlock}\n\n` : ''}5. SEÇENEKLERİN SORUYLA GRAMER VE TARAFSIZ DENGE UYUMU:
Her soru için tam olarak 5 adet seçenek (options) üret. Seçenekler sorunun soru köküne gramer ve anlam açısından TAM UYUMLU, dengeli ve en azdan (indeks 0) en çoğa (indeks 4) sıralı olmalıdır:
- "kaç kere / kaç kez / ne kadar sık" -> ["Hiç olmadı", "1-2 kere", "Birkaç kere", "Çok sık", "Neredeyse her gün"]
- "hissediyor musun / hissediyorsun / var mı" -> ["Hiç", "Çok az", "Kısmen", "Büyük ölçüde", "Tamamen"]
- "ne sıklıkla / olur mu" -> ["Hiçbir zaman", "Çok nadir", "Ara sıra", "Çoğu zaman", "Her zaman"]
- Katılma / değerlendirme sorusu -> ["Kesinlikle katılmıyorum", "Katılmıyorum", "Kararsızım", "Katılıyorum", "Tamamen katılıyorum"]

isPositive KURALI:
- İndeks 4 seçildiğinde yüksek sosyal bağ, aidiyet, destek veya huzur ifade ediyorsa: true
- İndeks 4 seçildiğinde yüksek yalnızlık, yabancılaşma, kopukluk veya boşluk ifade ediyorsa: false

Çıktıyı JSON şemasına uygun olarak ("questions" dizisi içinde tam 5 soru: id, theme, text, isPositive, options) döndür.`;

    const rawText = await callStructuredModel(ai, prompt, responseSchema);
    return parseGeneratedQuestionsJson(rawText);
  };

  try {
    const firstAttempt = await requestSet([]);
    const hasHistoryRepeat =
      avoidQuestions.length > 0 && firstAttempt.some((q) => isDuplicateOrTooSimilar(q.text, avoidQuestions));
    const distinctThemes = new Set(firstAttempt.map((q) => normalizeTurkish(q.theme)).filter(Boolean)).size;

    let finalQuestions = firstAttempt;
    if (firstAttempt.length < 3 || hasHistoryRepeat || (distinctThemes >= 1 && distinctThemes <= 4)) {
      try {
        const secondAttempt = await requestSet(firstAttempt.map((q) => q.text));
        if (secondAttempt.length >= firstAttempt.length) {
          finalQuestions = secondAttempt;
        }
      } catch (retryErr) {
        if (firstAttempt.length < 3) throw retryErr;
        console.warn('Question refinement skipped, returning first live AI set:', retryErr instanceof Error ? retryErr.message : retryErr);
      }
    }

    if (finalQuestions.length < 3) {
      throw new Error('Yapay zeka yeterli sayıda özgün soru üretemedi.');
    }

    res.json({ questions: finalQuestions });
  } catch (err) {
    console.error('AI questions error:', err instanceof Error ? err.message : err);
    sendAiError(res, err, 'Sorular yapay zeka tarafından oluşturulamadı.');
  }
});

app.post('/api/ai/evaluate', async (req, res) => {
  const responses: QuestionResponse[] = Array.isArray(req.body?.responses) ? req.body.responses : [];
  const screenHours = Number(req.body?.screenHours ?? 4.0);
  const userNotes = String(req.body?.userNotes ?? '');

  const ai = getAiClient();
  if (!ai) {
    sendMissingApiKeyError(res);
    return;
  }

  const likertSummary = computeObjectiveLikertSummary(responses);

  const answersSummary = responses
    .map((r, idx) => {
      const itemScore = likertSummary.itemScores[idx];
      const optPart =
        r.selectedOptionIndex !== null
          ? `Seçenek: ${r.answerText} (indeks ${r.selectedOptionIndex}/4, isPositive=${r.question.isPositive}, madde yalnızlık puanı=${itemScore}/100)`
          : `Serbest Yazı: ${r.answerText}`;
      const notePart = r.customNote?.trim() ? ` | Ek Not: ${r.customNote}` : '';
      return `- Soru: "${r.question.text}" -> ${optPart}${notePart}`;
    })
    .join('\n');

  const likertBaselineText =
    likertSummary.rawLikertScore !== null
      ? `Çoktan Seçmeli Maddelerin Objektif Yalnızlık Ortalaması: ${likertSummary.rawLikertScore} / 100 (${likertSummary.answeredOptionCount} madde)`
      : 'Tüm yanıtlar serbest metin olarak verildi.';

  const prompt = `Kullanıcı bir sosyal refah ve yalnızlık ölçeğini tamamladı.
Ekran Süresi: ${screenHours} saat
Genel Kullanıcı Duygu Notu: "${userNotes.trim() ? userNotes : 'Belirtilmedi'}"
${likertBaselineText}
Kullanıcının Soru Bazlı Yanıtları ve Özel Yazdığı Açıklamalar:
${answersSummary}

SKORLAMA KURALI (0 ile 100 Tam Ölçek - 85 Sınırı Yok):
- 0 PUAN: En düşük yalnızlık, en güçlü sosyal bağlar, yüksek aidiyet.
- 100 PUAN: En şiddetli yalnızlık ve derin izolasyon.
- 0 - 25: "Düşük Yalnızlık (İyi)" (Güçlü bağlar, canlı iletişim).
- 26 - 50: "Orta Seviye" (Sosyal denge yerinde, ufak iniş çıkışlar).
- 51 - 75: "Yüksek Yalnızlık" (İçine kapanma, kopukluk hissi).
- 76 - 100: "Şiddetli Yalnızlık" (Derin izolasyon).
- ÖNEMLİ KALİBRASYON: 0-100 ölçeğinin tamamını kullan, yüksek skorları 85 civarında sıkıştırma! Çoktan seçmeli maddelerin objektif ortalaması 90-100 arasındaysa (kullanıcı tüm sorularda en yalnız seçenekleri seçtiyse) ve serbest notlar bunu açıkça tersine çevirmiyorsa skorun **92 ile 100** arasında (yoğun ekran süresi veya yalnızlık notu varsa **96-100**) olmalıdır. Aynı şekilde ortalama 0-10 arasındaysa skor **0-10** aralığında olmalıdır.

ÖNEMLİ: Kullanıcının soru bazında kendi yazdığı özel serbest metinleri ve hislerini DİKKATE AL; durumu özetlerken ve öneri üretirken bu yazılan detaylara bizzat değin!
Klinik tanı veya tıbbi teşhis koyma; şefkatli bir sosyal koç gibi yaklaş.

GÖREVİN:
1. Puanı 0 ile 100 arasında hesapla (score: tamsayı).
2. Seviye etiketini belirle ("Düşük Yalnızlık (İyi)", "Orta Seviye", "Yüksek Yalnızlık", "Şiddetli Yalnızlık").
3. Şefkatli, kullanıcının yazdığı detayları anlayan 2-3 cümlelik samimi Türkçe durum özeti (summary) yaz.
4. 3 adet uygulanabilir mikro-görev (tasks) oluştur. Birisi mutlaka 'cümleye dökme' önerisi olsun. Her görevin category alanı ("İlk Adım", "Sosyal", "Dijital Detoks", "Aktivite") olsun.
5. Gerçek bir düşünürden/yazardan motivasyon sözü (motivationQuote) ve sahibini (motivationAuthor) ekle.

Çıktıyı SADECE JSON formatında ver.`;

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

  try {
    const rawText = await callStructuredModel(ai, prompt, responseSchema);
    const json = JSON.parse(cleanJson(rawText));

    const parsedScore = Number(json?.score);
    if (!Number.isFinite(parsedScore)) {
      throw new Error('Yapay zeka geçerli bir skor üretmedi.');
    }
    const score = calibrateAiScore({
      aiScore: parsedScore,
      responses,
      screenHours,
      userNotes,
    });

    const levelLabel = getLevelLabelForScore(score);
    const summary = String(json?.summary ?? '').trim();
    const motivationQuote = String(json?.motivationQuote ?? '').trim();
    const motivationAuthor = String(json?.motivationAuthor ?? '').trim();
    const tasks: GeneratedTask[] = Array.isArray(json?.tasks)
      ? json.tasks
          .filter((t: any) => String(t?.title ?? '').trim().length > 0)
          .map((t: any) => ({
            title: String(t.title).trim(),
            category: String(t.category ?? '').trim() || 'İlk Adım',
          }))
      : [];

    if (!levelLabel || !summary || !motivationQuote || !motivationAuthor || tasks.length === 0) {
      throw new Error('Yapay zeka analiz yanıtı eksik alanlar içeriyor.');
    }

    const result: AiAnalysisResult = {
      score,
      levelLabel,
      summary,
      motivationQuote,
      motivationAuthor,
      tasks,
    };
    res.json(result);
  } catch (err) {
    console.error('AI evaluation error:', err instanceof Error ? err.message : err);
    sendAiError(res, err, 'Analiz ve öneriler yapay zeka tarafından oluşturulamadı.');
  }
});

app.post('/api/ai/complete-check-in', async (req, res) => {
  const responses: QuestionResponse[] = Array.isArray(req.body?.responses) ? req.body.responses : [];
  const screenHours = Number(req.body?.screenHours ?? 4.0);
  const userNotes = String(req.body?.userNotes ?? '');
  const userPreferences = String(req.body?.userPreferences ?? '');
  const previousReview: string | null = req.body?.previousReview ?? null;
  const previousScore: number | null = typeof req.body?.previousScore === 'number' ? req.body.previousScore : null;
  const completedTasksSummary = String(req.body?.completedTasksSummary ?? '');
  const uncompletedTasksSummary = String(req.body?.uncompletedTasksSummary ?? '');
  const recentCompletedTasks = parseRecentCompletedTasks(req.body?.recentCompletedTasks);
  const userLearningContext = parseLearningContextText(req.body?.userLearningContext);
  const learningDataPointsUsed = Math.max(0, Math.round(Number(req.body?.learningDataPointsUsed ?? 0) || 0));

  const ai = getAiClient();
  if (!ai) {
    sendMissingApiKeyError(res);
    return;
  }

  const likertSummary = computeObjectiveLikertSummary(responses);

  const answersSummary = responses
    .map((r, idx) => {
      const itemScore = likertSummary.itemScores[idx];
      const optPart =
        r.selectedOptionIndex !== null
          ? `Seçenek: ${r.answerText} (indeks ${r.selectedOptionIndex}/4, isPositive=${r.question.isPositive}, madde yalnızlık puanı=${itemScore}/100)`
          : `Serbest Yazı: ${r.answerText}`;
      const notePart = r.customNote?.trim() ? ` | Ek Not: ${r.customNote}` : '';
      return `- Soru: "${r.question.text}" -> ${optPart}${notePart}`;
    })
    .join('\n');

  const likertBaselineText =
    likertSummary.rawLikertScore !== null
      ? `Çoktan Seçmeli Maddelerin Objektif Yalnızlık Ortalaması: ${likertSummary.rawLikertScore} / 100 (${likertSummary.answeredOptionCount} madde)`
      : 'Tüm yanıtlar serbest metin olarak verildi.';

  const previousScoreContext =
    previousScore !== null
      ? `Önceki Haftalık Yalnızlık Skoru: ${previousScore} / 100 (Yeni skoru belirledikten sonra değişim trendine göre görev zorluğunu uyarla.)`
      : 'İlk haftalık ölçüm (önceki hafta verisi yok).';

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
      weeklyPlan: {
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
      },
      learnedProfile: LEARNED_PROFILE_SCHEMA,
    },
    required: [
      'score',
      'levelLabel',
      'summary',
      'motivationQuote',
      'motivationAuthor',
      'tasks',
      'weeklyPlan',
      'learnedProfile',
    ],
  };

  const generateCheckInBundle = async (
    extraRepeatedTitles: string[]
  ): Promise<{
    analysis: AiAnalysisResult;
    weeklyPlan: GeneratedWeeklyPlan;
    learnedProfile: AiLearnedProfile | null;
  }> => {
    const noveltyRule = buildCompletedTaskNoveltySection(recentCompletedTasks, extraRepeatedTitles);
    const prompt = `Kullanıcı haftalık sosyal refah ve yalnızlık değerlendirmesini tamamladı. Bu kullanıcının TÜM geçmiş verilerini ve önceki öğrenmeleri birleştirerek kişiyi tanıyan, kişiye özel algoritma mantığıyla hem kapsamlı analizi, hem 7 günlük kişisel gelişim planını, hem de güncellenmiş "learnedProfile" (Öğrenilen Kişi Belleği) çıktısını üret.

GÜNCEL TEST VE KULLANICI VERİLERİ:
- Günlük Ekran Süresi: ${screenHours} saat
- Genel Kullanıcı Duygu Notu: "${userNotes.trim() ? userNotes : 'Belirtilmedi'}"
- ${likertBaselineText}
- ${previousScoreContext}
- Kullanıcı Tercihleri / Zorluk Yönlendirmesi: "${userPreferences.trim() || 'Genel sosyal denge'}"
- Önceki Hafta Değerlendirmesi: "${previousReview || 'İlk hafta başlangıcı'}"
- Geçen Hafta Tamamlanan Görevler: ${completedTasksSummary || 'Henüz tamamlanmış görev kaydı yok.'}
- Geçen Hafta Tamamlanamayan Görevler: ${uncompletedTasksSummary || 'Tamamlanmayan görev yok.'}
- Soru Bazlı Yanıtlar ve Özel Açıklamalar:
${answersSummary}

${userLearningContext ? `${userLearningContext}\n\n` : ''}${noveltyRule ? `${noveltyRule}\n\n` : ''}SKORLAMA KURALI (0 ile 100 Tam Ölçek - 85 Sınırı Yok):
- 0 PUAN: En düşük yalnızlık, en güçlü sosyal bağlar, yüksek aidiyet.
- 100 PUAN: En şiddetli yalnızlık ve derin izolasyon.
- 0 - 25: "Düşük Yalnızlık (İyi)"
- 26 - 50: "Orta Seviye"
- 51 - 75: "Yüksek Yalnızlık"
- 76 - 100: "Şiddetli Yalnızlık"
- ÖNEMLİ KALİBRASYON: 0-100 ölçeğinin tamamını kullan, yüksek skorları 85 civarında sıkıştırma! Çoktan seçmeli maddelerin objektif ortalaması 90-100 arasındaysa ve serbest notlar bunu tersine çevirmiyorsa nihai skor **92 ile 100** arasında (yüksek ekran süresi veya yalnızlık notu varsa **96-100**) olmalıdır. Aynı şekilde ortalama 0-10 arasındaysa skor **0-10** aralığında olmalıdır.

KİŞİYE ÖZEL ÖĞRENME & UYARLAMA KURALLARI:
- Yukarıdaki "KİŞİYE ÖZEL ÖĞRENME DOSYASI"ndaki çok haftalı eğilimleri, ekran hassasiyetini, en başarılı ve en zorlanılan görev kategorilerini, verimli/aksayan günleri ve kullanıcının kendi yazdığı görev yansıma notlarını AKTİF olarak kullan:
  * Kullanıcının yüksek performans gösterdiği kategori ve ritimle uyumlu adımlar kur; aksayan günlerde baskıyı azalt.
  * Tekrar eden engelleri ("zaman", "enerji", "çekinme" vb.) aşan özel tasarımlar yap (ör. zaman darlığında 2-3 dakikalık, çekinmede düşük riskli adımlar).
  * Ekran hassasiyeti yüksekse dijital detoksu katı yasak olarak değil, yerine keyifli analog temas koyarak sun.
- Kullanıcının serbest yazdığı metinleri ve duygusal notlarını mutlaka dikkate al; özet ve önerilerde bunlara doğrudan değin.
- Klinik tanı veya tıbbi teşhis koyma; şefkatli, destekleyici bir sosyal koç yaklaşımı kullan.
- 7 günlük planda sabit Pazartesi-Pazar günü adı YAZMA; görevler "1. Gün" .. "7. Gün" olarak sıralansın ve birbirinden farklı olsun.

ÜRETİLECEK JSON ALANLARI:
1. score (tamsayı 0-100), levelLabel, summary (2-3 cümle samimi Türkçe özet), motivationQuote (gerçek bir düşünür/yazardan), motivationAuthor, tasks (3 adet günlük mikro-görev; biri mutlaka 'cümleye dökme' önerisi olsun; category: "İlk Adım", "Sosyal", "Dijital Detoks" veya "Aktivite").
2. weeklyPlan: mainGoal (1 cümle), focusArea ("Sosyal Bağlar", "Dijital Farkındalık", "İçten İletişim" veya "Yeni Adımlar"), tasks (tam 7 adet görev: dayNumber 1..7, dayLabel "1. Gün".."7. Gün", title, 1 cümlelik description, category).
3. learnedProfile: Bu test, kullanıcının yazdığı tüm notlar ve önceki öğrenmelerin birleşiminden çıkan güncel kişi öğrenme belleği (personaSummary, preferredRhythm, adaptationRule, effectiveStrategies[2-4], watchouts[1-4]).`;

    const rawText = await callStructuredModel(ai, prompt, responseSchema);
    const json = JSON.parse(cleanJson(rawText));

    const parsedScore = Number(json?.score);
    if (!Number.isFinite(parsedScore)) {
      throw new Error('Yapay zeka geçerli bir skor üretmedi.');
    }
    const score = calibrateAiScore({
      aiScore: parsedScore,
      responses,
      screenHours,
      userNotes,
    });

    const levelLabel = getLevelLabelForScore(score);
    const summary = String(json?.summary ?? '').trim();
    const motivationQuote = String(json?.motivationQuote ?? '').trim();
    const motivationAuthor = String(json?.motivationAuthor ?? '').trim();
    const tasks: GeneratedTask[] = Array.isArray(json?.tasks)
      ? json.tasks
          .filter((t: any) => String(t?.title ?? '').trim().length > 0)
          .map((t: any) => ({
            title: String(t.title).trim(),
            category: String(t.category ?? '').trim() || 'İlk Adım',
          }))
      : [];

    const wp = json?.weeklyPlan;
    const mainGoal = String(wp?.mainGoal ?? '').trim();
    const focusArea = String(wp?.focusArea ?? '').trim();
    const weeklyTasks: GeneratedWeeklyTask[] = Array.isArray(wp?.tasks)
      ? wp.tasks
          .filter((obj: any) => String(obj?.title ?? '').trim().length > 0 && String(obj?.description ?? '').trim().length > 0)
          .map((obj: any, i: number) => ({
            dayNumber: Number(obj?.dayNumber) || i + 1,
            dayLabel: String(obj?.dayLabel ?? '').trim() || `${i + 1}. Gün`,
            title: String(obj.title).trim(),
            description: String(obj.description).trim(),
            category: String(obj?.category ?? '').trim() || 'Sosyal',
          }))
      : [];

    const learnedProfile = sanitizeAiLearnedProfile({
      ...(json?.learnedProfile ?? {}),
      updatedAtMs: Date.now(),
      dataPointsUsed: Math.max(1, learningDataPointsUsed + responses.length),
    });

    if (
      !levelLabel ||
      !summary ||
      !motivationQuote ||
      !motivationAuthor ||
      tasks.length === 0 ||
      !mainGoal ||
      !focusArea ||
      weeklyTasks.length !== 7
    ) {
      throw new Error('Yapay zeka değerlendirme ve haftalık plan yanıtı eksik alanlar içeriyor.');
    }

    return {
      analysis: {
        score,
        levelLabel,
        summary,
        motivationQuote,
        motivationAuthor,
        tasks,
      },
      weeklyPlan: {
        mainGoal,
        focusArea,
        tasks: weeklyTasks,
      },
      learnedProfile,
    };
  };

  try {
    let bestBundle = await generateCheckInBundle([]);
    const firstReport = analyzePlanTaskNovelty(
      [...bestBundle.weeklyPlan.tasks, ...bestBundle.analysis.tasks],
      recentCompletedTasks
    );

    if (firstReport.totalOverlapCount > 0) {
      try {
        const refined = await generateCheckInBundle([
          ...firstReport.repeatedFromHistory,
          ...firstReport.internalDuplicates,
        ]);
        const secondReport = analyzePlanTaskNovelty(
          [...refined.weeklyPlan.tasks, ...refined.analysis.tasks],
          recentCompletedTasks
        );
        if (secondReport.totalOverlapCount < firstReport.totalOverlapCount) {
          bestBundle = refined;
        }
      } catch (refineErr) {
        console.warn(
          'Task novelty refinement skipped for complete-check-in:',
          refineErr instanceof Error ? refineErr.message : refineErr
        );
      }
    }

    res.json(bestBundle);
  } catch (err) {
    console.error('AI complete-check-in error:', err instanceof Error ? err.message : err);
    sendAiError(res, err, 'Değerlendirme ve haftalık plan yapay zeka tarafından oluşturulamadı.');
  }
});

app.post('/api/ai/weekly-plan', async (req, res) => {
  const score = Math.max(0, Math.min(100, Number(req.body?.score ?? 50)));
  const userPreferences = String(req.body?.userPreferences ?? '');
  const previousReview: string | null = req.body?.previousReview ?? null;
  const previousScore: number | null = typeof req.body?.previousScore === 'number' ? req.body.previousScore : null;
  const completedTasksSummary = String(req.body?.completedTasksSummary ?? '');
  const uncompletedTasksSummary = String(req.body?.uncompletedTasksSummary ?? '');
  const recentCompletedTasks = parseRecentCompletedTasks(req.body?.recentCompletedTasks);
  const preferredCategory: string | null = req.body?.preferredCategory ?? null;
  const easyTasksSummary = String(req.body?.easyTasksSummary ?? '');
  const hardTasksSummary = String(req.body?.hardTasksSummary ?? '');
  const challengeReasons = String(req.body?.challengeReasons ?? '');
  const nextWeekGoal = String(req.body?.nextWeekGoal ?? '').trim().slice(0, 600);
  const avoidTopics = String(req.body?.avoidTopics ?? '').trim().slice(0, 600);
  const digitalBalanceFocus = String(req.body?.digitalBalanceFocus ?? '').trim().slice(0, 200);
  const rawScreenGoal = Number(req.body?.screenTimeGoalHours);
  const screenTimeGoalHours =
    Number.isFinite(rawScreenGoal) && rawScreenGoal > 0 && rawScreenGoal <= 24
      ? Number(rawScreenGoal.toFixed(1))
      : null;
  const rawCurrentScreen = Number(req.body?.currentScreenHours);
  const currentScreenHours =
    Number.isFinite(rawCurrentScreen) && rawCurrentScreen >= 0 && rawCurrentScreen <= 24
      ? Number(rawCurrentScreen.toFixed(1))
      : null;
  const userLearningContext = parseLearningContextText(req.body?.userLearningContext);
  const learningDataPointsUsed = Math.max(0, Math.round(Number(req.body?.learningDataPointsUsed ?? 0) || 0));

  const ai = getAiClient();
  if (!ai) {
    sendMissingApiKeyError(res);
    return;
  }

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

  const digitalBalanceSummary = [
    currentScreenHours !== null ? `Mevcut günlük ekran ortalaması: ${currentScreenHours} saat.` : null,
    screenTimeGoalHours !== null ? `Sonraki hafta günlük ekran hedefi: ${screenTimeGoalHours} saat.` : null,
    digitalBalanceFocus ? `Dijital denge isteği: "${digitalBalanceFocus}".` : null,
  ]
    .filter(Boolean)
    .join(' ');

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
      learnedProfile: LEARNED_PROFILE_SCHEMA,
    },
    required: ['mainGoal', 'focusArea', 'tasks', 'learnedProfile'],
  };

  const generateWeeklyPlan = async (
    extraRepeatedTitles: string[]
  ): Promise<GeneratedWeeklyPlan & { learnedProfile: AiLearnedProfile | null }> => {
    const noveltyRule = buildCompletedTaskNoveltySection(recentCompletedTasks, extraRepeatedTitles);
    const prompt = `Kullanıcı için bugünden başlayarak önümüzdeki 7 gün boyunca uygulanacak kişisel sosyal gelişim ve denge programı hazırla ve kullanıcının öğrenilen profil belleğini ("learnedProfile") güncelle.
Güncel Yalnızlık Skoru: ${score} / 100 (0 = en düşük yalnızlık, 100 = en yüksek yalnızlık)
Durum Değişim Trendi: ${trendSummary}
Kullanıcı Tercihleri / Zorluk Yönlendirmesi: "${userPreferences.trim() || 'Genel sosyal denge'}"
Tercih Edilen Adım Türü İpucu: ${categoryHint}
Kullanıcının Sonraki Hafta İçin Özel Hedefi: "${nextWeekGoal || 'Özel bir hedef yazılmadı; sosyal dengeye odaklan.'}"
Kullanıcının Sonraki Hafta KAÇINMAK İstediği Konular / Görev Türleri: "${avoidTopics || 'Belirtilmedi.'}"
Dijital Denge & Ekran Süresi Hedefi: ${digitalBalanceSummary || 'Özel bir ekran hedefi belirtilmedi.'}
Önceki Hafta Değerlendirmesi: "${previousReview || 'İlk hafta başlangıcı'}"
Kullanıcının Yapmakta Zorlanmadığı (Rahat Bulduğu) Görevler: ${easyTasksSummary || 'Özel olarak işaretlenmedi.'}
Kullanıcının Zorlandığı Görevler: ${hardTasksSummary || 'Zorlanılan görev işaretlenmedi.'}
Zorlanma Nedenleri: ${challengeReasons || 'Belirtilmedi.'}
Geçen Hafta Tamamlanan Görevler ve Kullanıcı Notları:
${completedTasksSummary || 'Henüz tamamlanmış görev kaydı yok.'}
Geçen Hafta Tamamlanamayan / Atlanan Görevler ve Kullanıcı Notları:
${uncompletedTasksSummary || 'Tamamlanmayan görev yok.'}

${userLearningContext ? `${userLearningContext}\n\n` : ''}${noveltyRule ? `${noveltyRule}\n\n` : ''}KİŞİYE ÖZEL ALGORİTMA & ADAPTASYON KURALLARI:
- "KİŞİYE ÖZEL ÖĞRENME DOSYASI"ndaki çok haftalı eğilimleri, kategori başarı oranlarını, aksayan günleri, görev yansıma notlarını ve önceki öğrenmeleri doğrudan planına yansıt.
- Kullanıcının "Sonraki Hafta İçin Özel Hedefi" varsa haftalık ana amacı (mainGoal) ve en az 2-3 günlük mikro-adımı bu hedefe ulaşmayı kolaylaştıracak şekilde doğrudan kurgula.
- Kullanıcının "KAÇINMAK İstediği Konular / Görev Türleri" varsa bunlara KESİNLİKLE saygı göster; kaçınılması istenen ortam, kanal veya eylem türlerini yeni haftanın görevlerine koyma.
- Dijital Denge & Ekran Süresi Hedefi belirtilmişse (ör. ekran süresini azaltma veya akşam ekransız mola), "Dijital Detoks" veya ilgili adımları tam bu hedefe uyumlu kurgula; kullanıcı özel odak gerekmediğini belirttiyse ağır dijital detoks adımları dayatma.
- Kullanıcının zorlanmadığı görev türlerini ve olumlu deneyimlerini baz alarak güven verici devam adımları öner, ancak önceki haftalarda zaten tamamladığı adımların çok benzerlerini (gerekli olmadığı sürece) tekrar etme; yenilik ve tazelik sun.
- Kullanıcının zorlandığı görevleri birebir tekrarlama; zorlanma nedenine ("zaman", "enerji", "çekinme", "büyük adım") göre bunları çok daha kısa, nazik ve ulaşılabilir alternatiflere dönüştür.
- Hafta sonu anketindeki zorluk ve adım türü tercihine hafifçe uyum sağla ancak sağlıklı çeşitliliği koru.
- Sabit Pazartesi-Pazar günü adı YAZMA; program kullanıcının değerlendirmeyi yaptığı günden itibaren "1. Gün" .. "7. Gün" olarak akacaktır.

GEREKSİNİMLER:
1. Haftalık Ana Hedef (mainGoal): Ulaşılabilir, şefkatli, motive edici 1 cümlelik haftalık ana amaç.
2. Odak Alanı (focusArea): "Sosyal Bağlar", "Dijital Farkındalık", "İçten İletişim" veya "Yeni Adımlar".
3. 7 Günlük Görevler (tasks): 1. Günden 7. Güne sıralı, zorlayıcı olmayan, gerçekçi 7 mikro eylem.
   Her görev için dayNumber (1-7), dayLabel ("1. Gün".."7. Gün"), title, 1-2 cümlelik açıklayıcı description ve category ("Sosyal", "Dijital Detoks", "Aktivite", "İlk Adım") belirle.
4. Öğrenilen Kullanıcı Belleği (learnedProfile): Bu anket, geçmiş görev yansımaları, sonraki hafta hedefi, kaçınılacak konular, dijital denge tercihi ve çok haftalı davranış verileriyle güncellenen kalıcı öğrenme özetini (personaSummary, preferredRhythm, adaptationRule, effectiveStrategies[2-4], watchouts[1-4]) döndür.`;

    const rawText = await callStructuredModel(ai, prompt, responseSchema);
    const json = JSON.parse(cleanJson(rawText));

    const mainGoal = String(json?.mainGoal ?? '').trim();
    const focusArea = String(json?.focusArea ?? '').trim();
    const tasks: GeneratedWeeklyTask[] = Array.isArray(json?.tasks)
      ? json.tasks
          .filter((obj: any) => String(obj?.title ?? '').trim().length > 0 && String(obj?.description ?? '').trim().length > 0)
          .map((obj: any, i: number) => ({
            dayNumber: Number(obj?.dayNumber) || i + 1,
            dayLabel: String(obj?.dayLabel ?? '').trim() || `${i + 1}. Gün`,
            title: String(obj.title).trim(),
            description: String(obj.description).trim(),
            category: String(obj?.category ?? '').trim() || 'Sosyal',
          }))
      : [];

    const learnedProfile = sanitizeAiLearnedProfile({
      ...(json?.learnedProfile ?? {}),
      updatedAtMs: Date.now(),
      dataPointsUsed: Math.max(1, learningDataPointsUsed + 1),
    });

    if (tasks.length !== 7 || !mainGoal || !focusArea) {
      throw new Error('Yapay zeka 7 günlük planı eksiksiz oluşturamadı.');
    }

    return {
      mainGoal,
      focusArea,
      tasks,
      learnedProfile,
    };
  };

  try {
    let bestPlan = await generateWeeklyPlan([]);
    const firstReport = analyzePlanTaskNovelty(bestPlan.tasks, recentCompletedTasks);

    if (firstReport.totalOverlapCount > 0) {
      try {
        const refinedPlan = await generateWeeklyPlan([
          ...firstReport.repeatedFromHistory,
          ...firstReport.internalDuplicates,
        ]);
        const secondReport = analyzePlanTaskNovelty(refinedPlan.tasks, recentCompletedTasks);
        if (secondReport.totalOverlapCount < firstReport.totalOverlapCount) {
          bestPlan = refinedPlan;
        }
      } catch (refineErr) {
        console.warn(
          'Task novelty refinement skipped for weekly-plan:',
          refineErr instanceof Error ? refineErr.message : refineErr
        );
      }
    }

    res.json(bestPlan);
  } catch (err) {
    console.error('AI weekly plan error:', err instanceof Error ? err.message : err);
    sendAiError(res, err, 'Haftalık plan yapay zeka tarafından oluşturulamadı.');
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sosyal Pusula server running on http://0.0.0.0:${PORT}`);
  });
  server.requestTimeout = 180000;
  server.headersTimeout = 185000;
}

startServer();
