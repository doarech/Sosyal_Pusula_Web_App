import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarCheck2,
  Check,
  Edit3,
  Loader2,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useCompass } from '../data/compassStore';
import { SCREEN_TIME_COLOR } from '../theme/brandTones';

interface PlanReviewScreenProps {
  onBack: () => void;
  onComplete: () => void;
  onStartCheckIn: () => void;
}

const OVERALL_DIFFICULTIES: { value: string; hint: string }[] = [
  { value: 'Çok kolaydı', hint: 'Biraz daha zengin adımlar açabiliriz' },
  { value: 'Tam kararındaydı', hint: 'Aynı dengeli ritimde devam edelim' },
  { value: 'Biraz zorladı', hint: 'Sonraki haftayı biraz hafifletelim' },
  { value: 'Fazla zordu', hint: 'Baskısız, çok küçük adımlara dönelim' },
];

const CHALLENGE_REASONS = [
  'Zaman bulamadım',
  'Enerjim yetmedi',
  'Çekindim / Kaygılandım',
  'Ortam uygun değildi',
  'Adım çok büyüktü',
  'Rutinime uymadı / Unuttum',
];

const NEXT_WEEK_GOAL_PRESETS = [
  'Eski bir arkadaşımla görüşmek',
  'Daha rahat sohbet başlatmak',
  'Dışarıda daha çok vakit geçirmek',
  'Kendime sakin bir rutin kurmak',
];

const AVOID_TOPIC_PRESETS = [
  'Kalabalık ortamlar',
  'Telefon görüşmesi',
  'Yabancılarla sohbet',
  'Geç saat dışarı çıkma',
  'Uzun süreli görevler',
];

const DIGITAL_BALANCE_OPTIONS = [
  'Yatmadan önce ekransız mola',
  'Pasif akış yerine gerçek sohbet',
  'Bildirim sessiz saatleri',
  'Şu an dengem iyi, özel odak gerekmiyor',
];

const PREFERRED_CATEGORIES = [
  'Dengeli Karışım',
  'Sosyal',
  'Aktivite',
  'Dijital Detoks',
  'İlk Adım',
];

const LOADING_MESSAGES = [
  'Yanıtların ve görev notların analiz ediliyor...',
  'Hedeflerin ve kaçınmak istediğin konular işleniyor...',
  'Dijital denge ve kişisel ritmine göre yeni 7 gün hazırlanıyor...',
];

