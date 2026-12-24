import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  AiAnalysisResult,
  AiLearnedProfile,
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
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  mapFirebaseAuthError,
  normalizeUsername,
  usernameToAuthEmail,
} from '../utils/accountValidation';
import {
  clampInt,
  clampNum,
  clampStr,
  sanitizeAskedQuestions,
  sanitizeBrandTone,
  sanitizeCheckInForCloud,
  sanitizeDailyTaskForCloud,
  sanitizeLearnedProfileForCloud,
  sanitizeWeeklyPlanForCloud,
  sanitizeWeeklyReviewForCloud,
  sanitizeWeeklyTaskForCloud,
} from '../utils/cloudSyncHelpers';
import { collectRecentCompletedTasks } from '../utils/taskNovelty';
import {
  type BehavioralUserModel,
  computeUserLearningModel,
  formatLearningContextForPrompt,
  sanitizeAiLearnedProfile,
} from '../utils/userLearningProfile';

const STORAGE_DB_KEY = 'sosyal_pusula_db_v1';
const PREF_DARK_MODE = 'sosyal_pusula_dark_mode';
const PREF_BRAND_TONE = 'sosyal_pusula_brand_tone';
const PREF_SHOW_MOTIVATION = 'sosyal_pusula_show_motivation';
const PREF_SCREEN_HOURS = 'sosyal_pusula_manual_screen_hours';
const PREF_SCREEN_AUTO_ENABLED = 'sosyal_pusula_screen_auto_enabled';

export interface AccountUser {
  uid: string;
  username: string;
  isGoogleUser: boolean;
}

interface PersistedDb {
  nextId: number;
  checkIns: CheckInEntity[];
  dailyTasks: DailyTaskEntity[];
  weeklyPlans: WeeklyPlanEntity[];
  weeklyTasks: WeeklyTaskEntity[];
  weeklyReviews: WeeklyReviewEntity[];
  learnedProfile?: AiLearnedProfile | null;
}

const DEFAULT_DB: PersistedDb = {
  nextId: 1,
  checkIns: [],
  dailyTasks: [],
  weeklyPlans: [],
  weeklyTasks: [],
  weeklyReviews: [],
  learnedProfile: null,
};

function loadGuestDb(): PersistedDb {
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
      learnedProfile: sanitizeAiLearnedProfile(parsed?.learnedProfile),
    };
  } catch {
    return DEFAULT_DB;
  }
}

function saveGuestDb(dbState: PersistedDb) {
  try {
    localStorage.setItem(STORAGE_DB_KEY, JSON.stringify(dbState));
  } catch {
    // Ignore storage quota error
  }
}

const STORAGE_CLOUD_CACHE_PREFIX = 'sosyal_pusula_cloud_cache_v1_';

function loadCloudCache(uid: string): PersistedDb | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_CLOUD_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      nextId: Number(parsed?.nextId) || 1,
      checkIns: Array.isArray(parsed?.checkIns) ? parsed.checkIns : [],
      dailyTasks: Array.isArray(parsed?.dailyTasks) ? parsed.dailyTasks : [],
      weeklyPlans: Array.isArray(parsed?.weeklyPlans) ? parsed.weeklyPlans : [],
      weeklyTasks: Array.isArray(parsed?.weeklyTasks) ? parsed.weeklyTasks : [],
      weeklyReviews: Array.isArray(parsed?.weeklyReviews) ? parsed.weeklyReviews : [],
      learnedProfile: sanitizeAiLearnedProfile(parsed?.learnedProfile),
    };
  } catch {
    return null;
  }
}

function saveCloudCache(uid: string, dbState: PersistedDb) {
  try {
    localStorage.setItem(`${STORAGE_CLOUD_CACHE_PREFIX}${uid}`, JSON.stringify(dbState));
  } catch {
    // Ignore storage quota error
  }
}

function clearGuestDb() {
  try {
    localStorage.removeItem(STORAGE_DB_KEY);
  } catch {
    // Ignore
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

function hasAnyDbRecords(dbState: PersistedDb): boolean {
  return (
    dbState.checkIns.length > 0 ||
    dbState.dailyTasks.length > 0 ||
    dbState.weeklyPlans.length > 0 ||
    dbState.weeklyTasks.length > 0 ||
    dbState.weeklyReviews.length > 0
  );
}

function deriveGoogleUsername(fbUser: User): string {
  const base =
    fbUser.displayName?.trim() ||
    fbUser.email?.split('@')[0] ||
    `kullanici_${fbUser.uid.slice(0, 6)}`;
  const cleaned = base.replace(/\s+/g, '_').slice(0, 32);
  return cleaned.length >= 3 ? cleaned : `hesap_${fbUser.uid.slice(0, 6)}`;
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
      : undone
          .map((t) => {
            const note = t.userReflection.trim() ? ` [Kullanıcı Notu: "${t.userReflection}"]` : '';
            return `- [${t.category}] ${t.title}${note}`;
          })
          .join('\n');

  return { completed, uncompleted };
}

const AI_FETCH_TIMEOUT_MS = 120_000;

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit,
  timeoutMs = AI_FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, {
      ...init,
      credentials: 'same-origin',
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Yapay zeka isteği zaman aşımına uğradı. Lütfen bağlantını kontrol edip tekrar dene.', {
        cause: err,
      });
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error(
        'Şu anda çevrimdışısın. Yapay zeka soruları ve analizi için internet bağlantısı gerekir; mevcut haftalık planını ve geçmişini çevrimdışı görüntüleyebilirsin.',
        { cause: err }
      );
    }
    const msg = (err instanceof Error ? err.message : String(err ?? '')).toLocaleLowerCase('en-US');
    if (msg.includes('failed to fetch') || msg.includes('load failed') || msg.includes('networkerror')) {
      throw new Error(
        'Sunucuya bağlanılamadı. Başka bir cihazdan erişiyorsan uygulamanın herkese açık Paylaşılan Bağlantı (Shared App) üzerinden açıldığından veya aynı Google hesabıyla oturum açıldığından emin ol.',
        { cause: err }
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJsonSafe<T>(res: Response, fallbackError: string): Promise<T> {
  const contentType = (res.headers.get('content-type') || '').toLocaleLowerCase('en-US');
  const raw = await res.text();
  const trimmed = raw.trim();
  const looksLikeHtml = contentType.includes('text/html') || trimmed.startsWith('<');

  if (looksLikeHtml) {
    if (res.status === 401 || res.status === 403 || res.redirected) {
      throw new Error(
        'Bu cihazda erişim doğrulaması gerekiyor. Farklı bir cihazdan test yapabilmek için uygulamayı Paylaşılan Bağlantı (Shared App) ile açmalı ve Ayarlar > Gizli Anahtarlar (Settings > Secrets) bölümüne GEMINI_API_KEY eklemelisin.'
      );
    }
    throw new Error(
      'Sunucu JSON yerine HTML yanıtı döndürdü. Uygulama henüz hazırlanıyor olabilir veya API yönlendirmesi başarısız oldu; birkaç saniye sonra tekrar dene.'
    );
  }

  let data: any = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error(res.ok ? 'Sunucudan geçersiz bir yanıt alındı. Lütfen tekrar dene.' : fallbackError);
    }
  }
  if (!res.ok) {
    throw new Error(data?.error || `${fallbackError} (HTTP ${res.status})`);
  }
  return data as T;
}

