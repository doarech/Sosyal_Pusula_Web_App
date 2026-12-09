import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AiAnalysisResult,
  BrandToneKey,
  CheckInEntity,
  DailyTaskEntity,
  DynamicQuestion,
  GeneratedWeeklyPlan,
  QuestionResponse,
  WeeklyPlanEntity,
  WeeklyReviewEntity,
  WeeklyTaskEntity,
} from '../types/models';
import {
  computeRelativeDayNumber,
  formatPlanRangeLabel,
  formatRollingDayLabel,
  formatShortWeekday,
  formatWeekLabel,
  getCurrentWeekString,
  startOfDayMillis,
} from '../utils/rollingPlanSchedule';
import { QuestionHistoryTracker } from './questionHistory';

const STORAGE_DB_KEY = 'sosyal_pusula_db_v1';
const PREF_DARK_MODE = 'sosyal_pusula_dark_mode';
const PREF_BRAND_TONE = 'sosyal_pusula_brand_tone';
const PREF_SHOW_MOTIVATION = 'sosyal_pusula_show_motivation';
const PREF_SCREEN_HOURS = 'sosyal_pusula_manual_screen_hours';
const PREF_SCREEN_AUTO_ENABLED = 'sosyal_pusula_screen_auto_enabled';

interface PersistedDb {
  nextId: number;
  checkIns: CheckInEntity[];
  dailyTasks: DailyTaskEntity[];
  weeklyPlans: WeeklyPlanEntity[];
  weeklyTasks: WeeklyTaskEntity[];
  weeklyReviews: WeeklyReviewEntity[];
}

const DEFAULT_DB: PersistedDb = {
  nextId: 1,
  checkIns: [],
  dailyTasks: [],
  weeklyPlans: [],
  weeklyTasks: [],
  weeklyReviews: [],
};

function loadDb(): PersistedDb {
  try {
    const raw = localStorage.getItem(STORAGE_DB_KEY);
    if (!raw) return DEFAULT_DB;
    const parsed = JSON.parse(raw);
    return {
      nextId: Number(parsed?.nextId) || 1,
      checkIns: Array.isArray(parsed?.checkIns) ? parsed.checkIns : [],
      dailyTasks: Array.isArray(parsed?.dailyTasks) ? parsed.dailyTasks : [],
      weeklyPlans: Array.isArray(parsed?.weeklyPlans) ? parsed.weeklyPlans : [],
      weeklyTasks: Array.isArray(parsed?.weeklyTasks) ? parsed.weeklyTasks : [],
      weeklyReviews: Array.isArray(parsed?.weeklyReviews) ? parsed.weeklyReviews : [],
    };
  } catch {
    return DEFAULT_DB;
  }
}

