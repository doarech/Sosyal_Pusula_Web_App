import type {
  CheckInEntity,
  WeeklyPlanEntity,
  WeeklyReviewEntity,
  WeeklyTaskEntity,
} from '../types/models';

export type StatsTimeframeKey = 'FOUR_WEEKS' | 'EIGHT_WEEKS' | 'ALL';
export type StatsTabKey = 'OVERVIEW' | 'SCREEN_BALANCE' | 'TASKS_SURVEY';

export const STATS_TIMEFRAMES: { key: StatsTimeframeKey; label: string; maxCount: number | null }[] = [
  { key: 'FOUR_WEEKS', label: 'Son 4 Hafta', maxCount: 4 },
  { key: 'EIGHT_WEEKS', label: 'Son 8 Hafta', maxCount: 8 },
  { key: 'ALL', label: 'Tümü', maxCount: null },
];

export const STATS_TABS: { key: StatsTabKey; label: string }[] = [
  { key: 'OVERVIEW', label: 'Genel Bakış' },
  { key: 'SCREEN_BALANCE', label: 'Ekran & Denge' },
  { key: 'TASKS_SURVEY', label: 'Görev & Anket' },
];

export interface LevelBucket {
  key: 'low' | 'medium' | 'high' | 'severe';
  label: string;
  count: number;
  fraction: number;
}

export interface CategoryStat {
  category: string;
  completed: number;
  total: number;
  rate: number;
}

export interface PlanCompletionPoint {
  planId: number;
  label: string;
  focusArea: string;
  completed: number;
  total: number;
  rate: number;
  isActive: boolean;
}

export interface DayConsistencyPoint {
  dayNumber: number;
  completed: number;
  total: number;
  rate: number;
}

export interface NamedCount {
  label: string;
  count: number;
  fraction: number;
}

export interface StatsSnapshot {
  timeframe: StatsTimeframeKey;
  timeframeLabel: string;
  checkInsChrono: CheckInEntity[];
  avgScore: number;
  latestScore: number | null;
  scoreDelta: number | null;
  bestScore: number | null;
  avgScreenHours: number;
  screenDelta: number | null;
  minScreenHours: number | null;
  maxScreenHours: number | null;
  correlation: number | null;
  levelDistribution: LevelBucket[];
  plansChrono: WeeklyPlanEntity[];
  totalTasksCount: number;
  completedTasksCount: number;
  reflectionCount: number;
  overallCompletionRate: number;
  categoryStats: CategoryStat[];
  planCompletionSeries: PlanCompletionPoint[];
  dayConsistencySeries: DayConsistencyPoint[];
  reviewsChrono: WeeklyReviewEntity[];
  avgEmotionalRating: number | null;
  totalEasyMarked: number;
  totalHardMarked: number;
  difficultyBreakdown: NamedCount[];
  challengeReasonCounts: NamedCount[];
}

const CORE_CATEGORIES = ['Sosyal', 'Aktivite', 'Dijital Detoks', 'İlk Adım'];

export function calculateCorrelation(checkIns: CheckInEntity[]): number | null {
  if (checkIns.length < 5) return null;

  const n = checkIns.length;
  const x = checkIns.map((c) => c.screenHours);
  const y = checkIns.map((c) => c.score);

  const sumX = x.reduce((a, b) => a + b, 0);
  const sumY = y.reduce((a, b) => a + b, 0);
  const sumXSquare = x.reduce((a, b) => a + b * b, 0);
  const sumYSquare = y.reduce((a, b) => a + b * b, 0);

  let sumXY = 0;
  for (let i = 0; i < n; i++) {
    sumXY += x[i] * y[i];
  }

  const numerator = n * sumXY - sumX * sumY;
  const denomPart1 = n * sumXSquare - sumX * sumX;
  const denomPart2 = n * sumYSquare - sumY * sumY;
  const denominator = Math.sqrt(Math.max(0, denomPart1 * denomPart2));

  if (denominator === 0) return 0;
  return Math.max(-1, Math.min(1, numerator / denominator));
}

export function formatShortDate(timestamp: number): string {
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' }).format(new Date(timestamp));
}

export function formatFullDate(timestamp: number): string {
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp));
}

function countTaggedTasks(summary: string): number {
  if (!summary.trim()) return 0;
  const matches = summary.match(/\[[^\]]+\]/g);
  return matches ? matches.length : 0;
}