interface CompassContextValue {
  accountUser: AccountUser | null;
  isAuthReady: boolean;
  isCloudSyncing: boolean;
  authError: string | null;
  isProviderDisabledError: boolean;
  cloudSyncError: string | null;
  clearAuthError: () => void;
  registerWithUsername: (username: string, password: string) => Promise<boolean>;
  loginWithUsername: (username: string, password: string) => Promise<boolean>;
  loginWithGoogle: () => Promise<boolean>;
  logoutAccount: () => Promise<void>;
  refreshCloudData: () => Promise<void>;
  allCheckIns: CheckInEntity[];
  latestCheckIn: CheckInEntity | null;
  allDailyTasks: DailyTaskEntity[];
  activeWeeklyPlan: WeeklyPlanEntity | null;
  allWeeklyPlans: WeeklyPlanEntity[];
  allWeeklyTasks: WeeklyTaskEntity[];
  allReviews: WeeklyReviewEntity[];
  userLearningModel: BehavioralUserModel;
  aiLearnedProfile: AiLearnedProfile | null;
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
    nextWeekGoal?: string | null;
    avoidTopics?: string | null;
    screenTimeGoalHours?: number | null;
    digitalBalanceFocus?: string | null;
  }) => Promise<WeeklyPlanEntity | null>;
  deleteCheckIn: (id: number) => void;
  clearAllUserData: () => void;
  clearAnalysisError: () => void;
}

const CompassContext = createContext<CompassContextValue | null>(null);

