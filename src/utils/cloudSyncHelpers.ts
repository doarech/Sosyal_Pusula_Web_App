import type {
  BrandToneKey,
  CheckInEntity,
  DailyTaskEntity,
  WeeklyPlanEntity,
  WeeklyReviewEntity,
  WeeklyTaskEntity,
} from '../types/models';

export function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const s = String(val ?? '').trim();
  const safe = s.length > 0 ? s : fallback;
  return safe.length > maxLen ? safe.slice(0, maxLen) : safe;
}

export function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  return Math.round(clampNum(val, min, max, fallback));
}

export function sanitizeBrandTone(val: unknown): BrandToneKey {
  if (val === 'olive' || val === 'bronze' || val === 'obsidian' || val === 'navy') {
    return val;
  }
  return 'olive';
}

export function sanitizeAskedQuestions(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => clampStr(item, 400))
    .filter((s) => s.length > 0)
    .slice(-40);
}

export function sanitizeCheckInForCloud(c: CheckInEntity, uid: string) {
  return {
    id: Math.max(1, Math.round(c.id)),
    ownerId: uid,
    weekString: clampStr(c.weekString, 32, '2026-W1'),
    timestamp: Math.max(0, Number(c.timestamp) || Date.now()),
    score: clampInt(c.score, 0, 100, 50),
    screenHours: clampNum(c.screenHours, 0, 24, 4),
    aiSummary: clampStr(c.aiSummary, 2000, 'Değerlendirme tamamlandı.'),
    levelLabel: clampStr(c.levelLabel, 80, 'Orta Seviye'),
    motivationQuote: clampStr(c.motivationQuote, 800, 'Her adım değerlidir.'),
    motivationAuthor: clampStr(c.motivationAuthor, 160, 'Sosyal Pusula'),
    isDemo: Boolean(c.isDemo),
  };
}

export function sanitizeDailyTaskForCloud(t: DailyTaskEntity, uid: string) {
  return {
    id: Math.max(1, Math.round(t.id)),
    ownerId: uid,
    checkInId: Math.max(1, Math.round(t.checkInId)),
    title: clampStr(t.title, 500, 'Günlük adım'),
    category: clampStr(t.category, 64, 'İlk Adım'),
    isCompleted: Boolean(t.isCompleted),
    dateString: clampStr(t.dateString, 32, new Date().toISOString().slice(0, 10)),
    userReflection: clampStr(t.userReflection, 1500, ''),
  };
}

export function sanitizeWeeklyPlanForCloud(p: WeeklyPlanEntity, uid: string) {
  const startDate = Math.max(0, Number(p.startDate) || Date.now());
  const endDate = Math.max(startDate, Number(p.endDate) || startDate);
  return {
    id: Math.max(1, Math.round(p.id)),
    ownerId: uid,
    weekString: clampStr(p.weekString, 32, '2026-W1'),
    startDate,
    endDate,
    mainGoal: clampStr(p.mainGoal, 1000, 'Sosyal bağları güçlendirmek.'),
    focusArea: clampStr(p.focusArea, 100, 'Sosyal Bağlar'),
    status: p.status === 'COMPLETED' ? ('COMPLETED' as const) : ('ACTIVE' as const),
    isDemo: Boolean(p.isDemo),
    createdAtMs: Math.max(0, Number(p.createdAt) || startDate),
  };
}

export function sanitizeWeeklyTaskForCloud(t: WeeklyTaskEntity, uid: string) {
  return {
    id: Math.max(1, Math.round(t.id)),
    ownerId: uid,
    planId: Math.max(1, Math.round(t.planId)),
    dayNumber: clampInt(t.dayNumber, 1, 7, 1),
    dayLabel: clampStr(t.dayLabel, 120, `${clampInt(t.dayNumber, 1, 7, 1)}. Gün`),
    title: clampStr(t.title, 500, 'Günlük mikro adım'),
    description: clampStr(t.description, 1200, 'Kısa ve uygulanabilir bir adım.'),
    category: clampStr(t.category, 64, 'Sosyal'),
    isCompleted: Boolean(t.isCompleted),
    completedAt:
      typeof t.completedAt === 'number' && Number.isFinite(t.completedAt) && t.completedAt >= 0
        ? t.completedAt
        : null,
    userReflection: clampStr(t.userReflection, 1500, ''),
  };
}

export function sanitizeWeeklyReviewForCloud(r: WeeklyReviewEntity, uid: string) {
  const rawGoalHours =
    typeof r.screenTimeGoalHours === 'number' && Number.isFinite(r.screenTimeGoalHours)
      ? Number(clampNum(r.screenTimeGoalHours, 0, 24, 3.5).toFixed(1))
      : null;

  return {
    id: Math.max(1, Math.round(r.id)),
    ownerId: uid,
    planId: Math.max(1, Math.round(r.planId)),
    weekString: clampStr(r.weekString, 32, '2026-W1'),
    emotionalRating: clampInt(r.emotionalRating, 1, 5, 3),
    helpfulTasksSummary: clampStr(r.helpfulTasksSummary, 1000, ''),
    challengingTasksSummary: clampStr(r.challengingTasksSummary, 1000, ''),
    challengeReasons: clampStr(r.challengeReasons, 500, ''),
    socialChangeLabel: clampStr(r.socialChangeLabel, 200, ''),
    socialChangeNote: clampStr(r.socialChangeNote, 1500, ''),
    nextWeekGoal: clampStr(r.nextWeekGoal, 1500, ''),
    avoidTopics: clampStr(r.avoidTopics ?? '', 600, ''),
    screenTimeGoalHours: rawGoalHours,
    digitalBalanceFocus: clampStr(r.digitalBalanceFocus ?? '', 200, ''),
    aiReviewSummary: clampStr(r.aiReviewSummary, 1500, ''),
    isDemo: Boolean(r.isDemo),
    createdAtMs: Math.max(0, Number(r.createdAt) || Date.now()),
  };
}

export function sanitizeLearnedProfileForCloud(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const personaSummary = clampStr(obj.personaSummary, 1200, '');
  const preferredRhythm = clampStr(obj.preferredRhythm, 400, '');
  const adaptationRule = clampStr(obj.adaptationRule, 600, '');
  const effectiveStrategies = Array.isArray(obj.effectiveStrategies)
    ? obj.effectiveStrategies
        .map((s) => clampStr(s, 220, ''))
        .filter((s) => s.length > 0)
        .slice(0, 6)
    : [];
  const watchouts = Array.isArray(obj.watchouts)
    ? obj.watchouts
        .map((s) => clampStr(s, 220, ''))
        .filter((s) => s.length > 0)
        .slice(0, 6)
    : [];

  if (!personaSummary && effectiveStrategies.length === 0 && watchouts.length === 0) {
    return null;
  }

  return {
    personaSummary,
    preferredRhythm,
    adaptationRule,
    effectiveStrategies,
    watchouts,
    updatedAtMs: Math.max(0, Number(obj.updatedAtMs) || Date.now()),
    dataPointsUsed: Math.max(0, Math.round(Number(obj.dataPointsUsed) || 0)),
  };
}

