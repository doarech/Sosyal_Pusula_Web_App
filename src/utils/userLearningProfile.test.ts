import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeUserLearningModel,
  formatLearningContextForPrompt,
  sanitizeAiLearnedProfile,
} from './userLearningProfile';
import type {
  CheckInEntity,
  DailyTaskEntity,
  WeeklyPlanEntity,
  WeeklyReviewEntity,
  WeeklyTaskEntity,
} from '../types/models';

const DAY_MS = 24 * 60 * 60 * 1000;

test('computeUserLearningModel handles empty user gracefully', () => {
  const model = computeUserLearningModel({
    checkIns: [],
    dailyTasks: [],
    weeklyPlans: [],
    weeklyTasks: [],
    weeklyReviews: [],
  });

  assert.equal(model.dataPointsUsed, 0);
  assert.equal(model.learningMaturity, 'new');
  assert.equal(model.scoreTrajectory.trend, 'insufficient');
  assert.equal(model.screenSensitivity.impactLevel, 'insufficient');
  assert.equal(model.adaptiveCalibration.level, 'balanced');

  const dossier = formatLearningContextForPrompt(model);
  assert.match(dossier, /Yeni kullanıcı/);
});

test('computeUserLearningModel detects improving trend, screen sensitivity, category affinities, and personal voice', () => {
  const baseTs = new Date('2026-10-05T09:00:00Z').getTime(); // Monday
  const checkIns: CheckInEntity[] = [
    {
      id: 1,
      weekString: '2026-W41',
      timestamp: baseTs,
      score: 78,
      screenHours: 8.5,
      aiSummary: 'Yoğun ekran sonrası akşamları kopukluk hissi.',
      levelLabel: 'Şiddetli Yalnızlık',
      motivationQuote: 'Q1',
      motivationAuthor: 'A1',
    },
    {
      id: 2,
      weekString: '2026-W42',
      timestamp: baseTs + 7 * DAY_MS,
      score: 69,
      screenHours: 7.0,
      aiSummary: 'Kısa yürüyüşler iyi geldi.',
      levelLabel: 'Yüksek Yalnızlık',
      motivationQuote: 'Q2',
      motivationAuthor: 'A2',
    },
    {
      id: 3,
      weekString: '2026-W43',
      timestamp: baseTs + 14 * DAY_MS,
      score: 54,
      screenHours: 5.0,
      aiSummary: 'Arkadaşlarla kahve enerjini açtı.',
      levelLabel: 'Yüksek Yalnızlık',
      motivationQuote: 'Q3',
      motivationAuthor: 'A3',
    },
    {
      id: 4,
      weekString: '2026-W44',
      timestamp: baseTs + 21 * DAY_MS,
      score: 42,
      screenHours: 4.0,
      aiSummary: 'Dengeli iletişim kuruldu.',
      levelLabel: 'Orta Seviye',
      motivationQuote: 'Q4',
      motivationAuthor: 'A4',
    },
    {
      id: 5,
      weekString: '2026-W45',
      timestamp: baseTs + 28 * DAY_MS,
      score: 36,
      screenHours: 3.5,
      aiSummary: 'Hafta sonu temasları çok besleyici.',
      levelLabel: 'Orta Seviye',
      motivationQuote: 'Q5',
      motivationAuthor: 'A5',
    },
  ];

  const weeklyPlans: WeeklyPlanEntity[] = [
    {
      id: 10,
      weekString: '2026-W45',
      startDate: baseTs + 28 * DAY_MS,
      endDate: baseTs + 35 * DAY_MS,
      mainGoal: 'Yüz yüze kısa sohbetler',
      focusArea: 'Sosyal Bağlar',
      status: 'COMPLETED',
      createdAt: baseTs + 28 * DAY_MS,
    },
  ];

  const weeklyTasks: WeeklyTaskEntity[] = [
    {
      id: 21,
      planId: 10,
      dayNumber: 1,
      dayLabel: '1. Gün',
      title: 'Kısa sesli not bırak',
      description: 'Yakın birine',
      category: 'Sosyal',
      isCompleted: true,
      completedAt: baseTs + 28 * DAY_MS,
      userReflection: 'Çok rahat hissettirdi, hemen dönüş aldım.',
    },
    {
      id: 22,
      planId: 10,
      dayNumber: 2,
      dayLabel: '2. Gün',
      title: 'Öğle yürüyüşü yap',
      description: 'Telefonu cebinde tut',
      category: 'Aktivite',
      isCompleted: true,
      completedAt: baseTs + 29 * DAY_MS,
      userReflection: 'Açık hava iyi geldi.',
    },
    {
      id: 23,
      planId: 10,
      dayNumber: 3,
      dayLabel: '3. Gün',
      title: 'Akşam 2 saat bildirim kapat',
      description: 'Tam detoks',
      category: 'Dijital Detoks',
      isCompleted: false,
      completedAt: null,
      userReflection: '',
    },
    {
      id: 24,
      planId: 10,
      dayNumber: 4,
      dayLabel: '4. Gün',
      title: 'Sosyal medya süresini kısalt',
      description: 'Yatmadan önce bırak',
      category: 'Dijital Detoks',
      isCompleted: false,
      completedAt: null,
      userReflection: '',
    },
  ];

  const dailyTasks: DailyTaskEntity[] = [
    {
      id: 31,
      checkInId: 5,
      title: 'Bir cümlelik minnet mesajı yaz',
      category: 'Sosyal',
      isCompleted: true,
      dateString: '2026-11-02',
      userReflection: 'Anneme yazdım, mutlu oldum.',
    },
  ];

  const weeklyReviews: WeeklyReviewEntity[] = [
    {
      id: 41,
      planId: 10,
      weekString: '2026-W45',
      emotionalRating: 4,
      helpfulTasksSummary: '[Sosyal] Kısa sesli not bırak',
      challengingTasksSummary: '[Dijital Detoks] Akşam 2 saat bildirim kapat',
      challengeReasons: 'Zamanım olmadı, Akşamları yorgundum',
      socialChangeLabel: 'Faydalıydı',
      socialChangeNote: 'Sabahları kısa sohbet çok iyi çalışıyor ama akşamları ekran bırakmak zor.',
      nextWeekGoal: 'Sabah rutinini korumak',
      avoidTopics: 'Kalabalık ortamlar, ani telefon görüşmesi',
      screenTimeGoalHours: 3.5,
      digitalBalanceFocus: 'Yatmadan önce ekransız mola',
      aiReviewSummary: 'Özet',
      createdAt: baseTs + 35 * DAY_MS,
    },
  ];

  const model = computeUserLearningModel({
    checkIns,
    dailyTasks,
    weeklyPlans,
    weeklyTasks,
    weeklyReviews,
    trackedScreenHours: 4.5,
    hasScreenTrackingEnabled: true,
  });

  assert.equal(model.scoreTrajectory.trend, 'improving');
  assert.equal(model.scoreTrajectory.latestScore, 36);
  assert.equal(model.scoreTrajectory.bestScore, 36);
  assert.ok((model.scoreTrajectory.slopePerCheckIn ?? 0) < -5);

  assert.equal(model.screenSensitivity.impactLevel, 'high_risk');
  assert.ok((model.screenSensitivity.correlation ?? 0) > 0.8);

  assert.ok(model.strongestCategories.includes('Sosyal'));
  assert.ok(model.frictionCategories.includes('Dijital Detoks'));
  assert.equal(model.topChallengeReasons[0].reason, 'Zamanım olmadı');
  assert.equal(model.recentReflections.length, 3);
  assert.equal(model.reviewHighlights[0].avoidTopics, 'Kalabalık ortamlar, ani telefon görüşmesi');
  assert.equal(model.reviewHighlights[0].screenTimeGoalHours, 3.5);
  assert.equal(model.reviewHighlights[0].digitalBalanceFocus, 'Yatmadan önce ekransız mola');

  const aiMemory = sanitizeAiLearnedProfile({
    personaSummary: 'Kullanıcı sabahları kısa sesli temaslardan enerji alıyor.',
    preferredRhythm: 'Hafta başı kısa sosyal temaslar',
    adaptationRule: 'Akşam sert detoks yerine sabah 5 dakikalık bağ kurma adımları ver.',
    effectiveStrategies: ['Sesli mesaj bırakmak', 'Öğle yürüyüşü'],
    watchouts: ['Akşam 2 saatlik katı detoks baskısı'],
    updatedAtMs: 123456,
    dataPointsUsed: model.dataPointsUsed,
  });

  assert.ok(aiMemory !== null);
  const promptDossier = formatLearningContextForPrompt(model, aiMemory);
  assert.match(promptDossier, /Sosyal/);
  assert.match(promptDossier, /Dijital Detoks/);
  assert.match(promptDossier, /Anneme yazdım, mutlu oldum\./);
  assert.match(promptDossier, /Kalabalık ortamlar, ani telefon görüşmesi/);
  assert.match(promptDossier, /EkranHedefi=3\.5sa/);
  assert.match(promptDossier, /Yatmadan önce ekransız mola/);
  assert.match(promptDossier, /YAPAY ZEKANIN ÖNCEKİ ÖĞRENMELERİ/);
});

