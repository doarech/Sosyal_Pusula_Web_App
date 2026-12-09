import React from 'react';
import { ArrowLeft, CalendarCheck2, Home, Quote, Smartphone } from 'lucide-react';
import { LonelinessScaleBar } from '../components/LonelinessScaleBar';
import { ProfessionalSupportCard } from '../components/ProfessionalSupportCard';
import { ScoreRing } from '../components/ScoreRing';
import { WeeklyTaskCard } from '../components/WeeklyTaskCard';
import { useCompass } from '../data/compassStore';
import { getCategoryTagColors, getScoreColor, SCREEN_TIME_COLOR } from '../theme/brandTones';
import { formatFullDate } from '../utils/statsAnalytics';

interface ResultDetailScreenProps {
  checkInId: number | null;
  onBack: () => void;
  onGoToPlan: () => void;
  onGoHome: () => void;
}

export const ResultDetailScreen: React.FC<ResultDetailScreenProps> = ({
  checkInId,
  onBack,
  onGoToPlan,
  onGoHome,
}) => {
  const {
    allCheckIns,
    latestCheckIn,
    recentAnalysisResult,
    allDailyTasks,
    activeWeeklyPlan,
    getWeeklyTasks,
    getRelativeDayNumber,
    toggleWeeklyTask,
    saveWeeklyTaskReflection,
    formatWeekLabel,
  } = useCompass();

  const checkIn =
    (checkInId !== null ? allCheckIns.find((c) => c.id === checkInId) : null) ??
    recentAnalysisResult ??
    latestCheckIn;

  if (!checkIn) {
    return (
      <div className="max-w-xl mx-auto text-center py-12 space-y-4">
        <p className="text-sm" style={{ color: 'var(--sp-on-surface-variant)' }}>
          Değerlendirme kaydı bulunamadı.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="min-h-[44px] px-5 rounded-2xl text-xs font-bold cursor-pointer"
          style={{ backgroundColor: 'var(--sp-primary)', color: 'var(--sp-on-primary)' }}
        >
          Ana Sayfaya Dön
        </button>
      </div>
    );
  }

  const isLatest = latestCheckIn?.id === checkIn.id;
  const planTasks = isLatest && activeWeeklyPlan ? getWeeklyTasks(activeWeeklyPlan.id) : [];
  const relativeToday = getRelativeDayNumber(activeWeeklyPlan?.startDate);
  const checkInDailyTasks = allDailyTasks.filter((t) => t.checkInId === checkIn.id);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3.5 rounded-2xl border inline-flex items-center gap-2 text-xs font-semibold cursor-pointer hover:opacity-85"
          style={{
            backgroundColor: 'var(--sp-surface)',
            borderColor: 'var(--sp-outline)',
            color: 'var(--sp-on-surface)',
          }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Geri</span>
        </button>

        <div className="text-xs font-medium tabular-nums" style={{ color: 'var(--sp-on-surface-variant)' }}>
          {formatFullDate(checkIn.timestamp)} · {formatWeekLabel(checkIn.weekString)}
        </div>
      </div>

      {/* Main score summary card */}
      <section
        className="rounded-[24px] p-6 border space-y-5"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="flex justify-center">
            <ScoreRing score={checkIn.score} size={142} strokeWidth={11} />
          </div>
          <div className="flex-1 space-y-2.5 text-center sm:text-left">
            <div className="text-xs font-semibold" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Sosyal Denge & Yalnızlık Düzeyi
            </div>
            <h1
              className="text-2xl font-bold font-display"
              style={{ color: getScoreColor(checkIn.score) }}
            >
              {checkIn.levelLabel}
            </h1>
            <div className="inline-flex items-center gap-2 text-xs font-semibold tabular-nums" style={{ color: SCREEN_TIME_COLOR }}>
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>Günlük Ekran Ortalaması: {checkIn.screenHours.toFixed(1)} saat</span>
            </div>
          </div>
        </div>

        <LonelinessScaleBar score={checkIn.score} compact={false} />
      </section>

      <ProfessionalSupportCard score={checkIn.score} />

      {/* Evaluation note */}
      <section
        className="rounded-[22px] p-5 border space-y-2"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <h2 className="text-sm font-bold" style={{ color: 'var(--sp-on-surface)' }}>
          Kısa Değerlendirme Notu
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
          {checkIn.aiSummary}
        </p>
      </section>

      {/* Quote */}
      <section
        className="rounded-[22px] p-5 border space-y-2"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--sp-primary-container) 45%, var(--sp-surface))',
          borderColor: 'var(--sp-outline)',
        }}
      >
        <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--sp-primary)' }}>
          <Quote className="w-4 h-4 shrink-0" />
          <span>Haftanın İlham Sözü</span>
        </div>
        <p className="text-sm leading-relaxed italic" style={{ color: 'var(--sp-on-surface)' }}>
          “{checkIn.motivationQuote}”
        </p>
        <div className="text-xs font-semibold text-right" style={{ color: 'var(--sp-on-surface-variant)' }}>
          — {checkIn.motivationAuthor}
        </div>
      </section>

      {/* Associated 7-day plan tasks or daily tasks */}
      {planTasks.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-bg)' }}>
              Bu Ölçümle Oluşturulan 7 Günlük Plan
            </h2>
            <button
              type="button"
              onClick={onGoToPlan}
              className="text-xs font-semibold cursor-pointer hover:underline whitespace-nowrap"
              style={{ color: 'var(--sp-primary)' }}
            >
              Plan Ekranına Git
            </button>
          </div>
          <div className="space-y-2.5">
            {planTasks.map((task) => (
              <WeeklyTaskCard
                key={task.id}
                task={task}
                isToday={task.dayNumber === relativeToday}
                onToggle={(done) => toggleWeeklyTask(task.id, done)}
                onSaveReflection={(note) => saveWeeklyTaskReflection(task.id, note)}
              />
            ))}
          </div>
        </section>
      ) : checkInDailyTasks.length > 0 ? (
        <section
          className="rounded-[22px] p-5 border space-y-3"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <h2 className="text-sm font-bold" style={{ color: 'var(--sp-on-surface)' }}>
            Önerilen Mikro-Adımlar
          </h2>
          <div className="space-y-2">
            {checkInDailyTasks.map((dt) => {
              const colors = getCategoryTagColors(dt.category);
              return (
                <div
                  key={dt.id}
                  className="p-3 rounded-xl border flex items-center justify-between gap-3"
                  style={{ borderColor: 'var(--sp-outline)' }}
                >
                  <span className="text-xs font-medium" style={{ color: 'var(--sp-on-surface)' }}>
                    {dt.title}
                  </span>
                  <span
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 whitespace-nowrap"
                    style={{ backgroundColor: colors.bg, color: colors.text }}
                  >
                    {dt.category}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
        <button
          type="button"
          onClick={onGoHome}
          className="flex-1 min-h-[46px] px-4 rounded-2xl border text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          style={{ borderColor: 'var(--sp-outline)', color: 'var(--sp-on-surface)' }}
        >
          <Home className="w-4 h-4" />
          <span>Ana Sayfaya Dön</span>
        </button>
        {activeWeeklyPlan && (
          <button
            type="button"
            onClick={onGoToPlan}
            className="flex-1 min-h-[46px] px-4 rounded-2xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--sp-primary)', color: 'var(--sp-on-primary)' }}
          >
            <CalendarCheck2 className="w-4 h-4" />
            <span>Haftalık Plana Geç</span>
          </button>
        )}
      </div>
    </div>
  );
};
