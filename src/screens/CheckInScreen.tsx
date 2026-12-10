import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Edit3,
  ListChecks,
  Loader2,
  RefreshCw,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useCompass } from '../data/compassStore';
import type { QuestionResponse } from '../types/models';
import { SCREEN_TIME_COLOR } from '../theme/brandTones';

interface CheckInScreenProps {
  onBack: () => void;
  onComplete: (checkInId: number) => void;
}

const TASK_FEEDBACK_OPTIONS = [
  'Kolaydı, rahatlıkla tamamladım.',
  'Biraz zorlandım ama faydalıydı.',
  'Zorlandım, görevler benim için fazla güçtü.',
  'Görevleri tamamlayamadım.',
];

const ANALYZING_MESSAGES = [
  'Yanıtların inceleniyor...',
  'Sosyal denge skorun hesaplanıyor...',
  'Sana özel 7 günlük mikro-adımlar hazırlanıyor...',
];

export const CheckInScreen: React.FC<CheckInScreenProps> = ({ onBack, onComplete }) => {
  const {
    dynamicQuestions,
    isQuestionsLoading,
    questionsError,
    isAnalyzing,
    analysisError,
    loadDynamicQuestions,
    submitCheckInWithResponses,
    activeWeeklyPlan,
    trackedScreenHours,
    hasScreenTrackingEnabled,
    setTrackedScreenHours,
  } = useCompass();

  const [step, setStep] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<number, number | null>>({});
  const [customAnswers, setCustomAnswers] = useState<Record<number, string>>({});
  const [freeTextMode, setFreeTextMode] = useState<Record<number, boolean>>({});

  const [screenHoursInput, setScreenHoursInput] = useState<number>(trackedScreenHours ?? 4.0);
  const [userNotes, setUserNotes] = useState('');
  const [taskFeedbackOption, setTaskFeedbackOption] = useState<string | null>(null);
  const [taskFeedbackNote, setTaskFeedbackNote] = useState('');
  const [analyzingIdx, setAnalyzingIdx] = useState(0);
  const hasAutoLoadedRef = useRef(false);

  useEffect(() => {
    if (hasAutoLoadedRef.current) return;
    hasAutoLoadedRef.current = true;
    loadDynamicQuestions(false);
  }, [loadDynamicQuestions]);

  useEffect(() => {
    if (!isAnalyzing) return;
    const timer = setInterval(() => {
      setAnalyzingIdx((i) => (i + 1) % ANALYZING_MESSAGES.length);
    }, 1800);
    return () => clearInterval(timer);
  }, [isAnalyzing]);

  const totalQuestions = dynamicQuestions.length;
  const totalSteps = totalQuestions + 1;
  const isFinalStep = totalQuestions > 0 && step >= totalQuestions;
  const currentQuestion = !isFinalStep ? dynamicQuestions[step] : null;

  const canContinueCurrentQuestion = () => {
    if (!currentQuestion) return true;
    const qId = currentQuestion.id;
    if (freeTextMode[qId]) {
      return (customAnswers[qId] ?? '').trim().length > 0;
    }
    return selectedOptions[qId] !== undefined && selectedOptions[qId] !== null;
  };

  const handleComplete = async () => {
    const responses: QuestionResponse[] = dynamicQuestions.map((q) => {
      const isFree = Boolean(freeTextMode[q.id]);
      const optIdx = isFree ? null : selectedOptions[q.id] ?? null;
      const custom = (customAnswers[q.id] ?? '').trim();
      const answerText = isFree
        ? custom
        : optIdx !== null && q.options[optIdx]
        ? q.options[optIdx]
        : '';
      return {
        question: q,
        selectedOptionIndex: optIdx,
        answerText,
        customNote: isFree ? custom : '',
      };
    });

    if (hasScreenTrackingEnabled) {
      setTrackedScreenHours(screenHoursInput, true);
    }

    const result = await submitCheckInWithResponses({
      responses,
      userNotes,
      screenHoursOverride: screenHoursInput,
      taskFeedbackOption: activeWeeklyPlan ? taskFeedbackOption : null,
      taskFeedbackNote: activeWeeklyPlan ? taskFeedbackNote : null,
    });

    if (result) {
      onComplete(result.id);
    }
  };

  if (isAnalyzing) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center space-y-6">
        <div
          className="rounded-[28px] p-8 border space-y-5"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <div
            className="w-16 h-16 rounded-full mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'var(--sp-primary-container)' }}
          >
            <Loader2 className="w-8 h-8 animate-spin" style={{ color: 'var(--sp-primary)' }} />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
              Değerlendirmen Hazırlanıyor...
            </h2>
            <p className="text-sm" style={{ color: 'var(--sp-on-surface-variant)' }}>
              {ANALYZING_MESSAGES[analyzingIdx]}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={step > 0 && !questionsError && !isQuestionsLoading ? () => setStep((s) => s - 1) : onBack}
          className="min-h-[44px] px-3.5 rounded-2xl border inline-flex items-center gap-2 text-xs font-semibold cursor-pointer hover:opacity-85"
          style={{
            backgroundColor: 'var(--sp-surface)',
            borderColor: 'var(--sp-outline)',
            color: 'var(--sp-on-surface)',
          }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{step > 0 && !questionsError && !isQuestionsLoading ? 'Önceki' : 'Geri'}</span>
        </button>

        {totalQuestions > 0 && !questionsError && (
          <div className="text-xs font-bold tabular-nums" style={{ color: 'var(--sp-on-surface-variant)' }}>
            {isFinalStep ? 'Son Adım' : `Soru ${step + 1} / ${totalQuestions}`}
          </div>
        )}
      </div>

      {/* Progress bar */}
      {totalQuestions > 0 && !questionsError && (
        <div
          className="w-full h-2 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--sp-surface-variant)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${((step + 1) / totalSteps) * 100}%`,
              backgroundColor: 'var(--sp-primary)',
            }}
          />
        </div>
      )}

      {isQuestionsLoading && (
        <div
          className="rounded-[24px] p-10 border text-center space-y-4"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <Loader2 className="w-8 h-8 animate-spin mx-auto" style={{ color: 'var(--sp-primary)' }} />
          <div className="space-y-1">
            <h2 className="text-base font-bold" style={{ color: 'var(--sp-on-surface)' }}>
              Senin için özgün sorular hazırlanıyor...
            </h2>
            <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Her değerlendirmede farklı açılardan kısa sorular oluşturulur.
            </p>
          </div>
        </div>
      )}

      {!isQuestionsLoading && questionsError && (
        <div
          className="rounded-[24px] p-6 border space-y-4"
          style={{
            backgroundColor: 'var(--sp-surface)',
            borderColor: 'var(--sp-error)',
          }}
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--sp-error)' }} />
            <div className="space-y-1">
              <h3 className="text-base font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                Sorular Yüklenemedi
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
                {questionsError}
              </p>
            </div>
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="flex-1 min-h-[44px] px-4 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--sp-outline)', color: 'var(--sp-on-surface)' }}
            >
              Geri Dön
            </button>
            <button
              type="button"
              onClick={() => {
                setStep(0);
                loadDynamicQuestions(true);
              }}
              className="flex-1 min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              style={{ backgroundColor: 'var(--sp-primary)', color: 'var(--sp-on-primary)' }}
            >
              <RefreshCw className="w-4 h-4" />
              <span>Tekrar Dene</span>
            </button>
          </div>
        </div>
      )}

      {!isQuestionsLoading && !questionsError && currentQuestion && (
        <div
          className="rounded-[24px] p-5 sm:p-7 border space-y-5"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold" style={{ color: 'var(--sp-primary)' }}>
              {currentQuestion.theme}
            </span>

            <button
              type="button"
              onClick={() =>
                setFreeTextMode((prev) => ({
                  ...prev,
                  [currentQuestion.id]: !prev[currentQuestion.id],
                }))
              }
              className="min-h-[34px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: freeTextMode[currentQuestion.id]
                  ? 'var(--sp-primary-container)'
                  : 'var(--sp-surface-variant)',
                borderColor: freeTextMode[currentQuestion.id]
                  ? 'var(--sp-primary)'
                  : 'var(--sp-outline)',
                color: freeTextMode[currentQuestion.id]
                  ? 'var(--sp-primary)'
                  : 'var(--sp-on-surface-variant)',
              }}
            >
              {freeTextMode[currentQuestion.id] ? (
                <>
                  <ListChecks className="w-3.5 h-3.5" />
                  <span>Şıklardan Seç</span>
                </>
              ) : (
                <>
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Yazarak Cevapla</span>
                </>
              )}
            </button>
          </div>

          <h2 className="text-lg sm:text-xl font-semibold font-display leading-snug" style={{ color: 'var(--sp-on-surface)' }}>
            {currentQuestion.text}
          </h2>

          {freeTextMode[currentQuestion.id] ? (
            <textarea
              rows={4}
              value={customAnswers[currentQuestion.id] ?? ''}
              onChange={(e) =>
                setCustomAnswers((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))
              }
              placeholder="Kendi cümlelerinle nasıl hissettiğini paylaş..."
              className="w-full p-3.5 rounded-2xl border text-sm outline-none resize-none"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 40%, var(--sp-surface))',
                borderColor: 'var(--sp-outline)',
                color: 'var(--sp-on-surface)',
              }}
            />
          ) : (
            <div className="space-y-2.5">
              {currentQuestion.options.map((opt, idx) => {
                const isSelected = selectedOptions[currentQuestion.id] === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setSelectedOptions((prev) => ({ ...prev, [currentQuestion.id]: idx }))
                    }
                    className="w-full min-h-[48px] px-4 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isSelected ? 'var(--sp-primary-container)' : 'transparent',
                      borderColor: isSelected ? 'var(--sp-primary)' : 'var(--sp-outline)',
                      color: isSelected ? 'var(--sp-on-primary-container)' : 'var(--sp-on-surface)',
                    }}
                  >
                    <span className="text-sm font-medium leading-snug">{opt}</span>
                    <div
                      className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0"
                      style={{
                        borderColor: isSelected ? 'var(--sp-primary)' : 'var(--sp-outline)',
                        backgroundColor: isSelected ? 'var(--sp-primary)' : 'transparent',
                      }}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" style={{ color: 'var(--sp-on-primary)' }} />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              disabled={!canContinueCurrentQuestion()}
              onClick={() => setStep((s) => s + 1)}
              className="min-h-[46px] px-6 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--sp-primary)',
                color: 'var(--sp-on-primary)',
              }}
            >
              <span>Devam Et</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {!isQuestionsLoading && !questionsError && isFinalStep && (
        <div className="space-y-4">
          {/* Screen hours input */}
          <section
            className="rounded-[22px] p-5 border space-y-3.5"
            style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-5 h-5" style={{ color: SCREEN_TIME_COLOR }} />
                <div>
                  <h3 className="text-sm font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                    Günlük Ortalama Ekran Süresi
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                    Dijital denge grafiğinde yalnızlık skorunla karşılaştırılır
                  </p>
                </div>
              </div>
              <span className="text-lg font-bold font-display tabular-nums" style={{ color: SCREEN_TIME_COLOR }}>
                {screenHoursInput.toFixed(1)} sa
              </span>
            </div>

            <input
              type="range"
              min={0.5}
              max={16}
              step={0.5}
              value={screenHoursInput}
              onChange={(e) => setScreenHoursInput(parseFloat(e.target.value))}
              className="w-full accent-[var(--sp-primary)] cursor-pointer"
            />
            <div className="flex justify-between text-[11px] tabular-nums" style={{ color: 'var(--sp-on-surface-variant)' }}>
              <span>0.5 sa</span>
              <span>8.0 sa</span>
              <span>16.0 sa</span>
            </div>
          </section>

          {/* Previous weekly plan feedback if active plan exists */}
          {activeWeeklyPlan && (
            <section
              className="rounded-[22px] p-5 border space-y-3"
              style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
            >
              <div>
                <h3 className="text-sm font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                  Haftalık adımlar nasıldı? (İsteğe bağlı)
                </h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--sp-on-surface-variant)' }}>
                  Gelecek haftanın zorluk düzeyini buna göre uyarlarız.
                </p>
              </div>
              <div className="space-y-2">
                {TASK_FEEDBACK_OPTIONS.map((opt) => {
                  const isSel = taskFeedbackOption === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setTaskFeedbackOption(isSel ? null : opt)}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border text-left text-xs font-medium cursor-pointer transition-colors"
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
              {taskFeedbackOption && (
                <input
                  type="text"
                  value={taskFeedbackNote}
                  onChange={(e) => setTaskFeedbackNote(e.target.value)}
                  placeholder="Adımlarla ilgili eklemek istediğin kısa bir not..."
                  className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--sp-surface)',
                    borderColor: 'var(--sp-outline)',
                    color: 'var(--sp-on-surface)',
                  }}
                />
              )}
            </section>
          )}

          {/* User notes */}
          <section
            className="rounded-[22px] p-5 border space-y-2.5"
            style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
          >
            <h3 className="text-sm font-bold" style={{ color: 'var(--sp-on-surface)' }}>
              Kısa Duygu Notu (İsteğe bağlı)
            </h3>
            <textarea
              rows={3}
              value={userNotes}
              onChange={(e) => setUserNotes(e.target.value)}
              placeholder="Bu hafta ruh halini etkileyen özel bir durum oldu mu?"
              className="w-full p-3 rounded-xl border text-xs outline-none resize-none"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 35%, var(--sp-surface))',
                borderColor: 'var(--sp-outline)',
                color: 'var(--sp-on-surface)',
              }}
            />
          </section>

          {analysisError && (
            <div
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

          <button
            type="button"
            onClick={handleComplete}
            className="w-full min-h-[50px] px-6 py-3 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer hover:opacity-90"
            style={{
              backgroundColor: 'var(--sp-primary)',
              color: 'var(--sp-on-primary)',
            }}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Analizi Tamamla</span>
          </button>
        </div>
      )}
    </div>
  );
};
