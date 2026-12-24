import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Compass,
  Loader2,
  Quote,
  Settings,
  Smartphone,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { LonelinessScaleBar } from '../components/LonelinessScaleBar';
import { ProfessionalSupportCard } from '../components/ProfessionalSupportCard';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ScoreRing } from '../components/ScoreRing';
import { WeeklyTaskCard } from '../components/WeeklyTaskCard';
import { useCompass } from '../data/compassStore';
import { getScoreColor, SCREEN_TIME_COLOR } from '../theme/brandTones';
import { formatTodayHeader } from '../utils/rollingPlanSchedule';
import { formatFullDate } from '../utils/statsAnalytics';

interface HomeScreenProps {
  onStartCheckIn: () => void;
  onOpenResult: (checkInId: number) => void;
  onNavigateTab: (tab: 'weekly_plan' | 'stats') => void;
  onOpenPlanReview: () => void;
  onOpenScreen: (screen: 'settings' | 'digital_balance') => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onStartCheckIn,
  onOpenResult,
  onNavigateTab,
  onOpenPlanReview,
  onOpenScreen,
}) => {
  const {
    accountUser,
    isCloudSyncing,
    latestCheckIn,
    activeWeeklyPlan,
    getWeeklyTasks,
    getRelativeDayNumber,
    formatShortDayForPlan,
    toggleWeeklyTask,
    saveWeeklyTaskReflection,
    showMotivationCard,
    trackedScreenHours,
    brandTone,
  } = useCompass();

  const planTasks = activeWeeklyPlan ? getWeeklyTasks(activeWeeklyPlan.id) : [];
  const relativeToday = getRelativeDayNumber(activeWeeklyPlan?.startDate);
  const [daySelection, setDaySelection] = useState<{ planId: number | undefined; day: number } | null>(
    null
  );
  const selectedDay =
    daySelection && daySelection.planId === activeWeeklyPlan?.id ? daySelection.day : relativeToday;

  const completedCount = planTasks.filter((t) => t.isCompleted).length;
  const selectedDayTask = planTasks.find((t) => t.dayNumber === selectedDay) ?? planTasks[0] ?? null;
  const displayScreenHours = trackedScreenHours ?? latestCheckIn?.screenHours ?? null;

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={`/logos/${brandTone}.png`}
            alt="Sosyal Pusula"
            className="w-10 h-10 rounded-xl object-cover shrink-0 border"
            style={{ borderColor: 'var(--sp-outline)' }}
          />
          <div className="min-w-0">
            <p className="text-xs font-medium truncate" style={{ color: 'var(--sp-on-surface-variant)' }}>
              {formatTodayHeader()}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold font-display truncate" style={{ color: 'var(--sp-on-bg)' }}>
              Sosyal Pusula
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {accountUser && (
            <button
              type="button"
              onClick={() => onOpenScreen('settings')}
              className="md:hidden min-h-[44px] px-3 rounded-2xl border flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: 'var(--sp-surface)',
                borderColor: 'var(--sp-outline)',
                color: 'var(--sp-primary)',
              }}
              aria-label="Hesap ayarları"
            >
              <UserCheck className="w-4 h-4 shrink-0" />
              <span className="max-w-[90px] truncate">@{accountUser.username}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenScreen('settings')}
            className="min-w-[44px] min-h-[44px] px-3 rounded-2xl border flex items-center gap-2 text-xs font-semibold cursor-pointer transition-colors hover:opacity-85 shrink-0"
            style={{
              backgroundColor: 'var(--sp-surface)',
              borderColor: 'var(--sp-outline)',
              color: 'var(--sp-on-surface)',
            }}
            aria-label="Ayarlar"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Ayarlar</span>
          </button>
        </div>
      </header>

      {isCloudSyncing && (
        <div
          className="rounded-2xl px-4 py-3 border flex items-center gap-2.5 text-xs font-medium"
          style={{
            backgroundColor: 'var(--sp-surface)',
            borderColor: 'var(--sp-outline)',
            color: 'var(--sp-on-surface-variant)',
          }}
        >
          <Loader2 className="w-4 h-4 animate-spin shrink-0" style={{ color: 'var(--sp-primary)' }} />
          <span>Hesap verilerin buluttan yükleniyor...</span>
        </div>
      )}

      <PWAInstallButton variant="home-banner" />

      {!latestCheckIn ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <section
            className="lg:col-span-7 rounded-[24px] p-6 sm:p-8 border flex flex-col justify-between gap-6"
            style={{
              backgroundColor: 'var(--sp-surface)',
              borderColor: 'var(--sp-outline)',
            }}
          >
            <div className="space-y-3">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center"
                style={{ backgroundColor: 'var(--sp-primary-container)' }}
              >
                <Compass className="w-6 h-6" style={{ color: 'var(--sp-primary)' }} />
              </div>
              <h2
                className="text-2xl sm:text-3xl font-bold font-display leading-tight text-balance"
                style={{ color: 'var(--sp-on-surface)' }}
              >
                Sosyal dengeni ve yalnızlık düzeyini keşfet
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Haftalık kısa değerlendirme ile sosyal bağlarını anlamlandır, dijital alışkanlıklarınla
                bağlantısını gör ve sana özel 7 günlük uygulanabilir mikro-adımlar edin.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartCheckIn}
                className="min-h-[48px] px-6 py-3 rounded-2xl text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--sp-primary)',
                  color: 'var(--sp-on-primary)',
                }}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>İlk Ölçümüne Başla</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </section>

          <section
            className="lg:col-span-5 rounded-[24px] p-6 border space-y-4"
            style={{
              backgroundColor: 'var(--sp-surface)',
              borderColor: 'var(--sp-outline)',
            }}
          >
            <h3 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
              Sosyal Pusula Nasıl Çalışır?
            </h3>

            <div className="space-y-3.5">
              {[
                {
                  step: '1',
                  title: 'Haftalık Değerlendirme',
                  desc: 'Her seferinde farklı açılardan sorulan 5 özgün soruyu seçeneklerle veya kendi cümlelerinle yanıtla ve günlük ekran ortalamanı ekle.',
                },
                {
                  step: '2',
                  title: '7 Günlük Mikro-Adımlar',
                  desc: 'Sosyal enerjine ve skoruna göre uyarlanmış, baskısız günlük adımlar kazan; tamamladığın veya zorlandığın görevlere kısa notlar bırak.',
                },
                {
                  step: '3',
                  title: 'Dijital Denge & Analiz',
                  desc: 'Ekran süresi ile yalnızlık eğilimin arasındaki ilişkiyi zaman içinde takip et.',
                },
                {
                  step: '4',
                  title: 'Seni Tanıyan Algoritma',
                  desc: 'Sorulara yazarak verdiğin yanıtlar ve haftalık önerilerdeki görev notların algoritmayı doğrudan şekillendirir; her hafta seni daha iyi tanıyarak sonraki planını tam ritmine göre uyarlar.',
                },
              ].map((item) => (
                <div key={item.step} className="flex items-start gap-3">
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 tabular-nums"
                    style={{
                      backgroundColor: 'var(--sp-primary-container)',
                      color: 'var(--sp-on-primary-container)',
                    }}
                  >
                    {item.step}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
                      {item.title}
                    </div>
                    <p className="text-xs leading-relaxed mt-0.5" style={{ color: 'var(--sp-on-surface-variant)' }}>
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left / Main column */}
          <div className="lg:col-span-7 space-y-5">
            <section
              className="rounded-[24px] p-5 sm:p-6 border space-y-5"
              style={{
                backgroundColor: 'var(--sp-surface)',
                borderColor: 'var(--sp-outline)',
              }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                <div className="flex justify-center sm:justify-start">
                  <ScoreRing score={latestCheckIn.score} size={132} strokeWidth={10} />
                </div>

                <div className="flex-1 space-y-2.5 text-center sm:text-left">
                  <div className="text-xs font-medium" style={{ color: 'var(--sp-on-surface-variant)' }}>
                    Son Ölçüm · {formatFullDate(latestCheckIn.timestamp)}
                  </div>
                  <h2
                    className="text-xl font-bold font-display"
                    style={{ color: getScoreColor(latestCheckIn.score) }}
                  >
                    {latestCheckIn.levelLabel}
                  </h2>
                  <p className="text-xs leading-relaxed line-clamp-3" style={{ color: 'var(--sp-on-surface-variant)' }}>
                    {latestCheckIn.aiSummary}
                  </p>
                </div>
              </div>

              <LonelinessScaleBar score={latestCheckIn.score} compact />

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenResult(latestCheckIn.id)}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-[14px] border text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer hover:opacity-85"
                  style={{
                    borderColor: 'var(--sp-outline)',
                    color: 'var(--sp-on-surface)',
                    backgroundColor: 'transparent',
                  }}
                >
                  <span>Sonuç Detayları</span>
                </button>
                <button
                  type="button"
                  onClick={onStartCheckIn}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-[14px] text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--sp-primary)',
                    color: 'var(--sp-on-primary)',
                  }}
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>Yeni Ölçüm Yap</span>
                </button>
              </div>
            </section>

            <ProfessionalSupportCard score={latestCheckIn.score} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-stretch">
              <div
                className="rounded-[20px] p-4 border flex flex-col justify-between gap-3"
                style={{
                  backgroundColor: 'var(--sp-surface)',
                  borderColor: 'var(--sp-outline)',
                }}
              >
                <button
                  type="button"
                  onClick={() => onNavigateTab('weekly_plan')}
                  className="text-left transition-opacity cursor-pointer hover:opacity-85 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <CalendarCheck2 className="w-4 h-4" style={{ color: 'var(--sp-primary)' }} />
                    <ArrowRight className="w-3.5 h-3.5" style={{ color: 'var(--sp-on-surface-variant)' }} />
                  </div>
                  <div className="text-xs font-medium" style={{ color: 'var(--sp-on-surface-variant)' }}>
                    Haftalık Plan
                  </div>
                  <div className="text-lg font-bold font-display tabular-nums" style={{ color: 'var(--sp-on-surface)' }}>
                    {activeWeeklyPlan ? `${completedCount} / ${planTasks.length} adım` : 'Plan yok'}
                  </div>
                  {activeWeeklyPlan && (
                    <div className="text-[11px] truncate" style={{ color: 'var(--sp-primary)' }}>
                      {activeWeeklyPlan.focusArea}
                    </div>
                  )}
                </button>

                {activeWeeklyPlan && (
                  <div className="pt-2.5 border-t" style={{ borderColor: 'var(--sp-outline)' }}>
                    <button
                      type="button"
                      onClick={onOpenPlanReview}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--sp-primary-container)',
                        color: 'var(--sp-on-primary-container)',
                      }}
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>Planı Bitir</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => onOpenScreen('digital_balance')}
                className="rounded-[20px] p-4 border text-left transition-colors cursor-pointer hover:opacity-90 flex flex-col justify-between gap-3"
                style={{
                  backgroundColor: 'var(--sp-surface)',
                  borderColor: 'var(--sp-outline)',
                }}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Smartphone className="w-4 h-4" style={{ color: SCREEN_TIME_COLOR }} />
                    <ArrowRight className="w-3.5 h-3.5" style={{ color: 'var(--sp-on-surface-variant)' }} />
                  </div>
                  <div className="text-xs font-medium" style={{ color: 'var(--sp-on-surface-variant)' }}>
                    Günlük Ekran
                  </div>
                  <div className="text-lg font-bold font-display tabular-nums" style={{ color: SCREEN_TIME_COLOR }}>
                    {displayScreenHours !== null ? `${displayScreenHours.toFixed(1)} sa` : '—'}
                  </div>
                </div>
                <div className="text-[11px] truncate pt-2.5 border-t" style={{ color: 'var(--sp-on-surface-variant)', borderColor: 'var(--sp-outline)' }}>
                  Dijital Dengeye Git
                </div>
              </button>
            </div>
          </div>

          {/* Right / Action & Motivation column */}
          <div className="lg:col-span-5 space-y-5">
            {activeWeeklyPlan && planTasks.length > 0 && (
              <section
                className="rounded-[24px] p-5 border space-y-4"
                style={{
                  backgroundColor: 'var(--sp-surface)',
                  borderColor: 'var(--sp-outline)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
                      Bugünün Adımı
                    </h3>
                    <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                      {activeWeeklyPlan.focusArea}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('weekly_plan')}
                    className="text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer hover:underline"
                    style={{ color: 'var(--sp-primary)' }}
                  >
                    <span>Tüm Plan</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* 7-day strip */}
                <div className="grid grid-cols-7 gap-1.5">
                  {planTasks.map((task) => {
                    const isSel = task.dayNumber === selectedDay;
                    const isToday = task.dayNumber === relativeToday;
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() =>
                          setDaySelection({ planId: activeWeeklyPlan?.id, day: task.dayNumber })
                        }
                        className="min-h-[54px] rounded-xl border flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer transition-colors tabular-nums"
                        style={{
                          backgroundColor: isSel
                            ? 'var(--sp-primary)'
                            : task.isCompleted
                            ? 'var(--sp-primary-container)'
                            : 'transparent',
                          borderColor: isSel || isToday ? 'var(--sp-primary)' : 'var(--sp-outline)',
                          color: isSel
                            ? 'var(--sp-on-primary)'
                            : task.isCompleted
                            ? 'var(--sp-on-primary-container)'
                            : 'var(--sp-on-surface)',
                        }}
                      >
                        <span>{formatShortDayForPlan(activeWeeklyPlan.startDate, task.dayNumber)}</span>
                        {task.isCompleted ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <span className="text-[10px] opacity-75">{task.dayNumber}.G</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedDayTask && (
                  <WeeklyTaskCard
                    task={selectedDayTask}
                    isToday={selectedDayTask.dayNumber === relativeToday}
                    onToggle={(done) => toggleWeeklyTask(selectedDayTask.id, done)}
                    onSaveReflection={(note) => saveWeeklyTaskReflection(selectedDayTask.id, note)}
                  />
                )}
              </section>
            )}

            {showMotivationCard && (
              <section
                className="rounded-[22px] p-5 border space-y-2.5"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--sp-primary-container) 45%, var(--sp-surface))',
                  borderColor: 'var(--sp-outline)',
                }}
              >
                <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--sp-primary)' }}>
                  <Quote className="w-4 h-4 shrink-0" />
                  <span>Günün İlham Kartı</span>
                </div>
                <p className="text-sm leading-relaxed italic" style={{ color: 'var(--sp-on-surface)' }}>
                  “{latestCheckIn.motivationQuote}”
                </p>
                <div className="text-xs font-semibold text-right" style={{ color: 'var(--sp-on-surface-variant)' }}>
                  — {latestCheckIn.motivationAuthor}
                </div>
              </section>
            )}

            {activeWeeklyPlan && (relativeToday === 7 || completedCount >= 5) && (
              <section
                className="rounded-[22px] p-5 border space-y-3"
                style={{
                  backgroundColor: 'var(--sp-surface)',
                  borderColor: 'var(--sp-primary)',
                }}
              >
                <h3 className="text-sm font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                  Yeni Haftaya Hazır Mısın?
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
                  Mevcut haftalık planının sonuna yaklaştın. Haftayı tamamlayıp yeni bir ölçüm veya
                  uyarlanmış plan başlatabilirsin.
                </p>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenPlanReview}
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer"
                    style={{ borderColor: 'var(--sp-outline)', color: 'var(--sp-on-surface)' }}
                  >
                    Planı Bitir
                  </button>
                  <button
                    type="button"
                    onClick={onStartCheckIn}
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer"
                    style={{ backgroundColor: 'var(--sp-primary)', color: 'var(--sp-on-primary)' }}
                  >
                    Yeni Ölçüm
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