export function computeStatsSnapshot(
  allCheckIns: CheckInEntity[],
  allPlans: WeeklyPlanEntity[],
  allTasks: WeeklyTaskEntity[],
  allReviews: WeeklyReviewEntity[],
  timeframe: StatsTimeframeKey
): StatsSnapshot {
  const tfMeta = STATS_TIMEFRAMES.find((t) => t.key === timeframe) ?? STATS_TIMEFRAMES[0];

  const sortedCheckInsDesc = [...allCheckIns].sort((a, b) => b.timestamp - a.timestamp);
  const slicedCheckInsDesc =
    tfMeta.maxCount !== null ? sortedCheckInsDesc.slice(0, tfMeta.maxCount) : sortedCheckInsDesc;
  const checkInsChrono = [...slicedCheckInsDesc].reverse();

  const avgScore =
    checkInsChrono.length === 0
      ? 0
      : Math.floor(checkInsChrono.reduce((acc, c) => acc + c.score, 0) / checkInsChrono.length);
  const latestScore = checkInsChrono.length > 0 ? checkInsChrono[checkInsChrono.length - 1].score : null;
  const previousScore =
    checkInsChrono.length >= 2 ? checkInsChrono[checkInsChrono.length - 2].score : null;
  const scoreDelta =
    latestScore !== null && previousScore !== null ? latestScore - previousScore : null;
  const bestScore =
    checkInsChrono.length > 0 ? Math.min(...checkInsChrono.map((c) => c.score)) : null;

  const avgScreenHours =
    checkInsChrono.length === 0
      ? 0
      : checkInsChrono.reduce((acc, c) => acc + c.screenHours, 0) / checkInsChrono.length;
  const latestScreen =
    checkInsChrono.length > 0 ? checkInsChrono[checkInsChrono.length - 1].screenHours : null;
  const previousScreen =
    checkInsChrono.length >= 2 ? checkInsChrono[checkInsChrono.length - 2].screenHours : null;
  const screenDelta =
    latestScreen !== null && previousScreen !== null ? latestScreen - previousScreen : null;
  const minScreenHours =
    checkInsChrono.length > 0 ? Math.min(...checkInsChrono.map((c) => c.screenHours)) : null;
  const maxScreenHours =
    checkInsChrono.length > 0 ? Math.max(...checkInsChrono.map((c) => c.screenHours)) : null;

  const correlation = calculateCorrelation(checkInsChrono);

  const totalCheckIns = Math.max(1, checkInsChrono.length);
  const lowCount = checkInsChrono.filter((c) => c.score < 26).length;
  const mediumCount = checkInsChrono.filter((c) => c.score >= 26 && c.score <= 50).length;
  const highCount = checkInsChrono.filter((c) => c.score >= 51 && c.score <= 75).length;
  const severeCount = checkInsChrono.filter((c) => c.score >= 76).length;

  const levelDistribution: LevelBucket[] = [
    { key: 'low', label: 'Düşük', count: lowCount, fraction: lowCount / totalCheckIns },
    { key: 'medium', label: 'Orta', count: mediumCount, fraction: mediumCount / totalCheckIns },
    { key: 'high', label: 'Yüksek', count: highCount, fraction: highCount / totalCheckIns },
    { key: 'severe', label: 'Şiddetli', count: severeCount, fraction: severeCount / totalCheckIns },
  ];

  const sortedPlansDesc = [...allPlans].sort((a, b) => b.startDate - a.startDate);
  const slicedPlansDesc =
    tfMeta.maxCount !== null ? sortedPlansDesc.slice(0, tfMeta.maxCount) : sortedPlansDesc;
  const plansChrono = [...slicedPlansDesc].reverse();
  const planIds = new Set(plansChrono.map((p) => p.id));

  const filteredTasks =
    allPlans.length === 0 ? allTasks : allTasks.filter((t) => planIds.has(t.planId));

  const totalTasksCount = filteredTasks.length;
  const completedTasksCount = filteredTasks.filter((t) => t.isCompleted).length;
  const reflectionCount = filteredTasks.filter((t) => t.userReflection.trim().length > 0).length;
  const overallCompletionRate = totalTasksCount > 0 ? completedTasksCount / totalTasksCount : 0;

  const discoveredCategories = Array.from(new Set(filteredTasks.map((t) => t.category)));
  const orderedCategories = [
    ...CORE_CATEGORIES,
    ...discoveredCategories.filter((c) => !CORE_CATEGORIES.includes(c)),
  ];

  const categoryStats: CategoryStat[] = orderedCategories
    .map((cat) => {
      const catTasks = filteredTasks.filter((t) => t.category === cat);
      if (catTasks.length === 0 && !CORE_CATEGORIES.includes(cat)) return null;
      const done = catTasks.filter((t) => t.isCompleted).length;
      const total = catTasks.length;
      return {
        category: cat,
        completed: done,
        total,
        rate: total > 0 ? done / total : 0,
      };
    })
    .filter((x): x is CategoryStat => x !== null);

  const planCompletionSeries: PlanCompletionPoint[] = plansChrono.map((plan) => {
    const pTasks = filteredTasks.filter((t) => t.planId === plan.id);
    const done = pTasks.filter((t) => t.isCompleted).length;
    const total = pTasks.length;
    return {
      planId: plan.id,
      label: formatShortDate(plan.startDate),
      focusArea: plan.focusArea,
      completed: done,
      total,
      rate: total > 0 ? done / total : 0,
      isActive: plan.status === 'ACTIVE',
    };
  });

  const dayConsistencySeries: DayConsistencyPoint[] = [1, 2, 3, 4, 5, 6, 7].map((day) => {
    const dayTasks = filteredTasks.filter((t) => t.dayNumber === day);
    const done = dayTasks.filter((t) => t.isCompleted).length;
    const total = dayTasks.length;
    return {
      dayNumber: day,
      completed: done,
      total,
      rate: total > 0 ? done / total : 0,
    };
  });

  const filteredReviewsDesc = allReviews
    .filter((r) => allPlans.length === 0 || planIds.has(r.planId))
    .sort((a, b) => b.createdAt - a.createdAt);
  const slicedReviewsDesc =
    tfMeta.maxCount !== null ? filteredReviewsDesc.slice(0, tfMeta.maxCount) : filteredReviewsDesc;
  const reviewsChrono = [...slicedReviewsDesc].reverse();

  const avgEmotionalRating =
    reviewsChrono.length === 0
      ? null
      : reviewsChrono.reduce((acc, r) => acc + r.emotionalRating, 0) / reviewsChrono.length;

  const totalEasyMarked = reviewsChrono.reduce(
    (acc, r) => acc + countTaggedTasks(r.helpfulTasksSummary),
    0
  );
  const totalHardMarked = reviewsChrono.reduce(
    (acc, r) => acc + countTaggedTasks(r.challengingTasksSummary),
    0
  );

  const difficultyTotal = Math.max(1, reviewsChrono.length);
  const bucketCounts = new Map<string, number>([
    ['Rahat / Kolay', 0],
    ['Dengeli / Faydalı', 0],
    ['Zorlayıcı', 0],
    ['Tamamlanamadı', 0],
  ]);

  reviewsChrono.forEach((review) => {
    const lower = review.socialChangeLabel.toLocaleLowerCase('tr-TR');
    if (lower.includes('kolay') || review.emotionalRating >= 5) {
      bucketCounts.set('Rahat / Kolay', (bucketCounts.get('Rahat / Kolay') ?? 0) + 1);
    } else if (
      lower.includes('kararındaydı') ||
      lower.includes('faydalı') ||
      review.emotionalRating === 4 ||
      review.emotionalRating === 3
    ) {
      bucketCounts.set('Dengeli / Faydalı', (bucketCounts.get('Dengeli / Faydalı') ?? 0) + 1);
    } else if (lower.includes('tamamlayamadım') || review.emotionalRating <= 1) {
      bucketCounts.set('Tamamlanamadı', (bucketCounts.get('Tamamlanamadı') ?? 0) + 1);
    } else {
      bucketCounts.set('Zorlayıcı', (bucketCounts.get('Zorlayıcı') ?? 0) + 1);
    }
  });

  const difficultyBreakdown: NamedCount[] = Array.from(bucketCounts.entries())
    .filter(([, count]) => count > 0)
    .map(([label, count]) => ({
      label,
      count,
      fraction: count / difficultyTotal,
    }));

  const reasonFreq = new Map<string, number>();
  reviewsChrono.forEach((review) => {
    review.challengeReasons
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((reason) => {
        reasonFreq.set(reason, (reasonFreq.get(reason) ?? 0) + 1);
      });
  });

  const maxReasonCount = Math.max(1, ...Array.from(reasonFreq.values()), 1);
  const challengeReasonCounts: NamedCount[] = Array.from(reasonFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({
      label,
      count,
      fraction: count / maxReasonCount,
    }));

  return {
    timeframe,
    timeframeLabel: tfMeta.label,
    checkInsChrono,
    avgScore,
    latestScore,
    scoreDelta,
    bestScore,
    avgScreenHours,
    screenDelta,
    minScreenHours,
    maxScreenHours,
    correlation,
    levelDistribution,
    plansChrono,
    totalTasksCount,
    completedTasksCount,
    reflectionCount,
    overallCompletionRate,
    categoryStats,
    planCompletionSeries,
    dayConsistencySeries,
    reviewsChrono,
    avgEmotionalRating,
    totalEasyMarked,
    totalHardMarked,
    difficultyBreakdown,
    challengeReasonCounts,
  };
}