export const PlanReviewScreen: React.FC<PlanReviewScreenProps> = ({
  onBack,
  onComplete,
  onStartCheckIn,
}) => {
  const {
    activeWeeklyPlan,
    latestCheckIn,
    trackedScreenHours,
    getWeeklyTasks,
    formatPlanRange,
    saveWeeklyTaskReflection,
    submitWeeklyTaskEvaluation,
    isAnalyzing,
    analysisError,
    clearAnalysisError,
  } = useCompass();

  const baselineScreenHours = trackedScreenHours ?? latestCheckIn?.screenHours ?? 4.0;
  const initialScreenGoal = Number(
    Math.max(1.0, Math.min(12.0, Math.round((baselineScreenHours - 0.5) * 2) / 2)).toFixed(1)
  );

  const [feedbackOption, setFeedbackOption] = useState<string>('Tam kararındaydı');
  const [taskRatings, setTaskRatings] = useState<Record<number, 'easy' | 'hard'>>({});
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [editingTaskNote, setEditingTaskNote] = useState('');
  const [challengeReasons, setChallengeReasons] = useState<string[]>([]);
  const [nextWeekGoal, setNextWeekGoal] = useState('');
  const [selectedAvoidTopics, setSelectedAvoidTopics] = useState<string[]>([]);
  const [customAvoidNote, setCustomAvoidNote] = useState('');
  const [useScreenGoal, setUseScreenGoal] = useState(true);
  const [screenGoalHours, setScreenGoalHours] = useState<number>(initialScreenGoal);
  const [digitalBalanceFocus, setDigitalBalanceFocus] = useState<string>(
    'Yatmadan önce ekransız mola'
  );
  const [preferredCategory, setPreferredCategory] = useState<string>('Dengeli Karışım');
  const [optionalNote, setOptionalNote] = useState('');
  const [loadingIdx, setLoadingIdx] = useState(0);

  useEffect(() => {
    clearAnalysisError();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [clearAnalysisError]);

  useEffect(() => {
    if (!isAnalyzing) return;
    const timer = setInterval(() => {
      setLoadingIdx((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1800);
    return () => clearInterval(timer);
  }, [isAnalyzing]);

  if (!activeWeeklyPlan) {
    return (
      <div className="max-w-xl mx-auto space-y-5">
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

        <div
          className="rounded-[24px] p-8 border text-center space-y-4"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'var(--sp-primary-container)' }}
          >
            <CalendarCheck2 className="w-6 h-6" style={{ color: 'var(--sp-primary)' }} />
          </div>
          <h1 className="text-xl font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
            Değerlendirilecek Aktif Plan Yok
          </h1>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Haftalık değerlendirme yapabilmek için önce bir ölçüm tamamlayıp 7 günlük planını
            başlatabilirsin.
          </p>
          <button
            type="button"
            onClick={onStartCheckIn}
            className="min-h-[46px] px-6 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--sp-primary)', color: 'var(--sp-on-primary)' }}
          >
            <Sparkles className="w-4 h-4" />
            <span>Ölçüme Başla</span>
          </button>
        </div>
      </div>
    );
  }

  const tasks = getWeeklyTasks(activeWeeklyPlan.id);
  const completedCount = tasks.filter((t) => t.isCompleted).length;
  const reflectionCount = tasks.filter((t) => t.userReflection.trim().length > 0).length;

  const easyTaskIds = Object.entries(taskRatings)
    .filter(([, v]) => v === 'easy')
    .map(([id]) => Number(id));
  const hardTaskIds = Object.entries(taskRatings)
    .filter(([, v]) => v === 'hard')
    .map(([id]) => Number(id));

  const handleMarkAllEasy = () => {
    const next: Record<number, 'easy' | 'hard'> = {};
    tasks.forEach((t) => {
      next[t.id] = 'easy';
    });
    setTaskRatings(next);
  };

  const handleToggleTaskRating = (taskId: number, value: 'easy' | 'hard') => {
    setTaskRatings((prev) => {
      const next = { ...prev };
      if (next[taskId] === value) {
        delete next[taskId];
      } else {
        next[taskId] = value;
      }
      return next;
    });
  };

  const handleToggleReason = (reason: string) => {
    setChallengeReasons((prev) =>
      prev.includes(reason) ? prev.filter((r) => r !== reason) : [...prev, reason]
    );
  };

  const handleToggleAvoidTopic = (topic: string) => {
    setSelectedAvoidTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  const handleOpenInlineNote = (taskId: number, existingNote: string) => {
    setEditingTaskId(taskId);
    setEditingTaskNote(existingNote);
  };

  const handleSaveInlineNote = (taskId: number) => {
    saveWeeklyTaskReflection(taskId, editingTaskNote.trim());
    setEditingTaskId(null);
    setEditingTaskNote('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAnalyzing) return;

    // Persist any open inline task reflection before sending to AI
    if (editingTaskId !== null) {
      saveWeeklyTaskReflection(editingTaskId, editingTaskNote.trim());
      setEditingTaskId(null);
    }

    const combinedAvoidTopics = [
      ...selectedAvoidTopics,
      ...(customAvoidNote.trim() ? [customAvoidNote.trim()] : []),
    ].join(', ');

    const created = await submitWeeklyTaskEvaluation({
      planId: activeWeeklyPlan.id,
      feedbackOption,
      optionalNote: optionalNote.trim() || null,
      preferredCategory,
      easyTaskIds,
      hardTaskIds,
      challengeReasons,
      nextWeekGoal: nextWeekGoal.trim() || null,
      avoidTopics: combinedAvoidTopics || null,
      screenTimeGoalHours: useScreenGoal ? screenGoalHours : null,
      digitalBalanceFocus: digitalBalanceFocus || null,
    });

    if (created) {
      onComplete();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-6 pb-24">
      {/* Header */}
      <header className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onBack}
            className="min-h-[44px] px-3.5 rounded-2xl border inline-flex items-center gap-2 text-xs font-semibold cursor-pointer hover:opacity-85 disabled:opacity-50"
            style={{
              backgroundColor: 'var(--sp-surface)',
              borderColor: 'var(--sp-outline)',
              color: 'var(--sp-on-surface)',
            }}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Geri</span>
          </button>

          <div
            className="text-xs font-medium tabular-nums text-right"
            style={{ color: 'var(--sp-on-surface-variant)' }}
          >
            <span>{formatPlanRange(activeWeeklyPlan.startDate)}</span>
            <span aria-hidden="true" className="mx-1.5">
              ·
            </span>
            <span>
              {completedCount}/{tasks.length} adım
            </span>
            {reflectionCount > 0 && (
              <>
                <span aria-hidden="true" className="mx-1.5">
                  ·
                </span>
                <span>{reflectionCount} not hazır</span>
              </>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <h1
            className="text-2xl sm:text-3xl font-bold font-display leading-tight text-balance"
            style={{ color: 'var(--sp-on-bg)' }}
          >
            Haftayı Tamamla ve Sonraki Haftayı Şekillendir
          </h1>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Buradaki her yanıtın ve hafta boyunca görevlere yazdığın notlar, yapay zekanın seni daha
            iyi tanımasına ve önümüzdeki 7 günü tam ritmine göre kurgulamasına yardımcı olur.
          </p>
        </div>
      </header>

      {/* Section 01: Overall Tempo */}
      <section
        className="rounded-[24px] p-5 sm:p-6 border space-y-4"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div className="space-y-1">
          <h2 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
            01. Bu haftaki adımların genel temposu nasıldı?
          </h2>
          <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Gelecek haftanın zorluk seviyesini ve adım süresini bu seçime göre ayarlayacağız.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {OVERALL_DIFFICULTIES.map((opt) => {
            const isSel = feedbackOption === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                disabled={isAnalyzing}
                onClick={() => setFeedbackOption(opt.value)}
                className="min-h-[60px] px-4 py-3 rounded-2xl border text-left transition-colors cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: isSel ? 'var(--sp-primary-container)' : 'transparent',
                  borderColor: isSel ? 'var(--sp-primary)' : 'var(--sp-outline)',
                  color: isSel ? 'var(--sp-on-primary-container)' : 'var(--sp-on-surface)',
                }}
              >
                <div className="text-sm font-bold">{opt.value}</div>
                <div
                  className="text-xs mt-0.5"
                  style={{
                    color: isSel ? 'var(--sp-on-primary-container)' : 'var(--sp-on-surface-variant)',
                    opacity: isSel ? 0.88 : 1,
                  }}
                >
                  {opt.hint}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 02: Task-by-Task Feedback & Reflections */}
      <section
        className="rounded-[24px] p-5 sm:p-6 border space-y-4"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h2 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
              02. Adım Adım Geri Bildirim ve Hafta İçi Notların
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Hangi adımlar rahattı, hangileri zorladı? Görevlere eklediğin notlar yapay zekaya
              doğrudan iletilir; dilersen buradan da hızlıca not ekleyebilirsin.
            </p>
          </div>
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={handleMarkAllEasy}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85 whitespace-nowrap shrink-0 self-start"
            style={{
              backgroundColor: 'var(--sp-bg)',
              borderColor: 'var(--sp-outline)',
              color: 'var(--sp-primary)',
            }}
          >
            Tümü Rahattı
          </button>
        </div>

        <div className="divide-y" style={{ borderColor: 'var(--sp-outline)' }}>
          {tasks.map((task) => {
            const rating = taskRatings[task.id];
            const isEditing = editingTaskId === task.id;
            const hasNote = task.userReflection.trim().length > 0;

            return (
              <div
                key={task.id}
                className="py-3.5 first:pt-1 last:pb-1 space-y-2.5"
                style={{ borderColor: 'var(--sp-outline)' }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div
                      className="flex items-center gap-1.5 text-xs tabular-nums"
                      style={{ color: 'var(--sp-on-surface-variant)' }}
                    >
                      <span className="font-bold" style={{ color: 'var(--sp-primary)' }}>
                        {task.dayNumber}. Gün
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{task.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{task.isCompleted ? 'Tamamlandı' : 'Tamamlanmadı'}</span>
                    </div>
                    <div className="text-sm font-semibold leading-snug" style={{ color: 'var(--sp-on-surface)' }}>
                      {task.title}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => handleToggleTaskRating(task.id, 'easy')}
                      aria-label={`${task.dayNumber}. gün görevi rahattı`}
                      aria-pressed={rating === 'easy'}
                      className="min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60"
                      style={{
                        backgroundColor:
                          rating === 'easy' ? 'var(--sp-primary)' : 'transparent',
                        borderColor:
                          rating === 'easy' ? 'var(--sp-primary)' : 'var(--sp-outline)',
                        color:
                          rating === 'easy' ? 'var(--sp-on-primary)' : 'var(--sp-on-surface)',
                      }}
                    >
                      Rahattı
                    </button>
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => handleToggleTaskRating(task.id, 'hard')}
                      aria-label={`${task.dayNumber}. gün görevi zorladı`}
                      aria-pressed={rating === 'hard'}
                      className="min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60"
                      style={{
                        backgroundColor:
                          rating === 'hard' ? 'var(--sp-error-container)' : 'transparent',
                        borderColor:
                          rating === 'hard' ? 'var(--sp-error)' : 'var(--sp-outline)',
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

                {/* Existing note or quick inline note trigger */}
                {!isEditing && (
                  <div className="flex items-center justify-between gap-3">
                    {hasNote ? (
                      <p
                        className="text-xs italic leading-relaxed"
                        style={{ color: 'var(--sp-on-surface-variant)' }}
                      >
                        Notun: “{task.userReflection}”
                      </p>
                    ) : (
                      <span className="text-[11px]" style={{ color: 'var(--sp-on-surface-variant)' }}>
                        Bu adım için henüz not eklenmedi
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => handleOpenInlineNote(task.id, task.userReflection)}
                      className="min-h-[32px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer hover:underline"
                      style={{ color: 'var(--sp-primary)' }}
                    >
                      <Edit3 className="w-3.5 h-3.5 shrink-0" />
                      <span>{hasNote ? 'Notu Düzenle' : 'Not Ekle'}</span>
                    </button>
                  </div>
                )}

                {isEditing && (
                  <div className="space-y-2 pt-1">
                    <textarea
                      rows={2}
                      value={editingTaskNote}
                      onChange={(e) => setEditingTaskNote(e.target.value)}
                      placeholder="Bu adım sana nasıl hissettirdi veya gelecek haftada neyi farklı yapalım?"
                      className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none resize-none"
                      style={{
                        backgroundColor: 'var(--sp-bg)',
                        borderColor: 'var(--sp-outline)',
                        color: 'var(--sp-on-surface)',
                      }}
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingTaskId(null)}
                        className="min-h-[36px] px-3 rounded-xl text-xs font-medium cursor-pointer"
                        style={{ color: 'var(--sp-on-surface-variant)' }}
                      >
                        Vazgeç
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveInlineNote(task.id)}
                        className="min-h-[36px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--sp-primary)',
                          color: 'var(--sp-on-primary)',
                        }}
                      >
                        Notu Kaydet
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 03: Barriers / Friction */}
      <section
        className="rounded-[24px] p-5 sm:p-6 border space-y-4"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div className="space-y-1">
          <h2 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
            03. Bu Hafta Seni Zorlayan Engeller (İsteğe Bağlı)
          </h2>
          <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Birden fazla seçebilirsin; yeni haftada bu engellere takılmayacak alternatifler
            üreteceğiz.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {CHALLENGE_REASONS.map((reason) => {
            const isSel = challengeReasons.includes(reason);
            return (
              <button
                key={reason}
                type="button"
                disabled={isAnalyzing}
                aria-pressed={isSel}
                onClick={() => handleToggleReason(reason)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60"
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
      </section>

      {/* Section 04: Next Week Goal & Topics to Avoid */}
      <section
        className="rounded-[24px] p-5 sm:p-6 border space-y-5"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <label
              htmlFor="next-week-goal"
              className="text-base font-bold font-display block"
              style={{ color: 'var(--sp-on-surface)' }}
            >
              04. Sonraki Hafta Hedefin ve Kaçınılacak Konular
            </label>
            <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Gelecek hafta özellikle denemek veya başarmak istediğin bir şey var mı?
            </p>
          </div>

          <textarea
            id="next-week-goal"
            rows={2}
            disabled={isAnalyzing}
            value={nextWeekGoal}
            onChange={(e) => setNextWeekGoal(e.target.value)}
            placeholder="Örn. Eski bir arkadaşımla kahve içmek, akşamları daha huzurlu geçirmek veya kısa bir yürüyüş alışkanlığı kurmak..."
            className="w-full px-3.5 py-3 rounded-2xl border text-xs sm:text-sm leading-relaxed outline-none resize-none"
            style={{
              backgroundColor: 'var(--sp-bg)',
              borderColor: 'var(--sp-outline)',
              color: 'var(--sp-on-surface)',
            }}
          />

          <div className="flex flex-wrap gap-2">
            {NEXT_WEEK_GOAL_PRESETS.map((preset) => {
              const isSel = nextWeekGoal.trim() === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => setNextWeekGoal(preset)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60"
                  style={{
                    backgroundColor: isSel ? 'var(--sp-primary-container)' : 'transparent',
                    borderColor: isSel ? 'var(--sp-primary)' : 'var(--sp-outline)',
                    color: isSel ? 'var(--sp-on-primary-container)' : 'var(--sp-on-surface-variant)',
                  }}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t pt-5 space-y-3" style={{ borderColor: 'var(--sp-outline)' }}>
          <div className="space-y-1">
            <label
              htmlFor="avoid-topics-input"
              className="text-sm font-bold block"
              style={{ color: 'var(--sp-on-surface)' }}
            >
              Gelecek hafta kaçınmak istediğin konular veya görev türleri
            </label>
            <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Burada seçtiğin ya da yazdığın durumları yeni haftanın görevlerine kesinlikle
              eklemeyeceğiz.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {AVOID_TOPIC_PRESETS.map((topic) => {
              const isSel = selectedAvoidTopics.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  disabled={isAnalyzing}
                  aria-pressed={isSel}
                  onClick={() => handleToggleAvoidTopic(topic)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60"
                  style={{
                    backgroundColor: isSel ? 'var(--sp-error-container)' : 'transparent',
                    borderColor: isSel ? 'var(--sp-error)' : 'var(--sp-outline)',
                    color: isSel ? 'var(--sp-on-error-container)' : 'var(--sp-on-surface)',
                  }}
                >
                  {topic}
                </button>
              );
            })}
          </div>

          <input
            id="avoid-topics-input"
            type="text"
            disabled={isAnalyzing}
            value={customAvoidNote}
            onChange={(e) => setCustomAvoidNote(e.target.value)}
            placeholder="Başka kaçınmak istediğin bir konu veya durum varsa yaz (isteğe bağlı)..."
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none"
            style={{
              backgroundColor: 'var(--sp-bg)',
              borderColor: 'var(--sp-outline)',
              color: 'var(--sp-on-surface)',
            }}
          />
        </div>
      </section>

      {/* Section 05: Screen Time Goal & Digital Balance */}
      <section
        className="rounded-[24px] p-5 sm:p-6 border space-y-5"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h2 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
              05. Haftalık Ekran Süresi Hedefi ve Dijital Denge
            </h2>
            <p className="text-xs leading-relaxed tabular-nums" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Mevcut günlük ortalaman {baselineScreenHours.toFixed(1)} saat · Sonraki hafta için
              ekran hedefini ve dijital denge isteğini belirleyebilirsin.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer select-none min-h-[36px] whitespace-nowrap shrink-0 self-start">
            <input
              type="checkbox"
              checked={useScreenGoal}
              disabled={isAnalyzing}
              onChange={(e) => setUseScreenGoal(e.target.checked)}
              className="w-4 h-4 accent-[var(--sp-primary)] cursor-pointer"
            />
            <span style={{ color: 'var(--sp-on-surface)' }}>Ekran hedefi ekle</span>
          </label>
        </div>

        {useScreenGoal && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div
                className="flex items-center gap-2 text-xs font-semibold"
                style={{ color: 'var(--sp-on-surface)' }}
              >
                <Smartphone className="w-4 h-4 shrink-0" style={{ color: SCREEN_TIME_COLOR }} />
                <span>Hedef Günlük Ekran Süresi</span>
              </div>
              <span
                className="text-base font-bold font-display tabular-nums"
                style={{ color: SCREEN_TIME_COLOR }}
              >
                {screenGoalHours.toFixed(1)} sa / gün
              </span>
            </div>
            <input
              type="range"
              aria-label="Hedef günlük ekran süresi"
              min={0.5}
              max={12}
              step={0.5}
              disabled={isAnalyzing}
              value={screenGoalHours}
              onChange={(e) => setScreenGoalHours(parseFloat(e.target.value))}
              className="w-full accent-[var(--sp-primary)] cursor-pointer"
            />
            <div
              className="flex justify-between text-[11px] tabular-nums"
              style={{ color: 'var(--sp-on-surface-variant)' }}
            >
              <span>0.5 sa</span>
              <span>4.0 sa</span>
              <span>8.0 sa</span>
              <span>12.0 sa</span>
            </div>
          </div>
        )}

        <div className="border-t pt-4 space-y-2.5" style={{ borderColor: 'var(--sp-outline)' }}>
          <div className="text-sm font-bold" style={{ color: 'var(--sp-on-surface)' }}>
            Dijital Denge Tercihin
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {DIGITAL_BALANCE_OPTIONS.map((opt) => {
              const isSel = digitalBalanceFocus === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={isAnalyzing}
                  aria-pressed={isSel}
                  onClick={() => setDigitalBalanceFocus(opt)}
                  className="min-h-[46px] px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60"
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
      </section>

      {/* Section 06: Category Balance & Extra AI Note */}
      <section
        className="rounded-[24px] p-5 sm:p-6 border space-y-5"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <h2 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
              06. Odak Dengesi ve Yapay Zekaya Özel Not
            </h2>
            <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Önümüzdeki hafta hangi tür adımlara biraz daha ağırlık verelim?
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {PREFERRED_CATEGORIES.map((cat) => {
              const isSel = preferredCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  disabled={isAnalyzing}
                  aria-pressed={isSel}
                  onClick={() => setPreferredCategory(cat)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60"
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

        <div className="border-t pt-4 space-y-2" style={{ borderColor: 'var(--sp-outline)' }}>
          <label
            htmlFor="plan-review-extra-note"
            className="text-sm font-bold block"
            style={{ color: 'var(--sp-on-surface)' }}
          >
            Yapay Zekaya Eklemek İstediğin Not (İsteğe Bağlı)
          </label>
          <textarea
            id="plan-review-extra-note"
            rows={3}
            disabled={isAnalyzing}
            value={optionalNote}
            onChange={(e) => setOptionalNote(e.target.value)}
            placeholder="Gelecek haftaki yoğunluğun, ruh halin veya özel bir isteğin varsa buraya yazabilirsin..."
            className="w-full px-3.5 py-3 rounded-2xl border text-xs sm:text-sm leading-relaxed outline-none resize-none"
            style={{
              backgroundColor: 'var(--sp-bg)',
              borderColor: 'var(--sp-outline)',
              color: 'var(--sp-on-surface)',
            }}
          />
        </div>
      </section>

      {analysisError && (
        <div
          role="alert"
          className="rounded-2xl p-4 border text-xs flex items-center gap-2.5"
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

      {/* Compact Sticky Bottom CTA Bar (under 15% mobile height cap) */}
      <div
        className="fixed bottom-0 left-0 right-0 z-30 border-t backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--sp-surface) 94%, transparent)',
          borderColor: 'var(--sp-outline)',
        }}
      >
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onBack}
            className="min-h-[46px] px-4 rounded-2xl border text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'transparent',
              borderColor: 'var(--sp-outline)',
              color: 'var(--sp-on-surface)',
            }}
          >
            Vazgeç
          </button>

          <button
            type="submit"
            disabled={isAnalyzing}
            className="flex-1 min-h-[46px] px-5 rounded-2xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer hover:opacity-90 disabled:opacity-75"
            style={{
              backgroundColor: 'var(--sp-primary)',
              color: 'var(--sp-on-primary)',
            }}
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span className="truncate">{LOADING_MESSAGES[loadingIdx]}</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4 shrink-0" />
                <span>Kaydet ve Yeni Haftayı Oluştur</span>
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
};
