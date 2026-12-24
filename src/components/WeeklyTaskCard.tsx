import React, { useState } from 'react';
import { CheckCircle2, Circle, Edit3, FileText } from 'lucide-react';
import type { WeeklyTaskEntity } from '../types/models';

interface WeeklyTaskCardProps {
  task: WeeklyTaskEntity;
  onToggle: (isCompleted: boolean) => void;
  onSaveReflection?: (reflection: string) => void;
  isToday?: boolean;
  showDayBadge?: boolean;
}

export const WeeklyTaskCard: React.FC<WeeklyTaskCardProps> = ({
  task,
  onToggle,
  onSaveReflection,
  isToday = false,
  showDayBadge = true,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [reflectionInput, setReflectionInput] = useState(task.userReflection);

  const openEditor = () => {
    setReflectionInput(task.userReflection);
    setIsExpanded(true);
  };

  const toggleEditor = () => {
    if (isExpanded) {
      setIsExpanded(false);
    } else {
      openEditor();
    }
  };

  const hasNote = task.userReflection.trim().length > 0;
  const strikeThrough = task.isCompleted && !hasNote;

  return (
    <div
      className="rounded-[18px] px-4 py-3.5 border transition-colors"
      style={{
        backgroundColor: task.isCompleted
          ? 'color-mix(in srgb, var(--sp-surface-variant) 55%, var(--sp-surface))'
          : 'var(--sp-surface)',
        borderColor: isToday && !task.isCompleted ? 'var(--sp-primary)' : 'var(--sp-outline)',
        borderWidth: isToday && !task.isCompleted ? '1.5px' : '1px',
      }}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onToggle(!task.isCompleted)}
          className="min-w-[44px] min-h-[44px] -ml-2 -mt-2 flex items-center justify-center rounded-full cursor-pointer shrink-0 transition-transform active:scale-95"
          aria-label={task.isCompleted ? 'Tamamlandı' : 'Tamamlanmadı'}
        >
          {task.isCompleted ? (
            <CheckCircle2 className="w-6 h-6" style={{ color: 'var(--sp-primary)' }} />
          ) : (
            <Circle className="w-6 h-6" style={{ color: 'var(--sp-outline)' }} />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="flex items-center gap-2 text-xs min-w-0"
              style={{ color: 'var(--sp-on-surface-variant)' }}
            >
              {showDayBadge && (
                <span className="font-bold truncate" style={{ color: 'var(--sp-primary)' }}>
                  {task.dayLabel}
                </span>
              )}
              {isToday && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold" style={{ color: 'var(--sp-primary)' }}>
                    Bugün
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-medium whitespace-nowrap">{task.category}</span>
            </div>

            {onSaveReflection && (
              <button
                type="button"
                onClick={toggleEditor}
                className="min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor:
                    isExpanded || hasNote ? 'var(--sp-primary-container)' : 'var(--sp-surface-variant)',
                  borderColor:
                    isExpanded || hasNote ? 'var(--sp-primary)' : 'var(--sp-outline)',
                  color:
                    isExpanded || hasNote
                      ? 'var(--sp-primary)'
                      : 'var(--sp-on-surface-variant)',
                }}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>{isExpanded ? 'Gizle' : 'Not'}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onToggle(!task.isCompleted)}
            className="text-left w-full mt-1.5 cursor-pointer"
          >
            <p
              className={`text-sm font-semibold leading-snug ${strikeThrough ? 'line-through opacity-70' : ''}`}
              style={{ color: 'var(--sp-on-surface)' }}
            >
              {task.title}
            </p>
            {task.description && (
              <p
                className="text-xs leading-relaxed mt-1"
                style={{ color: 'var(--sp-on-surface-variant)' }}
              >
                {task.description}
              </p>
            )}
          </button>

          {hasNote && !isExpanded && (
            <button
              type="button"
              onClick={openEditor}
              className="mt-2.5 w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left cursor-pointer"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--sp-primary-container) 50%, transparent)',
                borderColor: 'var(--sp-outline)',
              }}
            >
              <span
                className="text-xs italic truncate"
                style={{ color: 'var(--sp-on-surface)' }}
              >
                “{task.userReflection}”
              </span>
              <Edit3 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sp-primary)' }} />
            </button>
          )}

          {isExpanded && onSaveReflection && (
            <div
              className="mt-2.5 p-3 rounded-xl border space-y-2"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 45%, var(--sp-surface))',
                borderColor: 'var(--sp-outline)',
              }}
            >
              <p className="text-[11px] leading-snug" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Buraya yazdıkların yapay zekanın seni tanımasına ve sonraki haftaların görevlerini
                sana göre uyarlamasına doğrudan etki eder.
              </p>
              <textarea
                rows={3}
                value={reflectionInput}
                onChange={(e) => setReflectionInput(e.target.value)}
                placeholder="Bu adım nasıl hissettirdi, ne iyi geldi ya da seni ne zorladı? Yazdıkların gelecek haftanın planına yön verir..."
                className="w-full px-3 py-2 rounded-lg border text-xs leading-relaxed outline-none resize-none"
                style={{
                  backgroundColor: 'var(--sp-surface)',
                  borderColor: 'var(--sp-outline)',
                  color: 'var(--sp-on-surface)',
                }}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium cursor-pointer"
                  style={{ color: 'var(--sp-on-surface-variant)' }}
                >
                  Kapat
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSaveReflection(reflectionInput.trim());
                    setIsExpanded(false);
                  }}
                  className="min-h-[36px] px-3.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--sp-primary)',
                    color: 'var(--sp-on-primary)',
                  }}
                >
                  Kaydet
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
