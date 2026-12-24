import type {
  AiLearnedProfile,
  CheckInEntity,
  DailyTaskEntity,
  WeeklyPlanEntity,
  WeeklyReviewEntity,
  WeeklyTaskEntity,
} from '../types/models';

export type AdaptiveDifficultyLevel = 'very_gentle' | 'gentle' | 'balanced' | 'growth';
export type ScoreTrendDirection = 'improving' | 'worsening' | 'stable' | 'insufficient';
export type LearningMaturity = 'new' | 'emerging' | 'established' | 'deep';

export interface CategoryAffinity {
  category: string;
  completed: number;
  total: number;
  completionRate: number;
  reflectionCount: number;
  easyMentions: number;
  hardMentions: number;
  affinityScore: number; // 0-100 composite preference & success score
}

export interface WeekdayStat {
  weekdayIndex: number; // 0 = Pazar ... 6 = Cumartesi
  label: string;
  completed: number;
  total: number;
  rate: number;
}

export interface ChallengeReasonStat {
  reason: string;
  count: number;
}

export interface ReflectionHighlight {
  source: 'weekly' | 'daily';
  category: string;
  title: string;
  note: string;
  isCompleted: boolean;
}

export interface ReviewVoiceHighlight {
  weekString: string;
  emotionalRating: number;
  helpfulTasksSummary: string;
  challengingTasksSummary: string;
  challengeReasons: string;
  socialChangeNote: string;
  nextWeekGoal: string;
  avoidTopics: string;
  screenTimeGoalHours: number | null;
  digitalBalanceFocus: string;
}

export interface BehavioralUserModel {
  dataPointsUsed: number;
  learningMaturity: LearningMaturity;
  checkInCount: number;
  planCount: number;
  reviewCount: number;
  totalTasksCount: number;
  completedTasksCount: number;
  overallCompletionRate: number;
  recentCompletionRate: number | null;
  scoreTrajectory: {
    latestScore: number | null;
    previousScore: number | null;
    avgScore: number | null;
    bestScore: number | null;
    worstScore: number | null;
    slopePerCheckIn: number | null;
    trend: ScoreTrendDirection;
    recentScores: number[];
  };
  screenSensitivity: {
    avgScreenHours: number | null;
    currentScreenHours: number | null;
    correlation: number | null;
    highScreenScoreDelta: number | null;
    impactLevel: 'high_risk' | 'moderate' | 'neutral' | 'insufficient';
    insightText: string;
  };
  categoryAffinities: CategoryAffinity[];
  strongestCategories: string[];
  frictionCategories: string[];
  temporalRhythm: {
    earlyWeekRate: number | null; // Days 1-3
    lateWeekRate: number | null; // Days 4-7
    bestDayNumbers: number[];
    bestWeekdays: string[];
    weakWeekdays: string[];
    weekdayStats: WeekdayStat[];
    preferredTimingLabel: string;
  };
  adaptiveCalibration: {
    level: AdaptiveDifficultyLevel;
    label: string;
    recommendedMaxMinutes: number;
    avgEmotionalRating: number | null;
    weightedEmotionalRating: number | null;
    rationale: string;
  };
  topChallengeReasons: ChallengeReasonStat[];
  recentReflections: ReflectionHighlight[];
  reviewHighlights: ReviewVoiceHighlight[];
  recentSummaryThemes: string[];
  recentFocusAreas: string[];
}

export interface BuildUserLearningModelInput {
  checkIns: CheckInEntity[];
  dailyTasks: DailyTaskEntity[];
  weeklyPlans: WeeklyPlanEntity[];
  weeklyTasks: WeeklyTaskEntity[];
  weeklyReviews: WeeklyReviewEntity[];
  trackedScreenHours?: number | null;
  hasScreenTrackingEnabled?: boolean;
}