export const CompassProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [accountUser, setAccountUser] = useState<AccountUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isProviderDisabledError, setIsProviderDisabledError] = useState(false);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  const [dbState, setDbState] = useState<PersistedDb>(() => loadGuestDb());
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
  const isQuestionsLoadingRef = useRef(false);
  const dynamicQuestionsCountRef = useRef(0);
  const pendingUsernameRef = useRef<string | null>(null);
  const accountUserRef = useRef<AccountUser | null>(null);
  const screenPrefDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    dynamicQuestionsCountRef.current = dynamicQuestions.length;
  }, [dynamicQuestions.length]);

  useEffect(() => {
    accountUserRef.current = accountUser;
  }, [accountUser]);

  // Persist guest data locally when signed out, and mirror signed-in data for offline viewing
  useEffect(() => {
    if (!isAuthReady) return;
    if (accountUser) {
      saveCloudCache(accountUser.uid, dbState);
    } else {
      saveGuestDb(dbState);
    }
  }, [accountUser, dbState, isAuthReady]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDarkTheme = darkModePref ?? systemDark;

  const isDarkThemeRef = useRef(isDarkTheme);
  const brandToneRef = useRef(brandTone);
  const showMotivationRef = useRef(showMotivationCard);
  const hasScreenRef = useRef(hasScreenTrackingEnabled);
  const trackedHoursRef = useRef(trackedScreenHours);

  useEffect(() => {
    isDarkThemeRef.current = isDarkTheme;
    brandToneRef.current = brandTone;
    showMotivationRef.current = showMotivationCard;
    hasScreenRef.current = hasScreenTrackingEnabled;
    trackedHoursRef.current = trackedScreenHours;
  }, [isDarkTheme, brandTone, showMotivationCard, hasScreenTrackingEnabled, trackedScreenHours]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.tone = brandTone;
    if (isDarkTheme) root.classList.add('dark');
    else root.classList.remove('dark');

    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconLink) iconLink.href = `/logos/${brandTone}.png`;
  }, [brandTone, isDarkTheme]);

  const hydrateFromCloud = useCallback(async (fbUser: User) => {
    const uid = fbUser.uid;
    setIsCloudSyncing(true);
    setCloudSyncError(null);

    const cachedCloudDb = loadCloudCache(uid);
    if (cachedCloudDb) {
      setDbState(cachedCloudDb);
      setAccountUser({
        uid,
        username: clampStr(pendingUsernameRef.current || deriveGoogleUsername(fbUser), 32, `hesap_${uid.slice(0, 6)}`),
        isGoogleUser: fbUser.providerData.some((p) => p.providerId === 'google.com'),
      });
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsCloudSyncing(false);
      return;
    }

    const userDocRef = doc(db, 'users', uid);

    try {
      let userSnap;
      try {
        userSnap = await getDoc(userDocRef);
      } catch (err) {
        const rawErrMsg = (err instanceof Error ? err.message : String(err)).toLocaleLowerCase('en-US');
        if (
          cachedCloudDb &&
          (rawErrMsg.includes('offline') || rawErrMsg.includes('unavailable') || rawErrMsg.includes('network'))
        ) {
          return;
        }
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }

      const preferredUsername = clampStr(
        pendingUsernameRef.current ||
          (userSnap.exists() ? userSnap.data()?.username : null) ||
          deriveGoogleUsername(fbUser),
        32,
        `hesap_${uid.slice(0, 6)}`
      );
      pendingUsernameRef.current = null;

      if (!userSnap.exists()) {
        // First time this account enters Firestore -> create user doc and migrate any guest data
        const guest = loadGuestDb();
        const guestQuestions = sanitizeAskedQuestions(questionHistoryRef.current.getAllQuestions());
        const initNextId = Math.max(1, Number(guest.nextId) || 1);
        const guestLearnedProfile = sanitizeLearnedProfileForCloud(guest.learnedProfile);

        const batch = writeBatch(db);
        const newAccountPayload: Record<string, unknown> = {
          uid,
          username: preferredUsername,
          brandTone: sanitizeBrandTone(brandToneRef.current),
          isDarkTheme: Boolean(isDarkThemeRef.current),
          showMotivationCard: Boolean(showMotivationRef.current),
          hasScreenTrackingEnabled: Boolean(hasScreenRef.current),
          trackedScreenHours: clampNum(trackedHoursRef.current ?? 3.5, 0, 24, 3.5),
          nextId: initNextId,
          askedQuestions: guestQuestions,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (guestLearnedProfile) {
          newAccountPayload.learnedProfile = guestLearnedProfile;
        }
        batch.set(userDocRef, newAccountPayload);

        for (const c of guest.checkIns) {
          batch.set(doc(db, 'users', uid, 'checkIns', String(c.id)), {
            ...sanitizeCheckInForCloud(c, uid),
            createdAt: serverTimestamp(),
          });
        }
        for (const dt of guest.dailyTasks) {
          batch.set(doc(db, 'users', uid, 'dailyTasks', String(dt.id)), {
            ...sanitizeDailyTaskForCloud(dt, uid),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const wp of guest.weeklyPlans) {
          batch.set(doc(db, 'users', uid, 'weeklyPlans', String(wp.id)), {
            ...sanitizeWeeklyPlanForCloud(wp, uid),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const wt of guest.weeklyTasks) {
          batch.set(doc(db, 'users', uid, 'weeklyTasks', String(wt.id)), {
            ...sanitizeWeeklyTaskForCloud(wt, uid),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const wr of guest.weeklyReviews) {
          batch.set(doc(db, 'users', uid, 'weeklyReviews', String(wr.id)), {
            ...sanitizeWeeklyReviewForCloud(wr, uid),
            createdAt: serverTimestamp(),
          });
        }

        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
        }

        if (hasAnyDbRecords(guest)) {
          clearGuestDb();
        }
        setDbState(guest);
        setAccountUser({
          uid,
          username: preferredUsername,
          isGoogleUser: fbUser.providerData.some((p) => p.providerId === 'google.com'),
        });
        return;
      }

      // Existing cloud account -> fetch all user-scoped subcollections cleanly
      const profile = userSnap.data();

      const loadCollection = async (sub: string) => {
        const colPath = `users/${uid}/${sub}`;
        try {
          const q = query(collection(db, 'users', uid, sub), where('ownerId', '==', uid), limit(100));
          const snap = await getDocs(q);
          return snap.docs.map((d) => d.data());
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, colPath);
        }
      };

      const [checkInsRaw, dailyTasksRaw, weeklyPlansRaw, weeklyTasksRaw, weeklyReviewsRaw] =
        await Promise.all([
          loadCollection('checkIns'),
          loadCollection('dailyTasks'),
          loadCollection('weeklyPlans'),
          loadCollection('weeklyTasks'),
          loadCollection('weeklyReviews'),
        ]);

      const cloudCheckIns: CheckInEntity[] = checkInsRaw.map((d) => ({
        id: Number(d.id),
        weekString: String(d.weekString ?? ''),
        timestamp: Number(d.timestamp ?? 0),
        score: Number(d.score ?? 50),
        screenHours: Number(d.screenHours ?? 4),
        aiSummary: String(d.aiSummary ?? ''),
        levelLabel: String(d.levelLabel ?? ''),
        motivationQuote: String(d.motivationQuote ?? ''),
        motivationAuthor: String(d.motivationAuthor ?? ''),
        isDemo: Boolean(d.isDemo),
      }));

      const cloudDailyTasks: DailyTaskEntity[] = dailyTasksRaw.map((d) => ({
        id: Number(d.id),
        checkInId: Number(d.checkInId),
        title: String(d.title ?? ''),
        category: String(d.category ?? 'İlk Adım'),
        isCompleted: Boolean(d.isCompleted),
        dateString: String(d.dateString ?? ''),
        userReflection: String(d.userReflection ?? ''),
      }));

      const cloudWeeklyPlans: WeeklyPlanEntity[] = weeklyPlansRaw.map((d) => ({
        id: Number(d.id),
        weekString: String(d.weekString ?? ''),
        startDate: Number(d.startDate ?? 0),
        endDate: Number(d.endDate ?? 0),
        mainGoal: String(d.mainGoal ?? ''),
        focusArea: String(d.focusArea ?? ''),
        status: d.status === 'COMPLETED' ? 'COMPLETED' : 'ACTIVE',
        isDemo: Boolean(d.isDemo),
        createdAt: Number(d.createdAtMs ?? d.startDate ?? 0),
      }));

      const cloudWeeklyTasks: WeeklyTaskEntity[] = weeklyTasksRaw.map((d) => ({
        id: Number(d.id),
        planId: Number(d.planId),
        dayNumber: Number(d.dayNumber ?? 1),
        dayLabel: String(d.dayLabel ?? ''),
        title: String(d.title ?? ''),
        description: String(d.description ?? ''),
        category: String(d.category ?? 'Sosyal'),
        isCompleted: Boolean(d.isCompleted),
        completedAt: typeof d.completedAt === 'number' ? d.completedAt : null,
        userReflection: String(d.userReflection ?? ''),
      }));

      const cloudWeeklyReviews: WeeklyReviewEntity[] = weeklyReviewsRaw.map((d) => ({
        id: Number(d.id),
        planId: Number(d.planId),
        weekString: String(d.weekString ?? ''),
        emotionalRating: Number(d.emotionalRating ?? 3),
        helpfulTasksSummary: String(d.helpfulTasksSummary ?? ''),
        challengingTasksSummary: String(d.challengingTasksSummary ?? ''),
        challengeReasons: String(d.challengeReasons ?? ''),
        socialChangeLabel: String(d.socialChangeLabel ?? ''),
        socialChangeNote: String(d.socialChangeNote ?? ''),
        nextWeekGoal: String(d.nextWeekGoal ?? ''),
        avoidTopics: typeof d.avoidTopics === 'string' ? d.avoidTopics : '',
        screenTimeGoalHours:
          typeof d.screenTimeGoalHours === 'number' && Number.isFinite(d.screenTimeGoalHours)
            ? d.screenTimeGoalHours
            : null,
        digitalBalanceFocus: typeof d.digitalBalanceFocus === 'string' ? d.digitalBalanceFocus : '',
        aiReviewSummary: String(d.aiReviewSummary ?? ''),
        isDemo: Boolean(d.isDemo),
        createdAt: Number(d.createdAtMs ?? 0),
      }));

      const cloudDb: PersistedDb = {
        nextId: Math.max(
          Number(profile?.nextId) || 1,
          ...cloudCheckIns.map((x) => x.id + 1),
          ...cloudDailyTasks.map((x) => x.id + 1),
          ...cloudWeeklyPlans.map((x) => x.id + 1),
          ...cloudWeeklyTasks.map((x) => x.id + 1),
          ...cloudWeeklyReviews.map((x) => x.id + 1)
        ),
        checkIns: cloudCheckIns,
        dailyTasks: cloudDailyTasks,
        weeklyPlans: cloudWeeklyPlans,
        weeklyTasks: cloudWeeklyTasks,
        weeklyReviews: cloudWeeklyReviews,
        learnedProfile: sanitizeAiLearnedProfile(profile?.learnedProfile),
      };

      // If existing cloud account is empty and guest had unsaved records on this device, migrate them up once
      const guest = loadGuestDb();
      if (!hasAnyDbRecords(cloudDb) && hasAnyDbRecords(guest)) {
        const batch = writeBatch(db);
        const migratedNextId = Math.max(cloudDb.nextId, guest.nextId);
        const migratedLearned = sanitizeLearnedProfileForCloud(guest.learnedProfile);
        const migratePatch: Record<string, unknown> = {
          nextId: migratedNextId,
          updatedAt: serverTimestamp(),
        };
        if (migratedLearned) {
          migratePatch.learnedProfile = migratedLearned;
        }
        batch.update(userDocRef, migratePatch);
        for (const c of guest.checkIns) {
          batch.set(doc(db, 'users', uid, 'checkIns', String(c.id)), {
            ...sanitizeCheckInForCloud(c, uid),
            createdAt: serverTimestamp(),
          });
        }
        for (const dt of guest.dailyTasks) {
          batch.set(doc(db, 'users', uid, 'dailyTasks', String(dt.id)), {
            ...sanitizeDailyTaskForCloud(dt, uid),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const wp of guest.weeklyPlans) {
          batch.set(doc(db, 'users', uid, 'weeklyPlans', String(wp.id)), {
            ...sanitizeWeeklyPlanForCloud(wp, uid),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const wt of guest.weeklyTasks) {
          batch.set(doc(db, 'users', uid, 'weeklyTasks', String(wt.id)), {
            ...sanitizeWeeklyTaskForCloud(wt, uid),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const wr of guest.weeklyReviews) {
          batch.set(doc(db, 'users', uid, 'weeklyReviews', String(wr.id)), {
            ...sanitizeWeeklyReviewForCloud(wr, uid),
            createdAt: serverTimestamp(),
          });
        }
        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
        }
        clearGuestDb();
        setDbState({ ...guest, nextId: migratedNextId });
      } else {
        setDbState(cloudDb);
      }

      // Restore account preferences
      setBrandToneState(sanitizeBrandTone(profile?.brandTone));
      if (typeof profile?.isDarkTheme === 'boolean') {
        setDarkModePref(profile.isDarkTheme);
      }
      if (typeof profile?.showMotivationCard === 'boolean') {
        setShowMotivationCardState(profile.showMotivationCard);
      }
      if (typeof profile?.hasScreenTrackingEnabled === 'boolean') {
        setHasScreenTrackingEnabled(profile.hasScreenTrackingEnabled);
        setTrackedScreenHoursState(
          profile.hasScreenTrackingEnabled
            ? clampNum(profile?.trackedScreenHours, 0, 24, 3.5)
            : null
        );
      }
      if (Array.isArray(profile?.askedQuestions)) {
        questionHistoryRef.current.replaceAll(profile.askedQuestions);
      }

      setAccountUser({
        uid,
        username: String(profile?.username || preferredUsername),
        isGoogleUser: fbUser.providerData.some((p) => p.providerId === 'google.com'),
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Hesap verileri buluttan yüklenemedi.';
      setCloudSyncError(msg);
      throw err;
    } finally {
      setIsCloudSyncing(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser) {
        setAccountUser(null);
        setDbState(loadGuestDb());
        setRecentAnalysisResult(null);
        setIsAuthReady(true);
        return;
      }

      void hydrateFromCloud(fbUser)
        .catch((err) => {
          console.error('Failed to hydrate user data:', err);
        })
        .finally(() => {
          setIsAuthReady(true);
        });
    });

    return unsubscribe;
  }, [hydrateFromCloud]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
    setIsProviderDisabledError(false);
  }, []);

  const registerWithUsername = useCallback(async (rawUsername: string, password: string) => {
    setAuthError(null);
    setIsProviderDisabledError(false);
    const normalized = normalizeUsername(rawUsername);
    const syntheticEmail = usernameToAuthEmail(normalized);
    pendingUsernameRef.current = normalized;

    try {
      const cred = await createUserWithEmailAndPassword(auth, syntheticEmail, password);
      await updateProfile(cred.user, { displayName: normalized }).catch(() => undefined);
      return true;
    } catch (err) {
      pendingUsernameRef.current = null;
      const mapped = mapFirebaseAuthError(err);
      setAuthError(mapped.message);
      setIsProviderDisabledError(mapped.isProviderDisabled);
      return false;
    }
  }, []);

  const loginWithUsername = useCallback(async (rawUsername: string, password: string) => {
    setAuthError(null);
    setIsProviderDisabledError(false);
    const normalized = normalizeUsername(rawUsername);
    const syntheticEmail = usernameToAuthEmail(normalized);
    pendingUsernameRef.current = normalized;

    try {
      await signInWithEmailAndPassword(auth, syntheticEmail, password);
      return true;
    } catch (err) {
      pendingUsernameRef.current = null;
      const mapped = mapFirebaseAuthError(err);
      setAuthError(mapped.message);
      setIsProviderDisabledError(mapped.isProviderDisabled);
      return false;
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    setIsProviderDisabledError(false);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      return true;
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setAuthError(mapped.message);
      setIsProviderDisabledError(mapped.isProviderDisabled);
      return false;
    }
  }, []);

  const logoutAccount = useCallback(async () => {
    await signOut(auth);
    setRecentAnalysisResult(null);
    setDynamicQuestions([]);
    dynamicQuestionsCountRef.current = 0;
    setQuestionsError(null);
    setAnalysisError(null);
    setCloudSyncError(null);
    questionHistoryRef.current.clear();
  }, []);

  const refreshCloudData = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (!fbUser) return;
    await hydrateFromCloud(fbUser);
  }, [hydrateFromCloud]);

  const syncUserPreferences = useCallback(
    async (patch: Record<string, unknown>) => {
      const uid = accountUserRef.current?.uid;
      if (!uid) return;
      const userDocRef = doc(db, 'users', uid);
      try {
        await updateDoc(userDocRef, {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    },
    []
  );

  const allCheckIns = useMemo(
    () => [...dbState.checkIns].sort((a, b) => b.timestamp - a.timestamp),
    [dbState.checkIns]
  );

  const latestCheckIn = allCheckIns[0] ?? null;

  const activeWeeklyPlan = useMemo(
    () =>
      [...dbState.weeklyPlans]
        .filter((p) => p.status === 'ACTIVE')
        .sort((a, b) => b.createdAt - a.createdAt)[0] ?? null,
    [dbState.weeklyPlans]
  );

  const allWeeklyPlans = useMemo(
    () => [...dbState.weeklyPlans].sort((a, b) => b.createdAt - a.createdAt),
    [dbState.weeklyPlans]
  );

  const allReviews = useMemo(
    () => [...dbState.weeklyReviews].sort((a, b) => b.createdAt - a.createdAt),
    [dbState.weeklyReviews]
  );

  const aiLearnedProfile = useMemo(
    () => sanitizeAiLearnedProfile(dbState.learnedProfile),
    [dbState.learnedProfile]
  );

  const userLearningModel = useMemo(
    () =>
      computeUserLearningModel({
        checkIns: dbState.checkIns,
        dailyTasks: dbState.dailyTasks,
        weeklyPlans: dbState.weeklyPlans,
        weeklyTasks: dbState.weeklyTasks,
        weeklyReviews: dbState.weeklyReviews,
        trackedScreenHours,
        hasScreenTrackingEnabled,
      }),
    [
      dbState.checkIns,
      dbState.dailyTasks,
      dbState.weeklyPlans,
      dbState.weeklyTasks,
      dbState.weeklyReviews,
      trackedScreenHours,
      hasScreenTrackingEnabled,
    ]
  );

  const userLearningModelRef = useRef<BehavioralUserModel>(userLearningModel);
  const aiLearnedProfileRef = useRef<AiLearnedProfile | null>(aiLearnedProfile);

  useEffect(() => {
    userLearningModelRef.current = userLearningModel;
    aiLearnedProfileRef.current = aiLearnedProfile;
  }, [userLearningModel, aiLearnedProfile]);

  const getWeeklyTasks = useCallback(
    (planId: number) =>
      dbState.weeklyTasks
        .filter((t) => t.planId === planId)
        .sort((a, b) => a.dayNumber - b.dayNumber),
    [dbState.weeklyTasks]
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

  const setBrandTone = useCallback(
    (tone: BrandToneKey) => {
      const safe = sanitizeBrandTone(tone);
      setBrandToneState(safe);
      try {
        localStorage.setItem(PREF_BRAND_TONE, safe);
      } catch {
        // Ignore
      }
      void syncUserPreferences({ brandTone: safe });
    },
    [syncUserPreferences]
  );

  const toggleDarkMode = useCallback(() => {
    const next = !isDarkTheme;
    setDarkModePref(next);
    try {
      localStorage.setItem(PREF_DARK_MODE, String(next));
    } catch {
      // Ignore
    }
    void syncUserPreferences({ isDarkTheme: next });
  }, [isDarkTheme, syncUserPreferences]);

  const setShowMotivationCard = useCallback(
    (show: boolean) => {
      setShowMotivationCardState(show);
      try {
        localStorage.setItem(PREF_SHOW_MOTIVATION, String(show));
      } catch {
        // Ignore
      }
      void syncUserPreferences({ showMotivationCard: show });
    },
    [syncUserPreferences]
  );

  const setTrackedScreenHours = useCallback(
    (hours: number, enabled = true) => {
      const clamped = Number(clampNum(hours, 0, 24, 3.5).toFixed(1));
      setHasScreenTrackingEnabled(enabled);
      setTrackedScreenHoursState(enabled ? clamped : null);
      try {
        localStorage.setItem(PREF_SCREEN_AUTO_ENABLED, String(enabled));
        localStorage.setItem(PREF_SCREEN_HOURS, String(clamped));
      } catch {
        // Ignore
      }
      if (screenPrefDebounceRef.current) {
        clearTimeout(screenPrefDebounceRef.current);
      }
      screenPrefDebounceRef.current = setTimeout(() => {
        void syncUserPreferences({
          hasScreenTrackingEnabled: enabled,
          trackedScreenHours: clamped,
        });
      }, 1000);
    },
    [syncUserPreferences]
  );

  const toggleWeeklyTask = useCallback((taskId: number, isCompleted: boolean) => {
    const completedAt = isCompleted ? Date.now() : null;
    setDbState((prev) => ({
      ...prev,
      weeklyTasks: prev.weeklyTasks.map((t) =>
        t.id === taskId ? { ...t, isCompleted, completedAt } : t
      ),
    }));

    const uid = accountUserRef.current?.uid;
    if (uid) {
      const taskPath = `users/${uid}/weeklyTasks/${taskId}`;
      void updateDoc(doc(db, 'users', uid, 'weeklyTasks', String(taskId)), {
        isCompleted,
        completedAt,
        updatedAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, taskPath));
    }
  }, []);

  const saveWeeklyTaskReflection = useCallback((taskId: number, reflection: string) => {
    const trimmed = clampStr(reflection, 1500, '');
    setDbState((prev) => ({
      ...prev,
      weeklyTasks: prev.weeklyTasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              userReflection: trimmed,
            }
          : t
      ),
    }));

    const uid = accountUserRef.current?.uid;
    if (uid) {
      const taskPath = `users/${uid}/weeklyTasks/${taskId}`;
      void updateDoc(doc(db, 'users', uid, 'weeklyTasks', String(taskId)), {
        userReflection: trimmed,
        updatedAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, taskPath));
    }
  }, []);

  const loadDynamicQuestions = useCallback(async (forceReload = false) => {
    if (isQuestionsLoadingRef.current) return;
    if (!forceReload && dynamicQuestionsCountRef.current > 0) return;

    isQuestionsLoadingRef.current = true;
    setIsQuestionsLoading(true);
    setQuestionsError(null);
    if (forceReload) {
      dynamicQuestionsCountRef.current = 0;
      setDynamicQuestions([]);
    }

    try {
      const learningContext = formatLearningContextForPrompt(
        userLearningModelRef.current,
        aiLearnedProfileRef.current
      );
      const res = await fetchWithTimeout('/api/ai/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          avoidQuestions: questionHistoryRef.current.getRecentQuestions(25),
          userLearningContext: learningContext,
          aiLearnedProfile: aiLearnedProfileRef.current,
        }),
      });
      const data = await fetchJsonSafe<{ questions?: DynamicQuestion[] }>(
        res,
        'Sorular yapay zeka tarafından oluşturulamadı.'
      );
      const questions: DynamicQuestion[] = Array.isArray(data?.questions) ? data.questions : [];
      if (questions.length < 3) {
        throw new Error('Yeterli sayıda dinamik soru üretilemedi.');
      }
      questionHistoryRef.current.recordQuestions(questions.map((q) => q.text));
      dynamicQuestionsCountRef.current = questions.length;
      setDynamicQuestions(questions);

      const uid = accountUserRef.current?.uid;
      if (uid) {
        const sanitizedAsked = sanitizeAskedQuestions(questionHistoryRef.current.getAllQuestions());
        void updateDoc(doc(db, 'users', uid), {
          askedQuestions: sanitizedAsked,
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`));
      }
    } catch (err) {
      setQuestionsError(
        err instanceof Error && err.message
          ? err.message
          : 'Sorular yapay zeka tarafından oluşturulamadı. Lütfen tekrar dene.'
      );
    } finally {
      isQuestionsLoadingRef.current = false;
      setIsQuestionsLoading(false);
    }
  }, []);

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

      const screenHours = clampNum(
        typeof screenHoursOverride === 'number' ? screenHoursOverride : trackedScreenHours ?? 4.0,
        0,
        24,
        4.0
      );

      try {
        const currentWeek = getCurrentWeekString();
        const prevCheckIn = [...dbState.checkIns].sort((a, b) => b.timestamp - a.timestamp)[0] ?? null;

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
          ? dbState.weeklyTasks.filter((t) => t.planId === existingActive.id)
          : [];
        const { completed: completedTasksSummary, uncompleted: uncompletedTasksSummary } =
          summarizeTaskHistory(prevTasks);
        const recentCompletedTasks = collectRecentCompletedTasks(dbState.weeklyTasks, 25);
        const learningContext = formatLearningContextForPrompt(
          userLearningModelRef.current,
          aiLearnedProfileRef.current
        );

        const combinedRes = await fetchWithTimeout('/api/ai/complete-check-in', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            responses,
            screenHours,
            userNotes,
            userPreferences: difficultyGuidance,
            previousReview: taskFeedbackOption
              ? `Görev Değerlendirmesi: ${taskFeedbackOption}. ${difficultyGuidance}`
              : null,
            previousScore: prevCheckIn?.score ?? null,
            completedTasksSummary,
            uncompletedTasksSummary,
            recentCompletedTasks,
            userLearningContext: learningContext,
            learningDataPointsUsed: userLearningModelRef.current.dataPointsUsed,
            aiLearnedProfile: aiLearnedProfileRef.current,
          }),
        });
        const {
          analysis,
          weeklyPlan: generatedPlan,
          learnedProfile: incomingLearnedProfile,
        } = await fetchJsonSafe<{
          analysis: AiAnalysisResult;
          weeklyPlan: GeneratedWeeklyPlan;
          learnedProfile?: AiLearnedProfile | null;
        }>(combinedRes, 'Değerlendirme ve haftalık plan yapay zeka tarafından oluşturulamadı.');
        const nextLearnedProfile =
          sanitizeAiLearnedProfile(incomingLearnedProfile) ?? aiLearnedProfileRef.current ?? null;

        const now = Date.now();
        const startMs = startOfDayMillis(now);
        const endDate = new Date(startMs);
        endDate.setDate(endDate.getDate() + 7);
        const endMs = endDate.getTime();

        let nextId = dbState.nextId;
        const checkInId = nextId++;
        const checkIn: CheckInEntity = {
          id: checkInId,
          weekString: clampStr(currentWeek, 32, '2026-W1'),
          timestamp: now,
          score: clampInt(analysis.score, 0, 100, 50),
          screenHours,
          aiSummary: clampStr(analysis.summary, 2000, 'Değerlendirme tamamlandı.'),
          levelLabel: clampStr(analysis.levelLabel, 80, 'Orta Seviye'),
          motivationQuote: clampStr(analysis.motivationQuote, 800, 'Her adım değerlidir.'),
          motivationAuthor: clampStr(analysis.motivationAuthor, 160, 'Sosyal Pusula'),
          isDemo: false,
        };

        const newDailyTasks: DailyTaskEntity[] = analysis.tasks.map((t) => ({
          id: nextId++,
          checkInId,
          title: clampStr(t.title, 500, 'Günlük adım'),
          category: clampStr(t.category, 64, 'İlk Adım'),
          isCompleted: false,
          dateString: new Date(now).toISOString().slice(0, 10),
          userReflection: '',
        }));

        const completedPlanIds = dbState.weeklyPlans
          .filter((p) => p.status === 'ACTIVE')
          .map((p) => p.id);

        let createdReview: WeeklyReviewEntity | null = null;
        if (existingActive && taskFeedbackOption) {
          createdReview = {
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
            helpfulTasksSummary: clampStr(taskFeedbackOption, 1000, ''),
            challengingTasksSummary: '',
            challengeReasons: '',
            socialChangeLabel: clampStr(taskFeedbackOption, 200, ''),
            socialChangeNote: clampStr(taskFeedbackNote ?? '', 1500, ''),
            nextWeekGoal: clampStr(difficultyGuidance, 1500, ''),
            aiReviewSummary: 'Haftalık yalnızlık testi sırasında görev geri bildirimi kaydedildi.',
            isDemo: false,
            createdAt: now,
          };
        }

        const newPlanId = nextId++;
        const newPlan: WeeklyPlanEntity = {
          id: newPlanId,
          weekString: clampStr(currentWeek, 32, '2026-W1'),
          startDate: startMs,
          endDate: endMs,
          mainGoal: clampStr(generatedPlan.mainGoal, 1000, 'Sosyal bağları güçlendirmek.'),
          focusArea: clampStr(generatedPlan.focusArea, 100, 'Sosyal Bağlar'),
          status: 'ACTIVE',
          isDemo: false,
          createdAt: now,
        };

        const newWeeklyTasks: WeeklyTaskEntity[] = generatedPlan.tasks.map((gt) => ({
          id: nextId++,
          planId: newPlanId,
          dayNumber: clampInt(gt.dayNumber, 1, 7, 1),
          dayLabel: clampStr(formatRollingDayLabel(startMs, gt.dayNumber), 120, '1. Gün'),
          title: clampStr(gt.title, 500, 'Günlük mikro adım'),
          description: clampStr(gt.description, 1200, 'Kısa bir adım'),
          category: clampStr(gt.category, 64, 'Sosyal'),
          isCompleted: false,
          completedAt: null,
          userReflection: '',
        }));

        const uid = accountUserRef.current?.uid;
        if (uid) {
          const batch = writeBatch(db);
          const cloudLearned = sanitizeLearnedProfileForCloud(nextLearnedProfile);
          const userUpdatePatch: Record<string, unknown> = {
            nextId,
            updatedAt: serverTimestamp(),
          };
          if (cloudLearned) {
            userUpdatePatch.learnedProfile = cloudLearned;
          }
          batch.update(doc(db, 'users', uid), userUpdatePatch);
          batch.set(doc(db, 'users', uid, 'checkIns', String(checkIn.id)), {
            ...sanitizeCheckInForCloud(checkIn, uid),
            createdAt: serverTimestamp(),
          });
          for (const dt of newDailyTasks) {
            batch.set(doc(db, 'users', uid, 'dailyTasks', String(dt.id)), {
              ...sanitizeDailyTaskForCloud(dt, uid),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          for (const pid of completedPlanIds) {
            batch.update(doc(db, 'users', uid, 'weeklyPlans', String(pid)), {
              status: 'COMPLETED',
              updatedAt: serverTimestamp(),
            });
          }
          if (createdReview) {
            batch.set(doc(db, 'users', uid, 'weeklyReviews', String(createdReview.id)), {
              ...sanitizeWeeklyReviewForCloud(createdReview, uid),
              createdAt: serverTimestamp(),
            });
          }
          batch.set(doc(db, 'users', uid, 'weeklyPlans', String(newPlan.id)), {
            ...sanitizeWeeklyPlanForCloud(newPlan, uid),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          for (const wt of newWeeklyTasks) {
            batch.set(doc(db, 'users', uid, 'weeklyTasks', String(wt.id)), {
              ...sanitizeWeeklyTaskForCloud(wt, uid),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          try {
            await batch.commit();
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
          }
        }

        setDbState((prev) => ({
          nextId,
          checkIns: [checkIn, ...prev.checkIns],
          dailyTasks: [...newDailyTasks, ...prev.dailyTasks],
          weeklyPlans: [
            newPlan,
            ...prev.weeklyPlans.map((p) =>
              p.status === 'ACTIVE' ? { ...p, status: 'COMPLETED' as const } : p
            ),
          ],
          weeklyTasks: [...prev.weeklyTasks, ...newWeeklyTasks],
          weeklyReviews: createdReview ? [...prev.weeklyReviews, createdReview] : prev.weeklyReviews,
          learnedProfile: nextLearnedProfile,
        }));

        setRecentAnalysisResult(checkIn);
        dynamicQuestionsCountRef.current = 0;
        setDynamicQuestions([]);
        return checkIn;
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
      dbState.checkIns,
      dbState.nextId,
      dbState.weeklyPlans,
      dbState.weeklyTasks,
      isAnalyzing,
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
      nextWeekGoal = null,
      avoidTopics = null,
      screenTimeGoalHours = null,
      digitalBalanceFocus = null,
    }: {
      planId: number;
      feedbackOption: string | null;
      optionalNote: string | null;
      preferredCategory?: string | null;
      easyTaskIds?: number[];
      hardTaskIds?: number[];
      challengeReasons?: string[];
      nextWeekGoal?: string | null;
      avoidTopics?: string | null;
      screenTimeGoalHours?: number | null;
      digitalBalanceFocus?: string | null;
    }): Promise<WeeklyPlanEntity | null> => {
      if (isAnalyzing) return null;
      setIsAnalyzing(true);
      setAnalysisError(null);

      try {
        const currentPlan = dbState.weeklyPlans.find((p) => p.id === planId);
        const weekStr = currentPlan?.weekString ?? getCurrentWeekString();
        const recentCheckIns = [...dbState.checkIns].sort((a, b) => b.timestamp - a.timestamp);
        const pureLonelinessScore = recentCheckIns[0]?.score ?? 50;
        const previousScore = recentCheckIns[1]?.score ?? null;
        const currentScreenHours = trackedScreenHours ?? recentCheckIns[0]?.screenHours ?? null;

        const prevTasks = dbState.weeklyTasks.filter((t) => t.planId === planId);
        const { completed: completedTasksSummary, uncompleted: uncompletedTasksSummary } =
          summarizeTaskHistory(prevTasks);
        const recentCompletedTasks = collectRecentCompletedTasks(dbState.weeklyTasks, 25);

        const easyTasks = prevTasks.filter((t) => easyTaskIds.includes(t.id));
        const hardTasks = prevTasks.filter((t) => hardTaskIds.includes(t.id));
        const easySummary = easyTasks.map((t) => `[${t.category}] ${t.title}`).join('; ');
        const hardSummary = hardTasks.map((t) => `[${t.category}] ${t.title}`).join('; ');
        const reasonsText = challengeReasons.join(', ');
        const cleanNextWeekGoal = (nextWeekGoal ?? '').trim();
        const cleanAvoidTopics = (avoidTopics ?? '').trim();
        const cleanDigitalFocus = (digitalBalanceFocus ?? '').trim();
        const cleanScreenGoal =
          typeof screenTimeGoalHours === 'number' && Number.isFinite(screenTimeGoalHours)
            ? Number(clampNum(screenTimeGoalHours, 0.5, 16, 3.5).toFixed(1))
            : null;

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
        if (cleanNextWeekGoal) difficultyGuidance += ` Sonraki hafta hedefi: ${cleanNextWeekGoal}.`;
        if (cleanAvoidTopics) difficultyGuidance += ` Kaçınılacak konular: ${cleanAvoidTopics}.`;
        if (cleanScreenGoal !== null) difficultyGuidance += ` Günlük ekran süresi hedefi: ${cleanScreenGoal} saat.`;
        if (cleanDigitalFocus) difficultyGuidance += ` Dijital denge tercihi: ${cleanDigitalFocus}.`;
        if (easySummary) difficultyGuidance += ` Rahat yapılan görevler: ${easySummary}.`;
        if (hardSummary) difficultyGuidance += ` Zorlanılan görevler: ${hardSummary}.`;
        if (reasonsText) difficultyGuidance += ` Zorlanma nedeni: ${reasonsText}.`;
        if (optionalNote?.trim()) difficultyGuidance += ` Kullanıcının ek notu: ${optionalNote.trim()}`;

        const learningContext = formatLearningContextForPrompt(
          userLearningModelRef.current,
          aiLearnedProfileRef.current
        );
        const planRes = await fetchWithTimeout('/api/ai/weekly-plan', {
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
            recentCompletedTasks,
            difficultyPreference: feedbackOption,
            preferredCategory,
            easyTasksSummary: easySummary,
            hardTasksSummary: hardSummary,
            challengeReasons: reasonsText,
            easyCategories: easyTasks.map((t) => t.category),
            hardCategories: hardTasks.map((t) => t.category),
            nextWeekGoal: cleanNextWeekGoal,
            avoidTopics: cleanAvoidTopics,
            screenTimeGoalHours: cleanScreenGoal,
            currentScreenHours,
            digitalBalanceFocus: cleanDigitalFocus,
            userLearningContext: learningContext,
            learningDataPointsUsed: userLearningModelRef.current.dataPointsUsed,
            aiLearnedProfile: aiLearnedProfileRef.current,
          }),
        });
        const generatedPlan = await fetchJsonSafe<
          GeneratedWeeklyPlan & { learnedProfile?: AiLearnedProfile | null }
        >(planRes, 'Yeni haftalık plan yapay zeka tarafından oluşturulamadı.');
        const nextLearnedProfile =
          sanitizeAiLearnedProfile(generatedPlan.learnedProfile) ?? aiLearnedProfileRef.current ?? null;

        const now = Date.now();
        const startMs = startOfDayMillis(now);
        const endDate = new Date(startMs);
        endDate.setDate(endDate.getDate() + 7);
        const endMs = endDate.getTime();
        const nextWeekStr = getCurrentWeekString(1);

        let nextId = dbState.nextId;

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
          weekString: clampStr(weekStr, 32, '2026-W1'),
          emotionalRating,
          helpfulTasksSummary: clampStr(
            easySummary || preferredCategory || feedbackOption || 'Değerlendirilmedi',
            1000,
            'Değerlendirilmedi'
          ),
          challengingTasksSummary: clampStr(hardSummary, 1000, ''),
          challengeReasons: clampStr(reasonsText, 500, ''),
          socialChangeLabel: clampStr(feedbackOption || 'İsteğe bağlı atlandı', 200, ''),
          socialChangeNote: clampStr(optionalNote ?? '', 1500, ''),
          nextWeekGoal: clampStr(cleanNextWeekGoal || difficultyGuidance, 1500, ''),
          avoidTopics: clampStr(cleanAvoidTopics, 600, ''),
          screenTimeGoalHours: cleanScreenGoal,
          digitalBalanceFocus: clampStr(cleanDigitalFocus, 200, ''),
          aiReviewSummary:
            'Haftalık değerlendirme kaydedildi. Yeni 7 günlük planın hedeflerine, kaçınmak istediğin konulara ve dijital denge tercihine göre uyarlandı.',
          isDemo: false,
          createdAt: now,
        };

        const newPlanId = nextId++;
        const newPlan: WeeklyPlanEntity = {
          id: newPlanId,
          weekString: clampStr(nextWeekStr, 32, '2026-W1'),
          startDate: startMs,
          endDate: endMs,
          mainGoal: clampStr(generatedPlan.mainGoal, 1000, 'Sosyal bağları güçlendirmek.'),
          focusArea: clampStr(generatedPlan.focusArea, 100, 'Sosyal Bağlar'),
          status: 'ACTIVE',
          isDemo: false,
          createdAt: now,
        };

        const newWeeklyTasks: WeeklyTaskEntity[] = generatedPlan.tasks.map((gt) => ({
          id: nextId++,
          planId: newPlanId,
          dayNumber: clampInt(gt.dayNumber, 1, 7, 1),
          dayLabel: clampStr(formatRollingDayLabel(startMs, gt.dayNumber), 120, '1. Gün'),
          title: clampStr(gt.title, 500, 'Günlük mikro adım'),
          description: clampStr(gt.description, 1200, 'Kısa bir adım'),
          category: clampStr(gt.category, 64, 'Sosyal'),
          isCompleted: false,
          completedAt: null,
          userReflection: '',
        }));

        const uid = accountUserRef.current?.uid;
        if (uid) {
          const batch = writeBatch(db);
          const cloudLearned = sanitizeLearnedProfileForCloud(nextLearnedProfile);
          const userUpdatePatch: Record<string, unknown> = {
            nextId,
            updatedAt: serverTimestamp(),
          };
          if (cloudLearned) {
            userUpdatePatch.learnedProfile = cloudLearned;
          }
          batch.update(doc(db, 'users', uid), userUpdatePatch);
          if (currentPlan && currentPlan.status === 'ACTIVE') {
            batch.update(doc(db, 'users', uid, 'weeklyPlans', String(planId)), {
              status: 'COMPLETED',
              updatedAt: serverTimestamp(),
            });
          }
          batch.set(doc(db, 'users', uid, 'weeklyReviews', String(review.id)), {
            ...sanitizeWeeklyReviewForCloud(review, uid),
            createdAt: serverTimestamp(),
          });
          batch.set(doc(db, 'users', uid, 'weeklyPlans', String(newPlan.id)), {
            ...sanitizeWeeklyPlanForCloud(newPlan, uid),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          for (const wt of newWeeklyTasks) {
            batch.set(doc(db, 'users', uid, 'weeklyTasks', String(wt.id)), {
              ...sanitizeWeeklyTaskForCloud(wt, uid),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          try {
            await batch.commit();
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
          }
        }

        setDbState((prev) => ({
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
          learnedProfile: nextLearnedProfile,
        }));

        return newPlan;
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
    [
      dbState.checkIns,
      dbState.nextId,
      dbState.weeklyPlans,
      dbState.weeklyTasks,
      isAnalyzing,
      trackedScreenHours,
    ]
  );

  const deleteCheckIn = useCallback((id: number) => {
    const uid = accountUserRef.current?.uid;
    const relatedTaskIds = dbState.dailyTasks
      .filter((t) => t.checkInId === id)
      .map((t) => t.id);

    setDbState((prev) => ({
      ...prev,
      checkIns: prev.checkIns.filter((c) => c.id !== id),
      dailyTasks: prev.dailyTasks.filter((t) => t.checkInId !== id),
    }));

    if (uid) {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'users', uid, 'checkIns', String(id)));
      for (const tid of relatedTaskIds) {
        batch.delete(doc(db, 'users', uid, 'dailyTasks', String(tid)));
      }
      void batch.commit().catch((err) =>
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/checkIns/${id}`)
      );
    }
  }, [dbState.dailyTasks]);

  const clearAllUserData = useCallback(() => {
    const uid = accountUserRef.current?.uid;
    const prevSnapshot = dbState;

    setDbState(DEFAULT_DB);
    setRecentAnalysisResult(null);
    dynamicQuestionsCountRef.current = 0;
    setDynamicQuestions([]);
    setQuestionsError(null);
    setAnalysisError(null);
    questionHistoryRef.current.clear();

    if (uid) {
      const batch = writeBatch(db);
      for (const c of prevSnapshot.checkIns) {
        batch.delete(doc(db, 'users', uid, 'checkIns', String(c.id)));
      }
      for (const dt of prevSnapshot.dailyTasks) {
        batch.delete(doc(db, 'users', uid, 'dailyTasks', String(dt.id)));
      }
      for (const wp of prevSnapshot.weeklyPlans) {
        batch.delete(doc(db, 'users', uid, 'weeklyPlans', String(wp.id)));
      }
      for (const wt of prevSnapshot.weeklyTasks) {
        batch.delete(doc(db, 'users', uid, 'weeklyTasks', String(wt.id)));
      }
      for (const wr of prevSnapshot.weeklyReviews) {
        batch.delete(doc(db, 'users', uid, 'weeklyReviews', String(wr.id)));
      }
      batch.update(doc(db, 'users', uid), {
        nextId: 1,
        askedQuestions: [],
        learnedProfile: deleteField(),
        updatedAt: serverTimestamp(),
      });
      void batch.commit().catch((err) =>
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}`)
      );
    } else {
      clearGuestDb();
    }
  }, [dbState]);

  const clearAnalysisError = useCallback(() => {
    setAnalysisError(null);
  }, []);

  const value: CompassContextValue = {
    accountUser,
    isAuthReady,
    isCloudSyncing,
    authError,
    isProviderDisabledError,
    cloudSyncError,
    clearAuthError,
    registerWithUsername,
    loginWithUsername,
    loginWithGoogle,
    logoutAccount,
    refreshCloudData,
    allCheckIns,
    latestCheckIn,
    allDailyTasks: dbState.dailyTasks,
    activeWeeklyPlan,
    allWeeklyPlans,
    allWeeklyTasks: dbState.weeklyTasks,
    allReviews,
    userLearningModel,
    aiLearnedProfile,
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
    clearAnalysisError,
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
