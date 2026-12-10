import React, { useState } from 'react';
import { AlertCircle, CalendarCheck2, CalendarPlus, Check, Loader2, Sparkles, X } from 'lucide-react';
import { WeeklyTaskCard } from '../components/WeeklyTaskCard';
import { useCompass } from '../data/compassStore';
import { downloadIcsFile, generateWeeklyPlanIcs } from '../utils/reminderCalendar';

interface WeeklyPlanScreenProps {
  onStartCheckIn: () => void;
}

const OVERALL_DIFFICULTIES = [
  'Çok kolaydı',
  'Tam kararındaydı',
  'Biraz zorladı',
  'Fazla zordu',
];

const CHALLENGE_REASONS = [
  'Zaman bulamadım',
  'Enerjim yetmedi',
  'Çekindim / Kaygılandım',
  'Ortam uygun değildi',
  'Adım çok büyüktü',
];

const PREFERRED_CATEGORIES = [
  'Sosyal',
  'Aktivite',
  'Dijital Detoks',
  'İlk Adım',
  'Dengeli Karışım',
];

export const WeeklyPlanScreen: React.FC<WeeklyPlanScreenProps> = ({ onStartCheckIn }) => {
  const {
    activeWeeklyPlan,
    getWeeklyTasks,
    getRelativeDayNumber,
    formatPlanRange,
    toggleWeeklyTask,
    saveWeeklyTaskReflection,
    submitWeeklyTaskEvaluation,
    isAnalyzing,
    analysisError,
    clearAnalysisError,
  } = useCompass();

  const [showSurvey, setShowSurvey] = useState(false);
  const [feedbackOption, setFeedbackOption] = useState<string | null>('Tam kararındaydı');
  const [taskRatings, setTaskRatings] = useState<Record<number, 'easy' | 'hard'>>({});
  const [challengeReasons, setChallengeReasons] = useState<string[]>([]);
  const [preferredCategory, setPreferredCategory] = useState<string | null>('Dengeli Karışım');
  const [optionalNote, setOptionalNote] = useState('');
  const [calendarSavedNote, setCalendarSavedNote] = useState(false);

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

  const easyTaskIds = Object.entries(taskRatings)
    .filter(([, v]) => v === 'easy')
    .map(([id]) => Number(id));
  const hardTaskIds = Object.entries(taskRatings)
    .filter(([, v]) => v === 'hard')
    .map(([id]) => Number(id));

  const showChallengeSection =
    hardTaskIds.length > 0 ||
    feedbackOption === 'Biraz zorladı' ||
    feedbackOption === 'Fazla zordu';

  const handleOpenSurvey = () => {
    clearAnalysisError();
    setFeedbackOption('Tam kararındaydı');
    setTaskRatings({});
    setChallengeReasons([]);
    setPreferredCategory('Dengeli Karışım');
    setOptionalNote('');
    setShowSurvey(true);
  };

  const handleMarkAllEasy = () => {
    const next: Record<number, 'easy' | 'hard'> = {};
    tasks.forEach((t) => {
      next[t.id] = 'easy';
    });
    setTaskRatings(next);
  };

  const handleToggleReason = (reason: string) => {
    setChallengeReasons((prev) =>
      prev.includes(reason) ? prev.filter((r) => r !== reason) : [...prev, reason]
    );
  };

  const handleSubmitSurvey = async () => {
    const created = await submitWeeklyTaskEvaluation({
      planId: activeWeeklyPlan.id,
      feedbackOption,
      optionalNote,
      preferredCategory,
      easyTaskIds,
      hardTaskIds,
      challengeReasons: showChallengeSection ? challengeReasons : [],
    });
    if (created) {
      setShowSurvey(false);
    }
  };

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
          className="px-3.5 py-2 rounded-2xl border text-xs font-bold tabular-nums"
          style={{
            backgroundColor: 'var(--sp-surface)',
            borderColor: 'var(--sp-outline)',
            color: 'var(--sp-on-surface)',
          }}
        >
          {completedCount} / {tasks.length} adım · %{progressPct}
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
            <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Bugün planın {relativeToday}. günündesin. Adımları dilediğin sırayla işaretleyip kısa
              deneyim notu ekleyebilirsin.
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
              Bu planı bitirdiğinde 30 saniyelik bir değerlendirme ile gelecek haftanın görevlerini
              tam ihtiyacına göre uyarlayabiliriz.
            </p>
            <button
              type="button"
              onClick={handleOpenSurvey}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: 'var(--sp-primary)',
                color: 'var(--sp-on-primary)',
              }}
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>Planı Bitir</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const ics = generateWeeklyPlanIcs({
                  plan: activeWeeklyPlan,
                  tasks,
                  timeStr: '20:00',
                });
                downloadIcsFile(`sosyal-pusula-plan-${activeWeeklyPlan.weekString}.ics`, ics);
                setCalendarSavedNote(true);
                setTimeout(() => setCalendarSavedNote(false), 3500);
              }}
              className="w-full min-h-[42px] px-4 py-2 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: 'var(--sp-surface)',
                borderColor: 'var(--sp-outline)',
                color: 'var(--sp-on-surface)',
              }}
            >
              <CalendarPlus className="w-4 h-4 shrink-0" />
              <span>
                {calendarSavedNote ? 'Takvim Dosyası (.ics) İndirildi' : 'Planı Takvime Aktar (.ics)'}
              </span>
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

      {/* Weekly End Survey Modal */}
      {showSurvey && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          onClick={() => !isAnalyzing && setShowSurvey(false)}
        >
          <div
            className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-3xl p-6 border shadow-2xl space-y-5"
            style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
                  Hafta Sonu Değerlendirmesi
                </h3>
                <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                  Yanıtların yeni 7 günlük planını kişiselleştirir
                </p>
              </div>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => setShowSurvey(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
                style={{ color: 'var(--sp-on-surface-variant)' }}
                aria-label="Kapat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Q1 */}
            <div className="space-y-2">
              <div className="text-xs font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                1. Bu haftaki adımların genel temposu nasıldı?
              </div>
              <div className="grid grid-cols-2 gap-2">
                {OVERALL_DIFFICULTIES.map((opt) => {
                  const isSel = feedbackOption === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setFeedbackOption(opt)}
                      className="min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: isSel ? 'var(--sp-primary-container)' : 'transparent',
                        borderColor: isSel ? 'var(--sp-primary)' : 'var(--sp-outline)',
                        color: isSel ? 'var(--sp-on-primary-container)' : 'var(--sp-on-surface)',
                      }}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Q2 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                  2. Hangi adımlar rahattı, hangileri zorladı?
                </div>
                <button
                  type="button"
                  onClick={handleMarkAllEasy}
                  className="text-[11px] font-semibold cursor-pointer hover:underline whitespace-nowrap"
                  style={{ color: 'var(--sp-primary)' }}
                >
                  Tümü Rahattı
                </button>
              </div>
              <div className="space-y-2">
                {tasks.map((task) => {
                  const rating = taskRatings[task.id];
                  return (
                    <div
                      key={task.id}
                      className="p-3 rounded-xl border flex items-center justify-between gap-3"
                      style={{
                        backgroundColor:
                          'color-mix(in srgb, var(--sp-surface-variant) 35%, var(--sp-surface))',
                        borderColor: 'var(--sp-outline)',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold" style={{ color: 'var(--sp-primary)' }}>
                          {task.dayNumber}. Gün · {task.category}
                        </div>
                        <div className="text-xs font-medium truncate" style={{ color: 'var(--sp-on-surface)' }}>
                          {task.title}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setTaskRatings((prev) => ({
                              ...prev,
                              [task.id]: rating === 'easy' ? (undefined as any) : 'easy',
                            }))
                          }
                          className="min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
                          style={{
                            backgroundColor:
                              rating === 'easy' ? 'var(--sp-primary)' : 'var(--sp-surface)',
                            borderColor: rating === 'easy' ? 'var(--sp-primary)' : 'var(--sp-outline)',
                            color: rating === 'easy' ? 'var(--sp-on-primary)' : 'var(--sp-on-surface)',
                          }}
                        >
                          Rahattı
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setTaskRatings((prev) => ({
                              ...prev,
                              [task.id]: rating === 'hard' ? (undefined as any) : 'hard',
                            }))
                          }
                          className="min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
                          style={{
                            backgroundColor:
                              rating === 'hard' ? 'var(--sp-error-container)' : 'var(--sp-surface)',
                            borderColor: rating === 'hard' ? 'var(--sp-error)' : 'var(--sp-outline)',
                            color:
                              rating === 'hard'
                                ? 'var(--sp-on-error-container)'
                                : 'var(--sp-on-surface)',
                          }}
                        >
                          Zorladı
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Conditional Q3 */}
            {showChallengeSection && (
              <div className="space-y-2">
                <div className="text-xs font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                  3. Zorlanmanın temel nedeni neydi?
                </div>
                <div className="flex flex-wrap gap-2">
                  {CHALLENGE_REASONS.map((reason) => {
                    const isSel = challengeReasons.includes(reason);
                    return (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => handleToggleReason(reason)}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
                        style={{
                          backgroundColor: isSel ? 'var(--sp-primary-container)' : 'transparent',
                          borderColor: isSel ? 'var(--sp-primary)' : 'var(--sp-outline)',
                          color: isSel ? 'var(--sp-on-primary-container)' : 'var(--sp-on-surface)',
                        }}
                      >
                        {reason}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Q4 */}
            <div className="space-y-2">
              <div className="text-xs font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                {showChallengeSection ? '4.' : '3.'} Önümüzdeki hafta hangi tür adımlar ağırlıkta olsun?
              </div>
              <div className="flex flex-wrap gap-2">
                {PREFERRED_CATEGORIES.map((cat) => {
                  const isSel = preferredCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setPreferredCategory(cat)}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: isSel ? 'var(--sp-primary)' : 'transparent',
                        borderColor: isSel ? 'var(--sp-primary)' : 'var(--sp-outline)',
                        color: isSel ? 'var(--sp-on-primary)' : 'var(--sp-on-surface)',
                      }}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Note */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold block" style={{ color: 'var(--sp-on-surface)' }}>
                Kısa Not (İsteğe bağlı)
              </label>
              <textarea
                rows={2}
                value={optionalNote}
                onChange={(e) => setOptionalNote(e.target.value)}
                placeholder="Gelecek hafta için özel bir isteğin var mı?"
                className="w-full p-3 rounded-xl border text-xs outline-none resize-none"
                style={{
                  backgroundColor: 'var(--sp-surface)',
                  borderColor: 'var(--sp-outline)',
                  color: 'var(--sp-on-surface)',
                }}
              />
            </div>

            {analysisError && (
              <div
                className="rounded-2xl p-3.5 border text-xs flex items-center gap-2.5"
                style={{
                  backgroundColor: 'var(--sp-error-container)',
                  borderColor: 'var(--sp-error)',
                  color: 'var(--sp-on-error-container)',
                }}
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{analysisError}</span>
              </div>
            )}

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => setShowSurvey(false)}
                className="flex-1 min-h-[46px] px-4 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50"
                style={{ borderColor: 'var(--sp-outline)', color: 'var(--sp-on-surface)' }}
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={handleSubmitSurvey}
                className="flex-1 min-h-[46px] px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
                style={{ backgroundColor: 'var(--sp-primary)', color: 'var(--sp-on-primary)' }}
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Yeni Plan Oluşturuluyor...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Kaydet & Yeni Plan Üret</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