const TURKISH_WEEKDAYS = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function clampRange(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function computePearsonCorrelation(xs: number[], ys: number[]): number | null {
  if (xs.length < 5 || xs.length !== ys.length) return null;
  const n = xs.length;
  const sumX = xs.reduce((a, b) => a + b, 0);
  const sumY = ys.reduce((a, b) => a + b, 0);
  const sumX2 = xs.reduce((a, b) => a + b * b, 0);
  const sumY2 = ys.reduce((a, b) => a + b * b, 0);
  let sumXY = 0;
  for (let i = 0; i < n; i++) sumXY += xs[i] * ys[i];

  const denom = Math.sqrt(Math.max(0, (n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY)));
  if (denom === 0) return 0;
  return clampRange((n * sumXY - sumX * sumY) / denom, -1, 1);
}

function computeLinearSlope(values: number[]): number | null {
  const n = values.length;
  if (n < 2) return null;
  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumXY = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXX += i * i;
    sumXY += i * values[i];
  }
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return 0;
  return (n * sumXY - sumX * sumY) / denom;
}

function countCategoryTagOccurrences(text: string, category: string): number {
  if (!text.trim()) return 0;
  const escaped = category.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\[${escaped}\\]`, 'gi');
  const matches = text.match(regex);
  return matches ? matches.length : 0;
}

export function sanitizeAiLearnedProfile(raw: unknown): AiLearnedProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const personaSummary = String(obj.personaSummary ?? '').trim().slice(0, 1200);
  const preferredRhythm = String(obj.preferredRhythm ?? '').trim().slice(0, 400);
  const adaptationRule = String(obj.adaptationRule ?? '').trim().slice(0, 600);
  const effectiveStrategies = Array.isArray(obj.effectiveStrategies)
    ? obj.effectiveStrategies
        .map((s) => String(s ?? '').trim().slice(0, 220))
        .filter(Boolean)
        .slice(0, 6)
    : [];
  const watchouts = Array.isArray(obj.watchouts)
    ? obj.watchouts
        .map((s) => String(s ?? '').trim().slice(0, 220))
        .filter(Boolean)
        .slice(0, 6)
    : [];

  if (!personaSummary && effectiveStrategies.length === 0 && watchouts.length === 0) {
    return null;
  }

  const rawTs = Number(obj.updatedAtMs);
  const updatedAtMs = Number.isFinite(rawTs) && rawTs >= 0 ? Math.round(rawTs) : Date.now();
  const rawCount = Number(obj.dataPointsUsed);
  const dataPointsUsed = Number.isFinite(rawCount) && rawCount >= 0 ? Math.round(rawCount) : 0;

  return {
    personaSummary: personaSummary || 'Kullanıcı davranış örüntüleri zamanla öğreniliyor.',
    preferredRhythm: preferredRhythm || 'Haftalık ritim verisi biriktikçe netleşiyor.',
    adaptationRule: adaptationRule || 'Adımlar güncel enerjiye ve geri bildirimlere göre dengeleniyor.',
    effectiveStrategies,
    watchouts,
    updatedAtMs,
    dataPointsUsed,
  };
}

export function computeUserLearningModel(input: BuildUserLearningModelInput): BehavioralUserModel {
  const checkInsChrono = [...input.checkIns].sort((a, b) => a.timestamp - b.timestamp);
  const plansChrono = [...input.weeklyPlans].sort((a, b) => a.startDate - b.startDate);
  const reviewsChrono = [...input.weeklyReviews].sort((a, b) => a.createdAt - b.createdAt);

  const planById = new Map<number, WeeklyPlanEntity>();
  for (const plan of plansChrono) {
    planById.set(plan.id, plan);
  }

  // Combine weekly + daily tasks for overall action analytics
  const combinedTasks = [
    ...input.weeklyTasks.map((t) => ({
      source: 'weekly' as const,
      id: t.id,
      planId: t.planId,
      dayNumber: t.dayNumber,
      title: t.title,
      category: t.category || 'Sosyal',
      isCompleted: t.isCompleted,
      reflection: t.userReflection || '',
      orderKey: t.completedAt ?? t.id,
    })),
    ...input.dailyTasks.map((t) => ({
      source: 'daily' as const,
      id: t.id,
      planId: null as number | null,
      dayNumber: null as number | null,
      title: t.title,
      category: t.category || 'İlk Adım',
      isCompleted: t.isCompleted,
      reflection: t.userReflection || '',
      orderKey: t.id,
    })),
  ];

  const totalTasksCount = combinedTasks.length;
  const completedTasksCount = combinedTasks.filter((t) => t.isCompleted).length;
  const overallCompletionRate = totalTasksCount > 0 ? completedTasksCount / totalTasksCount : 0;

  // Recent completion rate (last up to 2 weekly plans)
  const recentPlanIds = new Set(plansChrono.slice(-2).map((p) => p.id));
  const recentPlanTasks = input.weeklyTasks.filter((t) => recentPlanIds.has(t.planId));
  const recentCompletionRate =
    recentPlanTasks.length > 0
      ? recentPlanTasks.filter((t) => t.isCompleted).length / recentPlanTasks.length
      : null;

  // Reflections & review voices
  const nonEmptyReflections = combinedTasks.filter((t) => t.reflection.trim().length > 0);
  const recentReflections: ReflectionHighlight[] = [...nonEmptyReflections]
    .sort((a, b) => b.orderKey - a.orderKey)
    .slice(0, 12)
    .map((t) => ({
      source: t.source,
      category: t.category,
      title: t.title,
      note: t.reflection.trim().slice(0, 320),
      isCompleted: t.isCompleted,
    }));

  const dataPointsUsed =
    checkInsChrono.length +
    totalTasksCount +
    reviewsChrono.length +
    nonEmptyReflections.length;

  const learningMaturity: LearningMaturity =
    dataPointsUsed === 0
      ? 'new'
      : dataPointsUsed < 15
      ? 'emerging'
      : dataPointsUsed < 40
      ? 'established'
      : 'deep';

  // 1. Score trajectory
  const scores = checkInsChrono.map((c) => c.score);
  const latestScore = scores.length > 0 ? scores[scores.length - 1] : null;
  const previousScore = scores.length >= 2 ? scores[scores.length - 2] : null;
  const avgScore =
    scores.length > 0 ? Math.round(scores.reduce((acc, s) => acc + s, 0) / scores.length) : null;
  const bestScore = scores.length > 0 ? Math.min(...scores) : null;
  const worstScore = scores.length > 0 ? Math.max(...scores) : null;
  const recentWindowScores = scores.slice(-8);
  const rawSlope = computeLinearSlope(recentWindowScores);
  const slopePerCheckIn = rawSlope !== null ? Number(rawSlope.toFixed(2)) : null;

  let trend: ScoreTrendDirection = 'insufficient';
  if (scores.length >= 2) {
    const recentDiff = (latestScore ?? 0) - (previousScore ?? 0);
    if ((slopePerCheckIn !== null && slopePerCheckIn <= -2.5) || recentDiff <= -5) {
      trend = 'improving';
    } else if ((slopePerCheckIn !== null && slopePerCheckIn >= 2.5) || recentDiff >= 5) {
      trend = 'worsening';
    } else {
      trend = 'stable';
    }
  }

  // 2. Screen-time sensitivity
  const avgScreenHours =
    checkInsChrono.length > 0
      ? Number(
          (
            checkInsChrono.reduce((acc, c) => acc + c.screenHours, 0) / checkInsChrono.length
          ).toFixed(1)
        )
      : null;

  const currentScreenHours =
    typeof input.trackedScreenHours === 'number' && input.hasScreenTrackingEnabled
      ? Number(clampRange(input.trackedScreenHours, 0, 24).toFixed(1))
      : checkInsChrono.length > 0
      ? checkInsChrono[checkInsChrono.length - 1].screenHours
      : null;

  const rawCorr = computePearsonCorrelation(
    checkInsChrono.map((c) => c.screenHours),
    checkInsChrono.map((c) => c.score)
  );
  const correlation = rawCorr !== null ? Number(rawCorr.toFixed(2)) : null;

  let highScreenScoreDelta: number | null = null;
  if (checkInsChrono.length >= 3) {
    const sortedByScreen = [...checkInsChrono].sort((a, b) => a.screenHours - b.screenHours);
    const half = Math.floor(sortedByScreen.length / 2);
    const lowHalf = sortedByScreen.slice(0, half);
    const highHalf = sortedByScreen.slice(-half);
    const lowAvg = lowHalf.reduce((acc, c) => acc + c.score, 0) / lowHalf.length;
    const highAvg = highHalf.reduce((acc, c) => acc + c.score, 0) / highHalf.length;
    highScreenScoreDelta = Number((highAvg - lowAvg).toFixed(1));
  }

  let impactLevel: BehavioralUserModel['screenSensitivity']['impactLevel'] = 'insufficient';
  let insightText = 'Ekran süresi hassasiyetini ölçmek için daha fazla haftalık ölçüm bekleniyor.';

  if (checkInsChrono.length >= 3) {
    if (
      (correlation !== null && correlation >= 0.35) ||
      (highScreenScoreDelta !== null && highScreenScoreDelta >= 8)
    ) {
      impactLevel = 'high_risk';
      insightText =
        'Ekran sürenin yükseldiği haftalarda yalnızlık skorun belirgin biçimde artış eğilimi gösteriyor.';
    } else if (
      (correlation !== null && correlation >= 0.15) ||
      (highScreenScoreDelta !== null && highScreenScoreDelta >= 4)
    ) {
      impactLevel = 'moderate';
      insightText =
        'Daha yoğun ekran kullanılan dönemlerde sosyal tatminin hafifçe düştüğü gözleniyor.';
    } else {
      impactLevel = 'neutral';
      insightText =
        'Şu ana kadarki ölçümlerinde ekran süresiyle yalnızlık skorun arasında sert bir doğrusal bağ görünmüyor.';
    }
  } else if (currentScreenHours !== null && currentScreenHours >= 6) {
    insightText = `Günlük ortalama ${currentScreenHours.toFixed(1)} saat ekran kullanımı mevcut; ekran molaları sosyal enerjiyi korumaya yardımcı olabilir.`;
  }

  // 3. Category Affinities across ALL weekly & daily tasks + review tags
  const coreCategories = ['Sosyal', 'Aktivite', 'Dijital Detoks', 'İlk Adım'];
  const discoveredCategories = Array.from(
    new Set(combinedTasks.map((t) => t.category.trim()).filter(Boolean))
  );
  const allCategories = [
    ...coreCategories,
    ...discoveredCategories.filter((c) => !coreCategories.includes(c)),
  ];

  const categoryAffinities: CategoryAffinity[] = allCategories
    .map((category) => {
      const catTasks = combinedTasks.filter((t) => t.category === category);
      const total = catTasks.length;
      const completed = catTasks.filter((t) => t.isCompleted).length;
      const reflectionCount = catTasks.filter((t) => t.reflection.trim().length > 0).length;
      const completionRate = total > 0 ? completed / total : 0;

      let easyMentions = 0;
      let hardMentions = 0;
      for (const r of reviewsChrono) {
        easyMentions += countCategoryTagOccurrences(r.helpfulTasksSummary, category);
        hardMentions += countCategoryTagOccurrences(r.challengingTasksSummary, category);
      }

      // Laplace-smoothed base score [0..100] + reflection/survey adjustments
      const smoothedRate = (completed + 1) / (total + 2);
      const rawAffinity =
        smoothedRate * 80 +
        Math.min(12, reflectionCount * 4) +
        Math.min(20, easyMentions * 10) -
        Math.min(24, hardMentions * 12);

      return {
        category,
        completed,
        total,
        completionRate: Number(completionRate.toFixed(2)),
        reflectionCount,
        easyMentions,
        hardMentions,
        affinityScore: Math.round(clampRange(rawAffinity, 0, 100)),
      };
    })
    .filter((c) => c.total > 0 || c.easyMentions > 0 || c.hardMentions > 0)
    .sort((a, b) => b.affinityScore - a.affinityScore);

  const strongestCategories = categoryAffinities
    .filter((c) => c.affinityScore >= 52 && (c.completed > 0 || c.easyMentions > 0))
    .slice(0, 2)
    .map((c) => c.category);

  const frictionCategories = categoryAffinities
    .filter(
      (c) =>
        (c.total >= 2 && c.completionRate < 0.5) ||
        c.hardMentions > c.easyMentions
    )
    .slice(-2)
    .map((c) => c.category);

  // 4. Temporal rhythm (Day 1..7 + Real weekday derived from plan.startDate)
  const dayBuckets = new Map<number, { completed: number; total: number }>();
  const weekdayBuckets = new Map<number, { completed: number; total: number }>();

  for (let d = 1; d <= 7; d++) {
    dayBuckets.set(d, { completed: 0, total: 0 });
  }
  for (let w = 0; w < 7; w++) {
    weekdayBuckets.set(w, { completed: 0, total: 0 });
  }

  for (const t of input.weeklyTasks) {
    const db = dayBuckets.get(clampRange(Math.round(t.dayNumber), 1, 7));
    if (db) {
      db.total += 1;
      if (t.isCompleted) db.completed += 1;
    }
    const plan = planById.get(t.planId);
    if (plan && plan.startDate > 0) {
      const dt = new Date(plan.startDate);
      dt.setDate(dt.getDate() + (Math.max(1, t.dayNumber) - 1));
      const wb = weekdayBuckets.get(dt.getDay());
      if (wb) {
        wb.total += 1;
        if (t.isCompleted) wb.completed += 1;
      }
    }
  }

  const earlyTasks = input.weeklyTasks.filter((t) => t.dayNumber >= 1 && t.dayNumber <= 3);
  const lateTasks = input.weeklyTasks.filter((t) => t.dayNumber >= 4 && t.dayNumber <= 7);
  const earlyWeekRate =
    earlyTasks.length > 0
      ? Number((earlyTasks.filter((t) => t.isCompleted).length / earlyTasks.length).toFixed(2))
      : null;
  const lateWeekRate =
    lateTasks.length > 0
      ? Number((lateTasks.filter((t) => t.isCompleted).length / lateTasks.length).toFixed(2))
      : null;

  const bestDayNumbers = Array.from(dayBuckets.entries())
    .filter(([, s]) => s.total > 0 && s.completed / s.total >= 0.6)
    .sort((a, b) => b[1].completed / b[1].total - a[1].completed / a[1].total)
    .slice(0, 3)
    .map(([d]) => d);

  const weekdayStats: WeekdayStat[] = [1, 2, 3, 4, 5, 6, 0].map((wd) => {
    const stat = weekdayBuckets.get(wd) ?? { completed: 0, total: 0 };
    return {
      weekdayIndex: wd,
      label: TURKISH_WEEKDAYS[wd],
      completed: stat.completed,
      total: stat.total,
      rate: stat.total > 0 ? Number((stat.completed / stat.total).toFixed(2)) : 0,
    };
  });

  const populatedWeekdays = weekdayStats.filter((w) => w.total > 0);
  const bestWeekdays = populatedWeekdays
    .filter((w) => w.rate >= 0.65)
    .sort((a, b) => b.rate - a.rate || b.completed - a.completed)
    .slice(0, 3)
    .map((w) => w.label);
  const weakWeekdays = populatedWeekdays
    .filter((w) => w.rate <= 0.35)
    .sort((a, b) => a.rate - b.rate)
    .slice(0, 2)
    .map((w) => w.label);

  let preferredTimingLabel = 'Haftalık ritim verisi henüz toplanıyor';
  if (earlyWeekRate !== null && lateWeekRate !== null) {
    const diff = earlyWeekRate - lateWeekRate;
    if (diff >= 0.2) {
      preferredTimingLabel = 'Hafta başı enerjin daha yüksek; 4-7. günlerde daha hafif adımlar ideal';
    } else if (diff <= -0.2) {
      preferredTimingLabel = 'Hafta ilerledikçe açılan bir ritmin var; son günlere daha zengin temaslar yakışıyor';
    } else if (overallCompletionRate >= 0.65) {
      preferredTimingLabel = '7 gün boyunca dengeli ve istikrarlı bir uygulama ritmin var';
    } else {
      preferredTimingLabel = 'Kısa ve esnek adımlar haftanın geneline daha rahat yayılıyor';
    }
  }

  // 5. Challenge reasons & Adaptive difficulty calibration
  const reasonMap = new Map<string, number>();
  for (const rev of reviewsChrono) {
    rev.challengeReasons
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((reason) => {
        reasonMap.set(reason, (reasonMap.get(reason) ?? 0) + 1);
      });
  }
  const topChallengeReasons: ChallengeReasonStat[] = Array.from(reasonMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([reason, count]) => ({ reason, count }));

  const avgEmotionalRating =
    reviewsChrono.length > 0
      ? Number(
          (
            reviewsChrono.reduce((acc, r) => acc + r.emotionalRating, 0) / reviewsChrono.length
          ).toFixed(2)
        )
      : null;

  let weightedSum = 0;
  let weightTotal = 0;
  reviewsChrono.forEach((rev, idx) => {
    const isRecent = idx >= Math.max(0, reviewsChrono.length - 2);
    const w = isRecent ? 2 : 1;
    weightedSum += rev.emotionalRating * w;
    weightTotal += w;
  });
  const weightedEmotionalRating =
    weightTotal > 0 ? Number((weightedSum / weightTotal).toFixed(2)) : null;

  // Difficulty scoring combining comfort rating, completion rate, loneliness trend
  let difficultyScore = 50; // Neutral baseline
  if (weightedEmotionalRating !== null) {
    difficultyScore += (weightedEmotionalRating - 3) * 14;
  }
  if (recentCompletionRate !== null) {
    difficultyScore += (recentCompletionRate - 0.55) * 38;
  }
  if (trend === 'worsening') difficultyScore -= 18;
  if (trend === 'improving') difficultyScore += 10;
  if (latestScore !== null && latestScore >= 75) difficultyScore -= 12;
  if (latestScore !== null && latestScore <= 30) difficultyScore += 8;

  let level: AdaptiveDifficultyLevel;
  let label: string;
  let recommendedMaxMinutes: number;
  const rationaleParts: string[] = [];

  if (difficultyScore < 32) {
    level = 'very_gentle';
    label = 'Ultra Yumuşak Başlangıç';
    recommendedMaxMinutes = 5;
    rationaleParts.push('Baskıyı sıfırlayan 2-5 dakikalık, güvenli alanda kalabilen adımlar önceliklendirildi.');
  } else if (difficultyScore < 48) {
    level = 'gentle';
    label = 'Nazik & Destekleyici Tempo';
    recommendedMaxMinutes = 10;
    rationaleParts.push('Yormayan, düşük enerjide bile başlatılabilen adımlarla ivme korunuyor.');
  } else if (difficultyScore < 68) {
    level = 'balanced';
    label = 'Dengeli & Sürdürülebilir Tempo';
    recommendedMaxMinutes = 15;
    rationaleParts.push('Mevcut ritmine uygun çeşitlilikte, rahat sürdürülebilir sosyal temaslar seçiliyor.');
  } else {
    level = 'growth';
    label = 'Derinleşen Sosyal Gelişim';
    recommendedMaxMinutes = 25;
    rationaleParts.push('Yüksek uyum ve istikrarına dayanarak bağları derinleştiren adımlar açılıyor.');
  }

  if (topChallengeReasons.length > 0) {
    rationaleParts.push(`Önceki engeller (${topChallengeReasons[0].reason}) dikkate alınıyor.`);
  }
  if (strongestCategories.length > 0) {
    rationaleParts.push(`En güçlü karşılık veren tür: ${strongestCategories[0]}.`);
  }

  const reviewHighlights: ReviewVoiceHighlight[] = [...reviewsChrono]
    .reverse()
    .slice(0, 5)
    .map((r) => ({
      weekString: r.weekString,
      emotionalRating: r.emotionalRating,
      helpfulTasksSummary: r.helpfulTasksSummary.trim().slice(0, 220),
      challengingTasksSummary: r.challengingTasksSummary.trim().slice(0, 220),
      challengeReasons: r.challengeReasons.trim().slice(0, 180),
      socialChangeNote: r.socialChangeNote.trim().slice(0, 280),
      nextWeekGoal: r.nextWeekGoal.trim().slice(0, 280),
      avoidTopics: (r.avoidTopics ?? '').trim().slice(0, 240),
      screenTimeGoalHours:
        typeof r.screenTimeGoalHours === 'number' && Number.isFinite(r.screenTimeGoalHours)
          ? Number(clampRange(r.screenTimeGoalHours, 0, 24).toFixed(1))
          : null,
      digitalBalanceFocus: (r.digitalBalanceFocus ?? '').trim().slice(0, 160),
    }));

  const recentSummaryThemes = [...checkInsChrono]
    .reverse()
    .slice(0, 3)
    .map((c) => `${c.weekString} (${c.score} puan): ${c.aiSummary.slice(0, 180)}`);

  const recentFocusAreas = [...plansChrono]
    .reverse()
    .slice(0, 4)
    .map((p) => p.focusArea)
    .filter(Boolean);

  return {
    dataPointsUsed,
    learningMaturity,
    checkInCount: checkInsChrono.length,
    planCount: plansChrono.length,
    reviewCount: reviewsChrono.length,
    totalTasksCount,
    completedTasksCount,
    overallCompletionRate: Number(clamp01(overallCompletionRate).toFixed(2)),
    recentCompletionRate:
      recentCompletionRate !== null ? Number(clamp01(recentCompletionRate).toFixed(2)) : null,
    scoreTrajectory: {
      latestScore,
      previousScore,
      avgScore,
      bestScore,
      worstScore,
      slopePerCheckIn,
      trend,
      recentScores: recentWindowScores,
    },
    screenSensitivity: {
      avgScreenHours,
      currentScreenHours,
      correlation,
      highScreenScoreDelta,
      impactLevel,
      insightText,
    },
    categoryAffinities,
    strongestCategories,
    frictionCategories,
    temporalRhythm: {
      earlyWeekRate,
      lateWeekRate,
      bestDayNumbers,
      bestWeekdays,
      weakWeekdays,
      weekdayStats,
      preferredTimingLabel,
    },
    adaptiveCalibration: {
      level,
      label,
      recommendedMaxMinutes,
      avgEmotionalRating,
      weightedEmotionalRating,
      rationale: rationaleParts.join(' '),
    },
    topChallengeReasons,
    recentReflections,
    reviewHighlights,
    recentSummaryThemes,
    recentFocusAreas,
  };
}

export function formatLearningContextForPrompt(
  model: BehavioralUserModel,
  aiLearnedProfile?: AiLearnedProfile | null
): string {
  if (model.dataPointsUsed === 0 && !aiLearnedProfile) {
    return 'KİŞİYE ÖZEL ÖĞRENME DOSYASI: Yeni kullanıcı (henüz geçmiş ölçüm veya görev kaydı yok). İlk ölçüm olarak dengeli, sıcak ve keşfedici yaklaş.';
  }

  const lines: string[] = [
    `KİŞİYE ÖZEL ÖĞRENME DOSYASI (Toplam Veri Noktası: ${model.dataPointsUsed}, Olgunluk: ${model.learningMaturity}):`,
  ];

  // 1. Score trajectory
  if (model.checkInCount > 0) {
    const traj = model.scoreTrajectory;
    const trendLabel =
      traj.trend === 'improving'
        ? 'İyileşme / Yalnızlıkta Azalma'
        : traj.trend === 'worsening'
        ? 'Zorlanma / Yalnızlıkta Artış'
        : traj.trend === 'stable'
        ? 'Dengeli / Stabil Seyir'
        : 'Tek Ölçüm Başlangıcı';
    lines.push(
      `- Çok Haftalı Skor Eğilimi (${model.checkInCount} ölçüm): Son=${traj.latestScore ?? '-'}, Ortalama=${traj.avgScore ?? '-'}, En İyi=${traj.bestScore ?? '-'}, Seri=[${traj.recentScores.join(' -> ')}], Eğilim=${trendLabel}${traj.slopePerCheckIn !== null ? ` (eğim ${traj.slopePerCheckIn})` : ''}.`
    );
  }

  // 2. Screen sensitivity
  if (model.screenSensitivity.currentScreenHours !== null || model.screenSensitivity.avgScreenHours !== null) {
    const ss = model.screenSensitivity;
    lines.push(
      `- Dijital & Ekran Hassasiyeti: Güncel=${ss.currentScreenHours ?? '-'}sa, Ortalama=${ss.avgScreenHours ?? '-'}sa${ss.correlation !== null ? `, Pearson r=${ss.correlation}` : ''}${ss.highScreenScoreDelta !== null ? `, Yüksek-Düşük ekran farkı=${ss.highScreenScoreDelta > 0 ? '+' : ''}${ss.highScreenScoreDelta} puan` : ''}. Yorum: ${ss.insightText}`
    );
  }

  // 3. Category & temporal affinities
  if (model.categoryAffinities.length > 0) {
    const catSummary = model.categoryAffinities
      .map(
        (c) =>
          `${c.category}: ${c.completed}/${c.total} (%${Math.round(c.completionRate * 100)}, çekim=${c.affinityScore}/100${c.easyMentions > 0 ? `, rahat=${c.easyMentions}` : ''}${c.hardMentions > 0 ? `, zor=${c.hardMentions}` : ''})`
      )
      .join(' | ');
    lines.push(`- Kategori Yakınlığı (Tüm Geçmiş): ${catSummary}`);
    if (model.strongestCategories.length > 0) {
      lines.push(`  * En Çok Karşılık Veren Türler: ${model.strongestCategories.join(', ')}`);
    }
    if (model.frictionCategories.length > 0) {
      lines.push(`  * Direnç/Zorluk Görülen Türler (Daha nazik uyarlanmalı): ${model.frictionCategories.join(', ')}`);
    }
  }

  if (model.totalTasksCount > 0) {
    const tr = model.temporalRhythm;
    lines.push(
      `- Haftalık Ritim & Zamanlama: Genel tamamlama=%${Math.round(model.overallCompletionRate * 100)}${model.recentCompletionRate !== null ? ` (Son planlar=%${Math.round(model.recentCompletionRate * 100)})` : ''}. ${tr.preferredTimingLabel}${tr.bestWeekdays.length > 0 ? `. En verimli günler: ${tr.bestWeekdays.join(', ')}` : ''}${tr.weakWeekdays.length > 0 ? `. En aksayan günler (daha hafif görev ver): ${tr.weakWeekdays.join(', ')}` : ''}.`
    );
  }

  // 4. Adaptive difficulty calibration
  lines.push(
    `- Önerilen Kişisel Tempo Kalibrasyonu: ${model.adaptiveCalibration.label} (Hedef adım süresi <= ${model.adaptiveCalibration.recommendedMaxMinutes} dk). ${model.adaptiveCalibration.rationale}`
  );

  // 5. Challenge reasons
  if (model.topChallengeReasons.length > 0) {
    lines.push(
      `- Tekrar Eden Engeller: ${model.topChallengeReasons.map((r) => `${r.reason} (${r.count} kez)`).join(', ')}`
    );
  }

  // 6. Personal voice: reflections & review notes
  if (model.recentReflections.length > 0) {
    lines.push(
      `- Kullanıcının Kendi Görev Yansımaları (En Güncel Notlar):\n${model.recentReflections
        .slice(0, 8)
        .map((r) => `  * [${r.category}] "${r.title}" -> "${r.note}"`)
        .join('\n')}`
    );
  }

  if (model.reviewHighlights.length > 0) {
    lines.push(
      `- Hafta Sonu Anket Sesleri:\n${model.reviewHighlights
        .slice(0, 4)
        .map((rv) => {
          const extras: string[] = [];
          if (rv.nextWeekGoal) extras.push(`Hedef="${rv.nextWeekGoal}"`);
          if (rv.avoidTopics) extras.push(`Kaçınılacak="${rv.avoidTopics}"`);
          if (rv.screenTimeGoalHours !== null) extras.push(`EkranHedefi=${rv.screenTimeGoalHours}sa`);
          if (rv.digitalBalanceFocus) extras.push(`DijitalDenge="${rv.digitalBalanceFocus}"`);
          const extraStr = extras.length > 0 ? `, ${extras.join(', ')}` : '';
          return `  * ${rv.weekString} (Uyum ${rv.emotionalRating}/5): Rahat="${rv.helpfulTasksSummary || '-'}", Zor="${rv.challengingTasksSummary || '-'}", Not="${rv.socialChangeNote || '-'}"${extraStr}`;
        })
        .join('\n')}`
    );
  }

  if (model.recentSummaryThemes.length > 0) {
    lines.push(
      `- Son Değerlendirme Temaları:\n${model.recentSummaryThemes.map((s) => `  * ${s}`).join('\n')}`
    );
  }

  // 7. Persistent AI-Learned Memory
  if (aiLearnedProfile) {
    lines.push(
      `- YAPAY ZEKANIN ÖNCEKİ ÖĞRENMELERİ (Sürekli Kişisel Bellek):
  * Kişi Profili: ${aiLearnedProfile.personaSummary}
  * Tercih Edilen Ritim: ${aiLearnedProfile.preferredRhythm}
  * Aktif Uyarlama Kuralı: ${aiLearnedProfile.adaptationRule}${aiLearnedProfile.effectiveStrategies.length > 0 ? `\n  * İşe Yarayan Stratejiler: ${aiLearnedProfile.effectiveStrategies.join('; ')}` : ''}${aiLearnedProfile.watchouts.length > 0 ? `\n  * Kaçınılacak Tetikleyiciler/Engeller: ${aiLearnedProfile.watchouts.join('; ')}` : ''}`
    );
  }

  return lines.join('\n');
}
