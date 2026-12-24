import React from 'react';
import { CalendarCheck2, Check, Sparkles } from 'lucide-react';
import { WeeklyTaskCard } from '../components/WeeklyTaskCard';
import { useCompass } from '../data/compassStore';

interface WeeklyPlanScreenProps {
  onStartCheckIn: () => void;
  onOpenPlanReview: () => void;
}

export const WeeklyPlanScreen: React.FC<WeeklyPlanScreenProps> = ({
  onStartCheckIn,
  onOpenPlanReview,
}) => {
  const {
    activeWeeklyPlan,
    getWeeklyTasks,
    getRelativeDayNumber,
    formatPlanRange,
    toggleWeeklyTask,
    saveWeeklyTaskReflection,
  } = useCompass();

  if (!activeWeeklyPlan) {
    return (
      <div
        className="rounded-[24px] p-8 border text-center space-y-4 max-w-xl mx-auto"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div
          className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
          style={{ backgroundColor: 'var(--sp-primary-container)' }}
        >
          <CalendarCheck2 className="w-6 h-6" style={{ color: 'var(--sp-primary)' }} />
        </div>
        <h2 className="text-xl font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
          Henüz Aktif Haftalık Planın Yok
        </h2>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
          İlk ölçümünü tamamladığında mevcut sosyal enerjine uygun, 7 günlük baskısız mikro-adımlar
          burada oluşturulacak.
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

  const tasks = getWeeklyTasks(activeWeeklyPlan.id);
  const completedCount = tasks.filter((t) => t.isCompleted).length;
  const progressPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;
  const relativeToday = getRelativeDayNumber(activeWeeklyPlan.startDate);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tabular-nums" style={{ color: 'var(--sp-primary)' }}>
            {formatPlanRange(activeWeeklyPlan.startDate)}
          </p>
          <h1 className="text-2xl font-bold font-display" style={{ color: 'var(--sp-on-bg)' }}>
            7 Günlük Planım
          </h1>
        </div>
        <div
          className="text-xs font-bold tabular-nums"
          style={{ color: 'var(--sp-on-surface-variant)' }}
        >
          <span>
            {completedCount} / {tasks.length} adım
          </span>
          <span aria-hidden="true" className="mx-1.5">
            ·
          </span>
          <span style={{ color: 'var(--sp-primary)' }}>%{progressPct}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 space-y-4">
          <section
            className="rounded-[22px] p-5 border space-y-3"
            style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
          >
            <div className="text-xs font-bold" style={{ color: 'var(--sp-primary)' }}>
              Haftalık Odak · {activeWeeklyPlan.focusArea}
            </div>
            <h2 className="text-base font-bold leading-snug" style={{ color: 'var(--sp-on-surface)' }}>
              {activeWeeklyPlan.mainGoal}
            </h2>
            <div
              className="w-full h-2.5 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--sp-surface-variant)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: 'var(--sp-primary)',
                }}
              />
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Bugün planın {relativeToday}. günündesin. Adımları dilediğin sırayla işaretleyip Not
              bırakabilirsin; yazdığın notlar sonraki haftaların planını doğrudan şekillendirir.
            </p>
          </section>

          <section
            className="rounded-[22px] p-5 border space-y-3"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--sp-primary-container) 42%, var(--sp-surface))',
              borderColor: 'var(--sp-outline)',
            }}
          >
            <h3 className="text-sm font-bold" style={{ color: 'var(--sp-on-surface)' }}>
              Haftayı Tamamla
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Bu planı bitirdiğinde sonraki hafta hedefin, kaçınmak istediğin konular ve dijital
              denge tercihlerinle yeni 7 günlük planını oluşturabilirsin.
            </p>
            <button
              type="button"
              onClick={onOpenPlanReview}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: 'var(--sp-primary)',
                color: 'var(--sp-on-primary)',
              }}
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>Planı Bitir</span>
            </button>
          </section>
        </div>

        <div className="lg:col-span-8 space-y-3">
          {tasks.map((task) => (
            <WeeklyTaskCard
              key={task.id}
              task={task}
              isToday={task.dayNumber === relativeToday}
              onToggle={(done) => toggleWeeklyTask(task.id, done)}
              onSaveReflection={(note) => saveWeeklyTaskReflection(task.id, note)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