test('computeUserLearningModel softens calibration when user struggles and loneliness score worsens', () => {
  const now = Date.now();
  const model = computeUserLearningModel({
    checkIns: [
      {
        id: 1,
        weekString: '2026-W40',
        timestamp: now - 7 * DAY_MS,
        score: 55,
        screenHours: 6,
        aiSummary: 'Orta.',
        levelLabel: 'Yüksek Yalnızlık',
        motivationQuote: 'Q',
        motivationAuthor: 'A',
      },
      {
        id: 2,
        weekString: '2026-W41',
        timestamp: now,
        score: 82,
        screenHours: 8,
        aiSummary: 'Yoğun izolasyon.',
        levelLabel: 'Şiddetli Yalnızlık',
        motivationQuote: 'Q',
        motivationAuthor: 'A',
      },
    ],
    dailyTasks: [],
    weeklyPlans: [
      {
        id: 1,
        weekString: '2026-W40',
        startDate: now - 7 * DAY_MS,
        endDate: now,
        mainGoal: 'Hedef',
        focusArea: 'İlk Adımlar',
        status: 'COMPLETED',
        createdAt: now - 7 * DAY_MS,
      },
    ],
    weeklyTasks: [
      {
        id: 1,
        planId: 1,
        dayNumber: 1,
        dayLabel: '1. Gün',
        title: 'Görev 1',
        description: 'Açıklama',
        category: 'Sosyal',
        isCompleted: false,
        completedAt: null,
        userReflection: '',
      },
      {
        id: 2,
        planId: 1,
        dayNumber: 2,
        dayLabel: '2. Gün',
        title: 'Görev 2',
        description: 'Açıklama',
        category: 'Aktivite',
        isCompleted: false,
        completedAt: null,
        userReflection: '',
      },
    ],
    weeklyReviews: [
      {
        id: 1,
        planId: 1,
        weekString: '2026-W40',
        emotionalRating: 1,
        helpfulTasksSummary: '',
        challengingTasksSummary: '[Sosyal] Görev 1',
        challengeReasons: 'Başlamaya çekindim',
        socialChangeLabel: 'Görevleri tamamlayamadım',
        socialChangeNote: 'Çok yorgun ve çekingen hissettim.',
        nextWeekGoal: '',
        aiReviewSummary: '',
        createdAt: now - 1000,
      },
    ],
  });

  assert.equal(model.scoreTrajectory.trend, 'worsening');
  assert.equal(model.adaptiveCalibration.level, 'very_gentle');
  assert.equal(model.adaptiveCalibration.recommendedMaxMinutes, 5);
});
