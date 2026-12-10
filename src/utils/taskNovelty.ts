export interface TaskSummaryLike {
  title: string;
  description?: string;
  category?: string;
}

const TASK_STOP_WORDS = new Set([
  'bir',
  'iki',
  'ile',
  've',
  'veya',
  'için',
  'icin',
  'bugün',
  'bugun',
  'gün',
  'gun',
  'günlük',
  'gunluk',
  'hafta',
  'kısa',
  'kisa',
  'küçük',
  'kucuk',
  'ufak',
  'yeni',
  'adım',
  'adim',
  'görev',
  'gorev',
  'dakika',
  'dakikalık',
  'dakikalik',
  'sadece',
  'kendi',
  'kendine',
  'hakkında',
  'hakkinda',
  'üzerine',
  'uzerine',
  'olarak',
  'olan',
  'etmek',
  'yapmak',
  'almak',
  'vermek',
  'yap',
  'et',
  'at',
  'al',
  'ver',
  'yaz',
  'oku',
  'sen',
  'sana',
  'seni',
  'biri',
  'biriyle',
  'birine',
  'yakın',
  'yakin',
  'sonra',
  'önce',
  'once',
  'kadar',
  'gibi',
  'daha',
  'çok',
  'cok',
  'az',
  'en',
]);

export function normalizeTurkishTaskText(text: string): string {
  return String(text ?? '')
    .toLocaleLowerCase('tr-TR')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stemToken(token: string): string {
  if (token.length <= 5) return token;
  return token.slice(0, 5);
}

export function meaningfulTaskTokens(text: string): Set<string> {
  const normalized = normalizeTurkishTaskText(text);
  if (!normalized) return new Set();
  const tokens = normalized
    .split(' ')
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !TASK_STOP_WORDS.has(t))
    .map(stemToken);
  return new Set(tokens);
}

function tokenOverlapMetrics(a: Set<string>, b: Set<string>): { jaccard: number; minOverlap: number } {
  if (a.size === 0 || b.size === 0) return { jaccard: 0, minOverlap: 0 };
  let intersection = 0;
  for (const tok of a) {
    if (b.has(tok)) intersection++;
  }
  const union = a.size + b.size - intersection;
  const minSize = Math.min(a.size, b.size);
  return {
    jaccard: union > 0 ? intersection / union : 0,
    minOverlap: minSize > 0 ? intersection / minSize : 0,
  };
}

export function areTasksVerySimilar(
  candidate: TaskSummaryLike,
  existing: TaskSummaryLike
): boolean {
  const normCandTitle = normalizeTurkishTaskText(candidate.title);
  const normExistTitle = normalizeTurkishTaskText(existing.title);
  if (!normCandTitle || !normExistTitle) return false;
  if (normCandTitle === normExistTitle) return true;
  if (
    normCandTitle.length >= 10 &&
    normExistTitle.length >= 10 &&
    (normCandTitle.includes(normExistTitle) || normExistTitle.includes(normCandTitle))
  ) {
    return true;
  }

  const candTitleTokens = meaningfulTaskTokens(candidate.title);
  const existTitleTokens = meaningfulTaskTokens(existing.title);
  const titleMetrics = tokenOverlapMetrics(candTitleTokens, existTitleTokens);

  if (Math.min(candTitleTokens.size, existTitleTokens.size) >= 2) {
    if (titleMetrics.jaccard >= 0.5 || titleMetrics.minOverlap >= 0.65) {
      return true;
    }
  }

  if (candidate.description || existing.description) {
    const candCombined = meaningfulTaskTokens(
      `${candidate.title} ${candidate.description ?? ''}`
    );
    const existCombined = meaningfulTaskTokens(
      `${existing.title} ${existing.description ?? ''}`
    );
    const combinedMetrics = tokenOverlapMetrics(candCombined, existCombined);
    if (
      Math.min(candCombined.size, existCombined.size) >= 3 &&
      combinedMetrics.jaccard >= 0.45
    ) {
      return true;
    }
  }

  return false;
}

export interface TaskOverlapReport {
  repeatedFromHistory: string[];
  internalDuplicates: string[];
  totalOverlapCount: number;
}

export function analyzePlanTaskNovelty(
  generatedTasks: TaskSummaryLike[],
  completedHistory: TaskSummaryLike[]
): TaskOverlapReport {
  const repeatedFromHistory: string[] = [];
  const internalDuplicates: string[] = [];
  const seenInPlan: TaskSummaryLike[] = [];

  for (const task of generatedTasks) {
    const matchesHistory = completedHistory.some((past) => areTasksVerySimilar(task, past));
    if (matchesHistory) {
      repeatedFromHistory.push(task.title);
    }
    const matchesSibling = seenInPlan.some((prev) => areTasksVerySimilar(task, prev));
    if (matchesSibling) {
      internalDuplicates.push(task.title);
    }
    seenInPlan.push(task);
  }

  return {
    repeatedFromHistory,
    internalDuplicates,
    totalOverlapCount: repeatedFromHistory.length + internalDuplicates.length,
  };
}

export function collectRecentCompletedTasks(
  tasks: Array<{ title: string; category?: string; isCompleted?: boolean; completedAt?: number | null; id?: number }>,
  maxCount = 25
): TaskSummaryLike[] {
  const sortedCompleted = [...tasks]
    .filter((t) => Boolean(t.isCompleted) && String(t.title ?? '').trim().length > 0)
    .sort((a, b) => (Number(b.completedAt ?? b.id ?? 0)) - (Number(a.completedAt ?? a.id ?? 0)));

  const unique: TaskSummaryLike[] = [];
  const seenNormalized = new Set<string>();

  for (const t of sortedCompleted) {
    const title = String(t.title).trim();
    const norm = normalizeTurkishTaskText(title);
    if (!norm || seenNormalized.has(norm)) continue;
    seenNormalized.add(norm);
    unique.push({
      title,
      category: String(t.category ?? '').trim(),
    });
    if (unique.length >= maxCount) break;
  }

  return unique;
}
