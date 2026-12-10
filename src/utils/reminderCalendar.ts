import type { WeeklyPlanEntity, WeeklyTaskEntity } from '../types/models';

export interface ReminderSettings {
  weeklyReminderEnabled: boolean;
  dailyTaskReminderEnabled: boolean;
  weeklyDay: number; // 0 = Sunday .. 6 = Saturday
  reminderTime: string; // "HH:MM"
  lastWeeklyNotifiedKey: string | null;
  lastDailyNotifiedKey: string | null;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  weeklyReminderEnabled: false,
  dailyTaskReminderEnabled: false,
  weeklyDay: 0,
  reminderTime: '20:00',
  lastWeeklyNotifiedKey: null,
  lastDailyNotifiedKey: null,
};

export const WEEKDAY_LABELS_TR = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
] as const;

const WEEKDAY_TO_ICS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

export function parseTimeHHMM(timeStr: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec((timeStr || '').trim());
  if (!match) return { hour: 20, minute: 0 };
  const hour = Math.max(0, Math.min(23, Number(match[1])));
  const minute = Math.max(0, Math.min(59, Number(match[2])));
  return { hour, minute };
}

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function formatIcsLocalDateTime(date: Date): string {
  return (
    `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}` +
    `T${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`
  );
}

export function escapeIcsText(value: string): string {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function computeNextReminderDate(
  dayOfWeek: number,
  timeStr: string,
  now: Date = new Date()
): Date {
  const safeDay = ((Math.floor(dayOfWeek) % 7) + 7) % 7;
  const { hour, minute } = parseTimeHHMM(timeStr);
  const candidate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hour,
    minute,
    0,
    0
  );
  const currentDay = candidate.getDay();
  let diffDays = (safeDay - currentDay + 7) % 7;
  if (diffDays === 0 && candidate.getTime() <= now.getTime()) {
    diffDays = 7;
  }
  candidate.setDate(candidate.getDate() + diffDays);
  return candidate;
}

export function generateWeeklyCheckInIcs(params: {
  dayOfWeek: number;
  timeStr: string;
  now?: Date;
}): string {
  const safeDay = ((Math.floor(params.dayOfWeek) % 7) + 7) % 7;
  const start = computeNextReminderDate(safeDay, params.timeStr, params.now ?? new Date());
  const byDay = WEEKDAY_TO_ICS[safeDay];
  const dtStamp = formatIcsLocalDateTime(params.now ?? new Date());
  const dtStart = formatIcsLocalDateTime(start);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sosyal Pusula//Hatirlatici//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:sosyal-pusula-weekly-${safeDay}-${start.getTime()}@sosyalpusula.app`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    'DURATION:PT15M',
    `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`,
    `SUMMARY:${escapeIcsText('Sosyal Pusula · Haftalık Değerlendirme')}`,
    `DESCRIPTION:${escapeIcsText('Sosyal dengeni gözden geçirmek ve yeni 7 günlük adımlarını oluşturmak için sakin bir mola zamanı.')}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText('Sosyal Pusula haftalık değerlendirme zamanı yaklaşıyor.')}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}

export function generateWeeklyPlanIcs(params: {
  plan: WeeklyPlanEntity;
  tasks: WeeklyTaskEntity[];
  timeStr: string;
  now?: Date;
}): string {
  const { plan, tasks, timeStr, now = new Date() } = params;
  const { hour, minute } = parseTimeHHMM(timeStr);
  const dtStamp = formatIcsLocalDateTime(now);
  const sortedTasks = [...tasks].sort((a, b) => a.dayNumber - b.dayNumber);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sosyal Pusula//Haftalik Plan//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const task of sortedTasks) {
    const dayDate = new Date(plan.startDate);
    dayDate.setDate(dayDate.getDate() + Math.max(0, task.dayNumber - 1));
    dayDate.setHours(hour, minute, 0, 0);

    const dtStart = formatIcsLocalDateTime(dayDate);
    const summary = `Sosyal Pusula (${task.dayNumber}. Gün): ${task.title}`;
    const desc = `${task.category} · ${task.description}\n\nHaftalık Odak: ${plan.mainGoal}`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:sosyal-pusula-plan-${plan.id}-day-${task.dayNumber}@sosyalpusula.app`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${dtStart}`,
      'DURATION:PT20M',
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(desc)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT10M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(summary)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function shouldTriggerReminder(params: {
  settings: ReminderSettings;
  now: Date;
  currentWeekString: string;
  hasPendingTodayTask: boolean;
}): { triggerWeekly: boolean; triggerDaily: boolean; todayDateKey: string } {
  const { settings, now, currentWeekString, hasPendingTodayTask } = params;
  const { hour, minute } = parseTimeHHMM(settings.reminderTime);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = hour * 60 + minute;
  const todayDateKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

  const isAfterTargetTime = nowMinutes >= targetMinutes;

  const triggerWeekly =
    settings.weeklyReminderEnabled &&
    isAfterTargetTime &&
    now.getDay() === ((settings.weeklyDay % 7) + 7) % 7 &&
    settings.lastWeeklyNotifiedKey !== currentWeekString;

  const triggerDaily =
    settings.dailyTaskReminderEnabled &&
    hasPendingTodayTask &&
    isAfterTargetTime &&
    settings.lastDailyNotifiedKey !== todayDateKey;

  return { triggerWeekly, triggerDaily, todayDateKey };
}

export function downloadIcsFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
