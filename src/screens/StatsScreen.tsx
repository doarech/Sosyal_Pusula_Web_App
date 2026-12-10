import React, { useMemo, useState } from 'react';
import { BarChart3, Sparkles } from 'lucide-react';
import {
  CategoryBreakdownCard,
  DayConsistencyChartCard,
  LevelDistributionCard,
  LonelinessTrendChartCard,
  PlanProgressChartCard,
  ScreenTimeTrendChartCard,
  ScreenVsScoreScatterCard,
  SurveyAnalyticsCard,
  TaskCompletionOverviewCard,
} from '../components/Charts';
import { PersonalLearningCard } from '../components/PersonalLearningCard';
import { useCompass } from '../data/compassStore';
import { getScoreColor, SCREEN_TIME_COLOR } from '../theme/brandTones';
import {
  computeStatsSnapshot,
  STATS_TABS,
  STATS_TIMEFRAMES,
  type StatsTabKey,
  type StatsTimeframeKey,
} from '../utils/statsAnalytics';

interface StatsScreenProps {
  onStartCheckIn: () => void;
}

export const StatsScreen: React.FC<StatsScreenProps> = ({ onStartCheckIn }) => {
  const {
    allCheckIns,
    allWeeklyPlans,
    allWeeklyTasks,
    allReviews,
    userLearningModel,
    aiLearnedProfile,
  } = useCompass();

  const [timeframe, setTimeframe] = useState<StatsTimeframeKey>('FOUR_WEEKS');
  const [activeTab, setActiveTab] = useState<StatsTabKey>('OVERVIEW');

  const snapshot = useMemo(
    () =>
      computeStatsSnapshot(
        allCheckIns,
        allWeeklyPlans,
        allWeeklyTasks,
        allReviews,
        timeframe
      ),
    [allCheckIns, allWeeklyPlans, allWeeklyTasks, allReviews, timeframe]
  );

  if (allCheckIns.length === 0 && allWeeklyPlans.length === 0) {
    return (
      <div
        className="rounded-[24px] p-8 border text-center space-y-4 max-w-xl mx-auto"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div
          className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
          style={{ backgroundColor: 'var(--sp-primary-container)' }}
        >
          <BarChart3 className="w-6 h-6" style={{ color: 'var(--sp-primary)' }} />
        </div>
        <h2 className="text-xl font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
          Henüz İstatistik Verisi Yok
        </h2>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
          İlk değerlendirmeni tamamladıktan sonra yalnızlık skoru eğilimlerin, ekran süresi dengen
          ve haftalık adım istatistiklerin burada belirecek.
        </p>
        <button
          type="button"
          onClick={onStartCheckIn}
          className="min-h-[46px] px-6 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          style={{ backgroundColor: 'var(--sp-primary)', color: 'var(--sp-on-primary)' }}
        >
          <Sparkles className="w-4 h-4" />
          <span>İlk Ölçümüne Başla</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display" style={{ color: 'var(--sp-on-bg)' }}>
            İstatistikler & Analiz
          </h1>
          <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
            {snapshot.timeframeLabel} verilerine göre sosyal denge ve ilerleme özetin
          </p>
        </div>

        {/* Timeframe filter */}
        <div
          className="inline-flex p-1 rounded-2xl border self-start"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          {STATS_TIMEFRAMES.map((tf) => {
            const isSel = tf.key === timeframe;
            return (
              <button
                key={tf.key}
                type="button"
                onClick={() => setTimeframe(tf.key)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                style={{
                  backgroundColor: isSel ? 'var(--sp-primary)' : 'transparent',
                  color: isSel ? 'var(--sp-on-primary)' : 'var(--sp-on-surface-variant)',
                }}
              >
                {tf.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Tabs */}
      <div
        className="grid grid-cols-3 p-1 rounded-2xl border gap-1"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        {STATS_TABS.map((tab) => {
          const isSel = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
              style={{
                backgroundColor: isSel ? 'var(--sp-primary-container)' : 'transparent',
                color: isSel ? 'var(--sp-on-primary-container)' : 'var(--sp-on-surface-variant)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'OVERVIEW' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 tabular-nums">
            <div
              className="rounded-[20px] p-4 border"
              style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
            >
              <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Son Skor
              </div>
              <div
                className="text-2xl font-bold font-display mt-1"
                style={{
                  color:
                    snapshot.latestScore !== null
                      ? getScoreColor(snapshot.latestScore)
                      : 'var(--sp-on-surface)',
                }}
              >
                {snapshot.latestScore ?? '—'}
              </div>
            </div>

            <div
              className="rounded-[20px] p-4 border"
              style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
            >
              <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Ortalama Skor
              </div>
              <div className="text-2xl font-bold font-display mt-1" style={{ color: 'var(--sp-on-surface)' }}>
                {snapshot.checkInsChrono.length > 0 ? snapshot.avgScore : '—'}
              </div>
            </div>

            <div
              className="rounded-[20px] p-4 border"
              style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
            >
              <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                En İyi Skor
              </div>
              <div className="text-2xl font-bold font-display mt-1" style={{ color: 'var(--sp-primary)' }}>
                {snapshot.bestScore ?? '—'}
              </div>
            </div>

            <div
              className="rounded-[20px] p-4 border"
              style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
            >
              <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Ölçüm Sayısı
              </div>
              <div className="text-2xl font-bold font-display mt-1" style={{ color: 'var(--sp-on-surface)' }}>
                {snapshot.checkInsChrono.length}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7">
              <LonelinessTrendChartCard
                checkInsChrono={snapshot.checkInsChrono}
                scoreDelta={snapshot.scoreDelta}
              />
            </div>
            <div className="lg:col-span-5">
              <LevelDistributionCard buckets={snapshot.levelDistribution} />
            </div>
          </div>

          <PersonalLearningCard model={userLearningModel} aiLearnedProfile={aiLearnedProfile} />
        </div>
      )}

      {activeTab === 'SCREEN_BALANCE' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 tabular-nums">
            <div
              className="rounded-[20px] p-4 border"
              style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
            >
              <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Ortalama Ekran
              </div>
              <div className="text-2xl font-bold font-display mt-1" style={{ color: SCREEN_TIME_COLOR }}>
                {snapshot.avgScreenHours.toFixed(1)} sa
              </div>
            </div>

            <div
              className="rounded-[20px] p-4 border"
              style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
            >
              <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                En Düşük / Yüksek
              </div>
              <div className="text-lg font-bold font-display mt-1.5" style={{ color: 'var(--sp-on-surface)' }}>
                {snapshot.minScreenHours !== null && snapshot.maxScreenHours !== null
                  ? `${snapshot.minScreenHours.toFixed(1)} – ${snapshot.maxScreenHours.toFixed(1)} sa`
                  : '—'}
              </div>
            </div>

            <div
              className="col-span-2 sm:col-span-1 rounded-[20px] p-4 border"
              style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
            >
              <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Son Değişim
              </div>
              <div className="text-2xl font-bold font-display mt-1" style={{ color: 'var(--sp-on-surface)' }}>
                {snapshot.screenDelta === null
                  ? '—'
                  : `${snapshot.screenDelta > 0 ? '+' : ''}${snapshot.screenDelta.toFixed(1)} sa`}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <ScreenTimeTrendChartCard
              checkInsChrono={snapshot.checkInsChrono}
              avgScreenHours={snapshot.avgScreenHours}
            />
            <ScreenVsScoreScatterCard
              checkInsChrono={snapshot.checkInsChrono}
              correlation={snapshot.correlation}
            />
          </div>
        </div>
      )}

      {activeTab === 'TASKS_SURVEY' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div className="space-y-5">
            <TaskCompletionOverviewCard
              completedCount={snapshot.completedTasksCount}
              totalCount={snapshot.totalTasksCount}
              completionRate={snapshot.overallCompletionRate}
              reflectionCount={snapshot.reflectionCount}
              planCount={snapshot.plansChrono.length}
            />
            <CategoryBreakdownCard categories={snapshot.categoryStats} />
            <DayConsistencyChartCard daySeries={snapshot.dayConsistencySeries} />
          </div>

          <div className="space-y-5">
            <PlanProgressChartCard planSeries={snapshot.planCompletionSeries} />
            <SurveyAnalyticsCard
              reviewsChrono={snapshot.reviewsChrono}
              avgEmotionalRating={snapshot.avgEmotionalRating}
              totalEasyMarked={snapshot.totalEasyMarked}
              totalHardMarked={snapshot.totalHardMarked}
              difficultyBreakdown={snapshot.difficultyBreakdown}
              challengeReasonCounts={snapshot.challengeReasonCounts}
            />
          </div>
        </div>
      )}
    </div>
  );
};