function saveDb(db: PersistedDb) {
  try {
    localStorage.setItem(STORAGE_DB_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota error
  }
}

function loadBoolPref(key: string): boolean | null {
  try {
    const val = localStorage.getItem(key);
    if (val === 'true') return true;
    if (val === 'false') return false;
    return null;
  } catch {
    return null;
  }
}

function summarizeTaskHistory(tasks: WeeklyTaskEntity[]): { completed: string; uncompleted: string } {
  if (tasks.length === 0) return { completed: '', uncompleted: '' };
  const done = tasks.filter((t) => t.isCompleted);
  const undone = tasks.filter((t) => !t.isCompleted);

  const completed =
    done.length === 0
      ? `Hiç görev tamamlanmadı (0/${tasks.length}).`
      : `Tamamlanma oranı: ${done.length}/${tasks.length} (%${Math.floor((done.length * 100) / tasks.length)}):\n` +
        done
          .map((t) => {
            const note = t.userReflection.trim() ? ` [Kullanıcı Notu: "${t.userReflection}"]` : '';
            return `- [${t.category}] ${t.title}${note}`;
          })
          .join('\n');

  const uncompleted =
    undone.length === 0
      ? 'Tüm görevler tamamlandı.'
      : undone.map((t) => `- [${t.category}] ${t.title}`).join('\n');

  return { completed, uncompleted };
}

interface CompassContextValue {
  allCheckIns: CheckInEntity[];
  latestCheckIn: CheckInEntity | null;
  allDailyTasks: DailyTaskEntity[];
  activeWeeklyPlan: WeeklyPlanEntity | null;
  allWeeklyPlans: WeeklyPlanEntity[];
  allWeeklyTasks: WeeklyTaskEntity[];
  allReviews: WeeklyReviewEntity[];
  recentAnalysisResult: CheckInEntity | null;
  dynamicQuestions: DynamicQuestion[];
  isQuestionsLoading: boolean;
  questionsError: string | null;
  isAnalyzing: boolean;
  analysisError: string | null;
  brandTone: BrandToneKey;
  isDarkTheme: boolean;
  showMotivationCard: boolean;
  trackedScreenHours: number | null;
  hasScreenTrackingEnabled: boolean;
  getWeeklyTasks: (planId: number) => WeeklyTaskEntity[];
  getRelativeDayNumber: (planStartDate?: number | null) => number;
  formatPlanRange: (planStartDate: number) => string;
  formatShortDayForPlan: (planStartDate: number | null | undefined, dayNumber: number) => string;
  formatWeekLabel: (weekString: string) => string;
  setBrandTone: (tone: BrandToneKey) => void;
  toggleDarkMode: () => void;
  setShowMotivationCard: (show: boolean) => void;
  setTrackedScreenHours: (hours: number, enabled?: boolean) => void;
  toggleWeeklyTask: (taskId: number, isCompleted: boolean) => void;
  saveWeeklyTaskReflection: (taskId: number, reflection: string) => void;
  loadDynamicQuestions: (forceReload?: boolean) => Promise<void>;
  submitCheckInWithResponses: (params: {
    responses: QuestionResponse[];
    userNotes: string;
    screenHoursOverride?: number;
    taskFeedbackOption?: string | null;
    taskFeedbackNote?: string | null;
  }) => Promise<CheckInEntity | null>;
  submitWeeklyTaskEvaluation: (params: {
    planId: number;
    feedbackOption: string | null;
    optionalNote: string | null;
    preferredCategory?: string | null;
    easyTaskIds?: number[];
    hardTaskIds?: number[];
    challengeReasons?: string[];
  }) => Promise<WeeklyPlanEntity | null>;
  deleteCheckIn: (id: number) => void;
  clearAllUserData: () => void;
}

const CompassContext = createContext<CompassContextValue | null>(null);

export const CompassProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<PersistedDb>(() => loadDb());
  const [recentAnalysisResult, setRecentAnalysisResult] = useState<CheckInEntity | null>(null);
  const [dynamicQuestions, setDynamicQuestions] = useState<DynamicQuestion[]>([]);
  const [isQuestionsLoading, setIsQuestionsLoading] = useState(false);
  const [questionsError, setQuestionsError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [brandTone, setBrandToneState] = useState<BrandToneKey>(() => {
    try {
      const saved = localStorage.getItem(PREF_BRAND_TONE);
      if (saved === 'olive' || saved === 'bronze' || saved === 'obsidian' || saved === 'navy') {
        return saved;
      }
    } catch {
      // Ignore
    }
    return 'olive';
  });

  const [darkModePref, setDarkModePref] = useState<boolean | null>(() => loadBoolPref(PREF_DARK_MODE));
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  const [showMotivationCard, setShowMotivationCardState] = useState<boolean>(() => {
    const val = loadBoolPref(PREF_SHOW_MOTIVATION);
    return val ?? true;
  });

  const [hasScreenTrackingEnabled, setHasScreenTrackingEnabled] = useState<boolean>(() => {
    return loadBoolPref(PREF_SCREEN_AUTO_ENABLED) ?? false;
  });

  const [trackedScreenHours, setTrackedScreenHoursState] = useState<number | null>(() => {
    try {
      const enabled = loadBoolPref(PREF_SCREEN_AUTO_ENABLED);
      if (!enabled) return null;
      const raw = localStorage.getItem(PREF_SCREEN_HOURS);
      const num = raw ? parseFloat(raw) : NaN;
      return Number.isFinite(num) ? num : 3.5;
    } catch {
      return null;
    }
  });

  const questionHistoryRef = useRef<QuestionHistoryTracker>(new QuestionHistoryTracker());
  const stockpileRef = useRef<DynamicQuestion[][]>([]);
  const isPrefetchingRef = useRef(false);

  useEffect(() => {
    saveDb(db);
  }, [db]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDarkTheme = darkModePref ?? systemDark;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.tone = brandTone;
    if (isDarkTheme) root.classList.add('dark');
    else root.classList.remove('dark');

    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconLink) iconLink.href = `/logos/${brandTone}.png`;
  }, [brandTone, isDarkTheme]);

  const prefetchQuestionsInBackground = useCallback(async () => {
    if (isPrefetchingRef.current || stockpileRef.current.length >= 2) return;
    isPrefetchingRef.current = true;
    try {
      const avoid = Array.from(
        new Set([
          ...questionHistoryRef.current.getRecentQuestions(25),
          ...stockpileRef.current.flat().map((q) => q.text),
        ])
      );
      const res = await fetch('/api/ai/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avoidQuestions: avoid }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.questions) && data.questions.length >= 3) {
        stockpileRef.current.push(data.questions);
      }
    } catch {
      // Background prefetch failure is silent
    } finally {
      isPrefetchingRef.current = false;
    }
  }, []);

  useEffect(() => {
    prefetchQuestionsInBackground();
  }, [prefetchQuestionsInBackground]);

  const allCheckIns = useMemo(
    () => [...db.checkIns].sort((a, b) => b.timestamp - a.timestamp),
    [db.checkIns]
  );

  const latestCheckIn = allCheckIns[0] ?? null;

  const activeWeeklyPlan = useMemo(
    () =>
      [...db.weeklyPlans]
        .filter((p) => p.status === 'ACTIVE')
        .sort((a, b) => b.createdAt - a.createdAt)[0] ?? null,
    [db.weeklyPlans]
  );

  const allWeeklyPlans = useMemo(
    () => [...db.weeklyPlans].sort((a, b) => b.createdAt - a.createdAt),
    [db.weeklyPlans]
  );

  const allReviews = useMemo(
    () => [...db.weeklyReviews].sort((a, b) => b.createdAt - a.createdAt),
    [db.weeklyReviews]
  );

  const getWeeklyTasks = useCallback(
    (planId: number) =>
      db.weeklyTasks
        .filter((t) => t.planId === planId)
        .sort((a, b) => a.dayNumber - b.dayNumber),
    [db.weeklyTasks]
  );

  const getRelativeDayNumber = useCallback((planStartDate?: number | null) => {
    if (!planStartDate) return 1;
    return computeRelativeDayNumber(planStartDate);
  }, []);

  const formatShortDayForPlan = useCallback(
    (planStartDate: number | null | undefined, dayNumber: number) => {
      if (!planStartDate) return `${dayNumber}.G`;
      return formatShortWeekday(planStartDate, dayNumber);
    },
    []
  );

  const setBrandTone = useCallback((tone: BrandToneKey) => {
    setBrandToneState(tone);
    try {
      localStorage.setItem(PREF_BRAND_TONE, tone);
    } catch {
      // Ignore
    }
  }, []);

  const toggleDarkMode = useCallback(() => {
    const next = !isDarkTheme;
    setDarkModePref(next);
    try {
      localStorage.setItem(PREF_DARK_MODE, String(next));
    } catch {
      // Ignore
    }
  }, [isDarkTheme]);

  const setShowMotivationCard = useCallback((show: boolean) => {
    setShowMotivationCardState(show);
    try {
      localStorage.setItem(PREF_SHOW_MOTIVATION, String(show));
    } catch {
      // Ignore
    }
  }, []);

  const setTrackedScreenHours = useCallback((hours: number, enabled = true) => {
    const clamped = Math.max(0, Math.min(24, Number(hours.toFixed(1))));
    setHasScreenTrackingEnabled(enabled);
    setTrackedScreenHoursState(enabled ? clamped : null);
    try {
      localStorage.setItem(PREF_SCREEN_AUTO_ENABLED, String(enabled));
      localStorage.setItem(PREF_SCREEN_HOURS, String(clamped));
    } catch {
      // Ignore
    }
  }, []);

  const toggleWeeklyTask = useCallback((taskId: number, isCompleted: boolean) => {
    setDb((prev) => ({
      ...prev,
      weeklyTasks: prev.weeklyTasks.map((t) =>
        t.id === taskId
          ? { ...t, isCompleted, completedAt: isCompleted ? Date.now() : null }
          : t
      ),
    }));
  }, []);

  const saveWeeklyTaskReflection = useCallback((taskId: number, reflection: string) => {
    const trimmed = reflection.trim();
    const isCompleted = trimmed.length > 0;
    setDb((prev) => ({
      ...prev,
      weeklyTasks: prev.weeklyTasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              userReflection: trimmed,
              isCompleted,
              completedAt: isCompleted ? Date.now() : null,
            }
          : t
      ),
    }));
  }, []);

  const loadDynamicQuestions = useCallback(
    async (forceReload = false) => {
      if (isQuestionsLoading) return;
      if (!forceReload && dynamicQuestions.length > 0) return;

      if (!forceReload && stockpileRef.current.length > 0) {
        const stocked = stockpileRef.current.shift()!;
        questionHistoryRef.current.recordQuestions(stocked.map((q) => q.text));
        setDynamicQuestions(stocked);
        setQuestionsError(null);
        prefetchQuestionsInBackground();
        return;
      }

      setIsQuestionsLoading(true);
      setQuestionsError(null);
      if (forceReload) setDynamicQuestions([]);

      try {
        const res = await fetch('/api/ai/questions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            avoidQuestions: questionHistoryRef.current.getRecentQuestions(25),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Sorular yapay zeka tarafından oluşturulamadı.');
        }
        const questions: DynamicQuestion[] = Array.isArray(data?.questions) ? data.questions : [];
        if (questions.length < 3) {
          throw new Error('Yeterli sayıda dinamik soru üretilemedi.');
        }
        questionHistoryRef.current.recordQuestions(questions.map((q) => q.text));
        setDynamicQuestions(questions);
        prefetchQuestionsInBackground();
      } catch (err) {
        setQuestionsError(
          err instanceof Error && err.message
            ? err.message
            : 'Sorular yapay zeka tarafından oluşturulamadı. Lütfen tekrar dene.'
        );
      } finally {
        setIsQuestionsLoading(false);
      }
    },
    [dynamicQuestions.length, isQuestionsLoading, prefetchQuestionsInBackground]
  );

  const submitCheckInWithResponses = useCallback(
    async ({
      responses,
      userNotes,
      screenHoursOverride,
      taskFeedbackOption = null,
      taskFeedbackNote = null,
    }: {
      responses: QuestionResponse[];
      userNotes: string;
      screenHoursOverride?: number;
      taskFeedbackOption?: string | null;
      taskFeedbackNote?: string | null;
    }): Promise<CheckInEntity | null> => {
      if (isAnalyzing) return null;
      setIsAnalyzing(true);
      setAnalysisError(null);

      const screenHours =
        typeof screenHoursOverride === 'number'
          ? screenHoursOverride
          : trackedScreenHours ?? 4.0;

      try {
        const evalRes = await fetch('/api/ai/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ responses, screenHours, userNotes }),
        });
        const analysis: AiAnalysisResult = await evalRes.json();
        if (!evalRes.ok) {
          throw new Error((analysis as any)?.error || 'Analiz tamamlanamadı.');
        }

        const currentWeek = getCurrentWeekString();
        const prevCheckIn = [...db.checkIns].sort((a, b) => b.timestamp - a.timestamp)[0] ?? null;

        let difficultyGuidance =
          taskFeedbackOption === 'Kolaydı, rahatlıkla tamamladım.'
            ? 'Kullanıcı bu haftaki görevleri kolay buldu ve rahatlıkla tamamladı. Gelecek haftanın görev zorluk seviyesini biraz yükselt, daha zengin ve derinleşen sosyal temaslar öner.'
            : taskFeedbackOption === 'Biraz zorlandım ama faydalıydı.'
            ? 'Kullanıcı görevlerde biraz zorlandı ancak faydalı buldu. Mevcut dengeli seviyeyi koru, destekleyici ve pekiştirici mikro-adımlarla ilerle.'
            : taskFeedbackOption === 'Zorlandım, görevler benim için fazla güçtü.'
            ? 'Kullanıcı görevlerde zorlandı, adımlar fazla güç geldi. Gelecek haftanın görev zorluk seviyesini mutlaka düşür; çok daha hafif, zahmetsiz ve konfor alanına saygılı mikro-eylemler sun.'
            : taskFeedbackOption === 'Görevleri tamamlayamadım.'
            ? 'Kullanıcı bu haftaki görevleri tamamlayamadı. Gelecek hafta için kesinlikle sıfır baskılı, yapılması son derece kolay ve 1-2 dakikalık başlangıç seviyesi mikro-adımlar oluştur.'
            : userNotes.trim()
            ? userNotes
            : 'Standart dengeli ve uygulanabilir mikro-adımlarla devam et.';

        if (taskFeedbackNote?.trim()) {
          difficultyGuidance += ` Kullanıcının görev ek açıklaması: ${taskFeedbackNote.trim()}`;
        }

        const existingActive = activeWeeklyPlan;
        const prevTasks = existingActive
          ? db.weeklyTasks.filter((t) => t.planId === existingActive.id)
          : [];
        const { completed: completedTasksSummary, uncompleted: uncompletedTasksSummary } =
          summarizeTaskHistory(prevTasks);

        const planRes = await fetch('/api/ai/weekly-plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            score: analysis.score,
            userPreferences: difficultyGuidance,
            previousReview: taskFeedbackOption
              ? `Görev Değerlendirmesi: ${taskFeedbackOption}. ${difficultyGuidance}`
              : null,
            previousScore: prevCheckIn?.score ?? null,
            completedTasksSummary,
            uncompletedTasksSummary,
            difficultyPreference: taskFeedbackOption,
          }),
        });
        const generatedPlan: GeneratedWeeklyPlan = await planRes.json();

        const now = Date.now();
        const startMs = startOfDayMillis(now);
        const endDate = new Date(startMs);
        endDate.setDate(endDate.getDate() + 7);
        const endMs = endDate.getTime();

        let createdCheckIn: CheckInEntity | null = null;

        setDb((prev) => {
          let nextId = prev.nextId;
          const checkInId = nextId++;
          const checkIn: CheckInEntity = {
            id: checkInId,
            weekString: currentWeek,
            timestamp: now,
            score: analysis.score,
            screenHours,
            aiSummary: analysis.summary,
            levelLabel: analysis.levelLabel,
            motivationQuote: analysis.motivationQuote,
            motivationAuthor: analysis.motivationAuthor,
            isDemo: false,
          };
          createdCheckIn = checkIn;

          const newDailyTasks: DailyTaskEntity[] = analysis.tasks.map((t) => ({
            id: nextId++,
            checkInId,
            title: t.title,
            category: t.category,
            isCompleted: false,
            dateString: new Date(now).toISOString().slice(0, 10),
            userReflection: '',
          }));

          const updatedPlans = prev.weeklyPlans.map((p) =>
            p.status === 'ACTIVE' ? { ...p, status: 'COMPLETED' as const } : p
          );

          const updatedReviews = [...prev.weeklyReviews];
          if (existingActive && taskFeedbackOption) {
            updatedReviews.push({
              id: nextId++,
              planId: existingActive.id,
              weekString: existingActive.weekString,
              emotionalRating:
                taskFeedbackOption === 'Kolaydı, rahatlıkla tamamladım.'
                  ? 5
                  : taskFeedbackOption === 'Biraz zorlandım ama faydalıydı.'
                  ? 3
                  : taskFeedbackOption === 'Zorlandım, görevler benim için fazla güçtü.'
                  ? 2
                  : 1,
              helpfulTasksSummary: taskFeedbackOption,
              challengingTasksSummary: '',
              challengeReasons: '',
              socialChangeLabel: taskFeedbackOption,
              socialChangeNote: taskFeedbackNote ?? '',
              nextWeekGoal: difficultyGuidance,
              aiReviewSummary: 'Haftalık yalnızlık testi sırasında görev geri bildirimi kaydedildi.',
              isDemo: false,
              createdAt: now,
            });
          }

          const newPlanId = nextId++;
          const newPlan: WeeklyPlanEntity = {
            id: newPlanId,
            weekString: currentWeek,
            startDate: startMs,
            endDate: endMs,
            mainGoal: generatedPlan.mainGoal,
            focusArea: generatedPlan.focusArea,
            status: 'ACTIVE',
            isDemo: false,
            createdAt: now,
          };

          const newWeeklyTasks: WeeklyTaskEntity[] = generatedPlan.tasks.map((gt) => ({
            id: nextId++,
            planId: newPlanId,
            dayNumber: gt.dayNumber,
            dayLabel: formatRollingDayLabel(startMs, gt.dayNumber),
            title: gt.title,
            description: gt.description,
            category: gt.category,
            isCompleted: false,
            completedAt: null,
            userReflection: '',
          }));

          return {
            nextId,
            checkIns: [checkIn, ...prev.checkIns],
            dailyTasks: [...newDailyTasks, ...prev.dailyTasks],
            weeklyPlans: [newPlan, ...updatedPlans],
            weeklyTasks: [...prev.weeklyTasks, ...newWeeklyTasks],
            weeklyReviews: updatedReviews,
          };
        });

        setRecentAnalysisResult(createdCheckIn);
        setDynamicQuestions([]);
        prefetchQuestionsInBackground();
        return createdCheckIn;
      } catch (err) {
        setAnalysisError(
          err instanceof Error && err.message
            ? err.message
            : 'Yapay zeka analizi sırasında bir sorun oluştu.'
        );
        return null;
      } finally {
        setIsAnalyzing(false);
      }
    },
    [
      activeWeeklyPlan,
      db.checkIns,
      db.weeklyTasks,
      isAnalyzing,
      prefetchQuestionsInBackground,
      trackedScreenHours,
    ]
  );

  const submitWeeklyTaskEvaluation = useCallback(
    async ({
      planId,
      feedbackOption,
      optionalNote,
      preferredCategory = null,
      easyTaskIds = [],
      hardTaskIds = [],
      challengeReasons = [],
    }: {
      planId: number;
      feedbackOption: string | null;
      optionalNote: string | null;
      preferredCategory?: string | null;
      easyTaskIds?: number[];
      hardTaskIds?: number[];
      challengeReasons?: string[];
    }): Promise<WeeklyPlanEntity | null> => {
      if (isAnalyzing) return null;
      setIsAnalyzing(true);
      setAnalysisError(null);

      try {
        const currentPlan = db.weeklyPlans.find((p) => p.id === planId);
        const weekStr = currentPlan?.weekString ?? getCurrentWeekString();
        const recentCheckIns = [...db.checkIns].sort((a, b) => b.timestamp - a.timestamp);
        const pureLonelinessScore = recentCheckIns[0]?.score ?? 50;
        const previousScore = recentCheckIns[1]?.score ?? null;

        const prevTasks = db.weeklyTasks.filter((t) => t.planId === planId);
        const { completed: completedTasksSummary, uncompleted: uncompletedTasksSummary } =
          summarizeTaskHistory(prevTasks);

        const easyTasks = prevTasks.filter((t) => easyTaskIds.includes(t.id));
        const hardTasks = prevTasks.filter((t) => hardTaskIds.includes(t.id));
        const easySummary = easyTasks.map((t) => `[${t.category}] ${t.title}`).join('; ');
        const hardSummary = hardTasks.map((t) => `[${t.category}] ${t.title}`).join('; ');
        const reasonsText = challengeReasons.join(', ');

        let difficultyGuidance =
          feedbackOption === 'Kolaydı, rahatlıkla tamamladım.' || feedbackOption === 'Çok kolaydı'
            ? 'Kullanıcı bu haftaki görevleri kolay buldu. Gelecek haftanın görev zorluğunu hafifçe artır, biraz daha zengin sosyal temaslar öner.'
            : feedbackOption === 'Biraz zorlandım ama faydalıydı.' || feedbackOption === 'Tam kararındaydı'
            ? 'Kullanıcı görev temposunu dengeli ve faydalı buldu. Mevcut seviyeyi koruyarak sürdürülebilir mikro-adımlarla devam et.'
            : feedbackOption === 'Zorlandım, görevler benim için fazla güçtü.' || feedbackOption === 'Biraz zorladı'
            ? 'Kullanıcı görevlerde biraz zorlandı. Gelecek haftanın adımlarını hafiflet; daha düşük baskılı ve konfor alanına saygılı adımlar sun.'
            : feedbackOption === 'Görevleri tamamlayamadım.' || feedbackOption === 'Fazla zordu'
            ? 'Kullanıcı adımları oldukça zor buldu. Gelecek hafta için sıfır baskılı, 1-2 dakikalık çok kolay başlangıç mikro-adımları oluştur.'
            : 'Standart dengeli ve uygulanabilir mikro-adımlarla devam et.';

        if (preferredCategory?.trim()) difficultyGuidance += ` Tercih edilen adım türü: ${preferredCategory}.`;
        if (easySummary) difficultyGuidance += ` Rahat yapılan görevler: ${easySummary}.`;
        if (hardSummary) difficultyGuidance += ` Zorlanılan görevler: ${hardSummary}.`;
        if (reasonsText) difficultyGuidance += ` Zorlanma nedeni: ${reasonsText}.`;
        if (optionalNote?.trim()) difficultyGuidance += ` Kullanıcının ek notu: ${optionalNote.trim()}`;

        const planRes = await fetch('/api/ai/weekly-plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            score: pureLonelinessScore,
            userPreferences: difficultyGuidance,
            previousReview: `Plan Sonu Anketi: ${feedbackOption ?? 'Atlandı'} | Tercih: ${
              preferredCategory ?? 'Dengeli'
            }. ${difficultyGuidance}`,
            previousScore,
            completedTasksSummary,
            uncompletedTasksSummary,
            difficultyPreference: feedbackOption,
            preferredCategory,
            easyTasksSummary: easySummary,
            hardTasksSummary: hardSummary,
            challengeReasons: reasonsText,
            easyCategories: easyTasks.map((t) => t.category),
            hardCategories: hardTasks.map((t) => t.category),
          }),
        });
        const generatedPlan: GeneratedWeeklyPlan = await planRes.json();

        const now = Date.now();
        const startMs = startOfDayMillis(now);
        const endDate = new Date(startMs);
        endDate.setDate(endDate.getDate() + 7);
        const endMs = endDate.getTime();
        const nextWeekStr = getCurrentWeekString(1);

        let createdPlan: WeeklyPlanEntity | null = null;

        setDb((prev) => {
          let nextId = prev.nextId;

          const emotionalRating =
            feedbackOption === 'Kolaydı, rahatlıkla tamamladım.' || feedbackOption === 'Çok kolaydı'
              ? 5
              : feedbackOption === 'Biraz zorlandım ama faydalıydı.' ||
                feedbackOption === 'Tam kararındaydı'
              ? 4
              : feedbackOption === 'Zorlandım, görevler benim için fazla güçtü.' ||
                feedbackOption === 'Biraz zorladı'
              ? 2
              : feedbackOption === 'Görevleri tamamlayamadım.' || feedbackOption === 'Fazla zordu'
              ? 1
              : 3;

          const review: WeeklyReviewEntity = {
            id: nextId++,
            planId,
            weekString: weekStr,
            emotionalRating,
            helpfulTasksSummary: easySummary || preferredCategory || feedbackOption || 'Değerlendirilmedi',
            challengingTasksSummary: hardSummary,
            challengeReasons: reasonsText,
            socialChangeLabel: feedbackOption || 'İsteğe bağlı atlandı',
            socialChangeNote: optionalNote ?? '',
            nextWeekGoal: difficultyGuidance,
            aiReviewSummary:
              'Haftalık görev anketi kaydedildi. Yeni haftalık plan yanıtlarına göre hafifçe uyarlandı.',
            isDemo: false,
            createdAt: now,
          };

          const newPlanId = nextId++;
          const newPlan: WeeklyPlanEntity = {
            id: newPlanId,
            weekString: nextWeekStr,
            startDate: startMs,
            endDate: endMs,
            mainGoal: generatedPlan.mainGoal,
            focusArea: generatedPlan.focusArea,
            status: 'ACTIVE',
            isDemo: false,
            createdAt: now,
          };
          createdPlan = newPlan;

          const newWeeklyTasks: WeeklyTaskEntity[] = generatedPlan.tasks.map((gt) => ({
            id: nextId++,
            planId: newPlanId,
            dayNumber: gt.dayNumber,
            dayLabel: formatRollingDayLabel(startMs, gt.dayNumber),
            title: gt.title,
            description: gt.description,
            category: gt.category,
            isCompleted: false,
            completedAt: null,
            userReflection: '',
          }));

          return {
            nextId,
            checkIns: prev.checkIns,
            dailyTasks: prev.dailyTasks,
            weeklyPlans: [
              newPlan,
              ...prev.weeklyPlans.map((p) =>
                p.id === planId ? { ...p, status: 'COMPLETED' as const } : p
              ),
            ],
            weeklyTasks: [...prev.weeklyTasks, ...newWeeklyTasks],
            weeklyReviews: [review, ...prev.weeklyReviews],
          };
        });

        return createdPlan;
      } catch (err) {
        setAnalysisError(
          err instanceof Error && err.message
            ? err.message
            : 'Yeni haftalık plan oluşturulurken bir hata oluştu.'
        );
        return null;
      } finally {
        setIsAnalyzing(false);
      }
    },
    [db.checkIns, db.weeklyPlans, db.weeklyTasks, isAnalyzing]
  );

  const deleteCheckIn = useCallback((id: number) => {
    setDb((prev) => ({
      ...prev,
      checkIns: prev.checkIns.filter((c) => c.id !== id),
      dailyTasks: prev.dailyTasks.filter((t) => t.checkInId !== id),
    }));
  }, []);

  const clearAllUserData = useCallback(() => {
    setDb(DEFAULT_DB);
    setRecentAnalysisResult(null);
    setDynamicQuestions([]);
    setQuestionsError(null);
    questionHistoryRef.current.clear();
    stockpileRef.current = [];
  }, []);

  const value: CompassContextValue = {
    allCheckIns,
    latestCheckIn,
    allDailyTasks: db.dailyTasks,
    activeWeeklyPlan,
    allWeeklyPlans,
    allWeeklyTasks: db.weeklyTasks,
    allReviews,
    recentAnalysisResult,
    dynamicQuestions,
    isQuestionsLoading,
    questionsError,
    isAnalyzing,
    analysisError,
    brandTone,
    isDarkTheme,
    showMotivationCard,
    trackedScreenHours,
    hasScreenTrackingEnabled,
    getWeeklyTasks,
    getRelativeDayNumber,
    formatPlanRange: formatPlanRangeLabel,
    formatShortDayForPlan,
    formatWeekLabel,
    setBrandTone,
    toggleDarkMode,
    setShowMotivationCard,
    setTrackedScreenHours,
    toggleWeeklyTask,
    saveWeeklyTaskReflection,
    loadDynamicQuestions,
    submitCheckInWithResponses,
    submitWeeklyTaskEvaluation,
    deleteCheckIn,
    clearAllUserData,
  };

  return <CompassContext.Provider value={value}>{children}</CompassContext.Provider>;
};

export function useCompass(): CompassContextValue {
  const ctx = useContext(CompassContext);
  if (!ctx) {
    throw new Error('useCompass must be used within CompassProvider');
  }
  return ctx;
}
