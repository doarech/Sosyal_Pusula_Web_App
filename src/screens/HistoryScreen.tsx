import React, { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, ExternalLink, History, Trash2 } from 'lucide-react';
import { useCompass } from '../data/compassStore';
import { getCategoryTagColors, getScoreColor, SCREEN_TIME_COLOR } from '../theme/brandTones';
import { formatFullDate } from '../utils/statsAnalytics';

interface HistoryScreenProps {
  onBack: () => void;
  onOpenResult: (checkInId: number) => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({ onBack, onOpenResult }) => {
  const { allCheckIns, allDailyTasks, deleteCheckIn, formatWeekLabel } = useCompass();
  const [expandedId, setExpandedId] = useState<number | null>(allCheckIns[0]?.id ?? null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const avgScore =
    allCheckIns.length > 0
      ? Math.round(allCheckIns.reduce((acc, c) => acc + c.score, 0) / allCheckIns.length)
      : null;
  const bestScore =
    allCheckIns.length > 0 ? Math.min(...allCheckIns.map((c) => c.score)) : null;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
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
        <h1 className="text-2xl font-bold font-display" style={{ color: 'var(--sp-on-bg)' }}>
          Ölçüm Geçmişi
        </h1>
      </div>

      {/* Summary KPI cards */}
      <div className="grid grid-cols-3 gap-3 tabular-nums">
        <div
          className="rounded-[20px] p-4 border"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Ortalama Skor
          </div>
          <div className="text-xl sm:text-2xl font-bold font-display mt-1" style={{ color: 'var(--sp-on-surface)' }}>
            {avgScore ?? '—'}
          </div>
        </div>
        <div
          className="rounded-[20px] p-4 border"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
            En İyi Skor
          </div>
          <div className="text-xl sm:text-2xl font-bold font-display mt-1" style={{ color: 'var(--sp-primary)' }}>
            {bestScore ?? '—'}
          </div>
        </div>
        <div
          className="rounded-[20px] p-4 border"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Toplam Ölçüm
          </div>
          <div className="text-xl sm:text-2xl font-bold font-display mt-1" style={{ color: 'var(--sp-on-surface)' }}>
            {allCheckIns.length}
          </div>
        </div>
      </div>

      {allCheckIns.length === 0 ? (
        <div
          className="rounded-[24px] p-8 border text-center space-y-2"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <History className="w-8 h-8 mx-auto" style={{ color: 'var(--sp-on-surface-variant)' }} />
          <p className="text-sm font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
            Henüz kaydedilmiş ölçüm bulunmuyor
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {allCheckIns.map((item) => {
            const isExpanded = expandedId === item.id;
            const scoreColor = getScoreColor(item.score);
            const tasks = allDailyTasks.filter((t) => t.checkInId === item.id);
            return (
              <div
                key={item.id}
                className="rounded-[22px] border overflow-hidden"
                style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                  className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center font-display font-bold text-lg tabular-nums shrink-0"
                      style={{
                        backgroundColor: `${scoreColor}18`,
                        color: scoreColor,
                      }}
                    >
                      {item.score}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate" style={{ color: 'var(--sp-on-surface)' }}>
                        {item.levelLabel}
                      </div>
                      <div className="text-xs tabular-nums truncate" style={{ color: 'var(--sp-on-surface-variant)' }}>
                        {formatFullDate(item.timestamp)} · {formatWeekLabel(item.weekString)} ·{' '}
                        <span style={{ color: SCREEN_TIME_COLOR }}>{item.screenHours.toFixed(1)} sa ekran</span>
                      </div>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="w-5 h-5 shrink-0" style={{ color: 'var(--sp-on-surface-variant)' }} />
                  ) : (
                    <ChevronDown className="w-5 h-5 shrink-0" style={{ color: 'var(--sp-on-surface-variant)' }} />
                  )}
                </button>

                {isExpanded && (
                  <div
                    className="px-5 pb-5 pt-2 border-t space-y-3"
                    style={{ borderColor: 'var(--sp-outline)' }}
                  >
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
                      {item.aiSummary}
                    </p>
                    <p className="text-xs italic" style={{ color: 'var(--sp-on-surface)' }}>
                      “{item.motivationQuote}” — {item.motivationAuthor}
                    </p>

                    {tasks.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                          Önerilen Adımlar
                        </div>
                        {tasks.map((dt) => {
                          const colors = getCategoryTagColors(dt.category);
                          return (
                            <div
                              key={dt.id}
                              className="px-3 py-2 rounded-xl border flex items-center justify-between gap-2"
                              style={{ borderColor: 'var(--sp-outline)' }}
                            >
                              <span className="text-xs" style={{ color: 'var(--sp-on-surface)' }}>
                                {dt.title}
                              </span>
                              <span
                                className="px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap"
                                style={{ backgroundColor: colors.bg, color: colors.text }}
                              >
                                {dt.category}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        style={{ borderColor: 'var(--sp-error)', color: 'var(--sp-error)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Kaydı Sil</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenResult(item.id)}
                        className="min-h-[38px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--sp-primary-container)',
                          color: 'var(--sp-on-primary-container)',
                        }}
                      >
                        <span>Detayları Gör</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {confirmDeleteId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          onClick={() => setConfirmDeleteId(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl p-6 border shadow-2xl space-y-4"
            style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold" style={{ color: 'var(--sp-on-surface)' }}>
              Bu ölçüm kaydı silinsin mi?
            </h3>
            <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Bu değerlendirme ve bağlı günlük adımlar geçmişten kaldırılacak.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="flex-1 min-h-[42px] px-4 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{ borderColor: 'var(--sp-outline)', color: 'var(--sp-on-surface)' }}
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCheckIn(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="flex-1 min-h-[42px] px-4 rounded-xl text-xs font-bold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--sp-error)' }}
              >
                Sil
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
