const DAY_MS = 86_400_000;

export function startOfDayMillis(timeMillis: number = Date.now()): number {
  const d = new Date(timeMillis);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function computeRelativeDayNumber(
  planStartMillis: number,
  nowMillis: number = Date.now()
): number {
  const startDay = startOfDayMillis(planStartMillis);
  const today = startOfDayMillis(nowMillis);
  const diffDays = Math.floor((today - startDay) / DAY_MS);
  return Math.max(1, Math.min(7, diffDays + 1));
}

function capitalizeTr(s: string): string {
  if (!s) return s;
  return s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);
}

export function formatRollingDayLabel(planStartMillis: number, dayNumber: number): string {
  const offset = Math.max(0, Math.min(6, dayNumber - 1));
  const d = new Date(startOfDayMillis(planStartMillis));
  d.setDate(d.getDate() + offset);
  const weekday = capitalizeTr(
    new Intl.DateTimeFormat('tr-TR', { weekday: 'long' }).format(d)
  );
  const dateText = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' }).format(d);
  return `${offset + 1}. Gün · ${weekday} (${dateText})`;
}

export function formatShortWeekday(planStartMillis: number, dayNumber: number): string {
  const offset = Math.max(0, Math.min(6, dayNumber - 1));
  const d = new Date(startOfDayMillis(planStartMillis));
  d.setDate(d.getDate() + offset);
  const short = new Intl.DateTimeFormat('tr-TR', { weekday: 'short' })
    .format(d)
    .replace(/\.$/, '');
  return capitalizeTr(short).slice(0, 3);
}

export function formatPlanRangeLabel(planStartMillis: number): string {
  const start = new Date(startOfDayMillis(planStartMillis));
  const end = new Date(start.getTime());
  end.setDate(end.getDate() + 6);
  const fmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' });
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

export function getIsoWeekNumber(date: Date = new Date()): { year: number; week: number } {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7);
  return { year: d.getUTCFullYear(), week: weekNo };
}

export function getCurrentWeekString(offsetWeeks = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetWeeks * 7);
  const { year, week } = getIsoWeekNumber(d);
  return `${year}-W${week}`;
}

export function formatWeekLabel(weekString: string): string {
  const parts = weekString.split('-W');
  if (parts.length === 2) {
    return `${parts[1]}. Hafta`;
  }
  return weekString;
}

export function formatTodayHeader(): string {
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
  }).format(new Date());
}
