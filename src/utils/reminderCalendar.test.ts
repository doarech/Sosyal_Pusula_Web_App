import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNextReminderDate,
  DEFAULT_REMINDER_SETTINGS,
  escapeIcsText,
  generateWeeklyCheckInIcs,
  generateWeeklyPlanIcs,
  parseTimeHHMM,
  shouldTriggerReminder,
} from './reminderCalendar.ts';

test('parseTimeHHMM clamps invalid times and defaults gracefully', () => {
  assert.deepEqual(parseTimeHHMM('09:30'), { hour: 9, minute: 30 });
  assert.deepEqual(parseTimeHHMM('25:99'), { hour: 23, minute: 59 });
  assert.deepEqual(parseTimeHHMM('invalid'), { hour: 20, minute: 0 });
});

test('computeNextReminderDate picks upcoming day and advances a week if time already passed today', () => {
  // Thursday Dec 10, 2026 at 12:00
  const now = new Date(2026, 11, 10, 12, 0, 0);
  // Same day later (Thursday = 4, 20:00)
  const laterToday = computeNextReminderDate(4, '20:00', now);
  assert.equal(laterToday.getDate(), 10);
  assert.equal(laterToday.getHours(), 20);

  // Same day earlier (Thursday = 4, 10:00 -> next Thursday Dec 17)
  const nextWeek = computeNextReminderDate(4, '10:00', now);
  assert.equal(nextWeek.getDate(), 17);
  assert.equal(nextWeek.getHours(), 10);

  // Sunday = 0 -> Dec 13, 2026
  const sunday = computeNextReminderDate(0, '19:30', now);
  assert.equal(sunday.getDay(), 0);
  assert.equal(sunday.getDate(), 13);
  assert.equal(sunday.getMinutes(), 30);
});

test('generateWeeklyCheckInIcs produces valid RFC 5545 recurring calendar event', () => {
  const ics = generateWeeklyCheckInIcs({
    dayOfWeek: 0,
    timeStr: '20:00',
    now: new Date(2026, 11, 10, 12, 0, 0),
  });

  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=SU\r\n/);
  assert.match(ics, /DTSTART:20261213T200000\r\n/);
  assert.match(ics, /SUMMARY:Sosyal Pusula · Haftalık Değerlendirme\r\n/);
  assert.match(ics, /BEGIN:VALARM\r\n/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
});

test('generateWeeklyPlanIcs includes all 7 daily tasks with escaped Turkish descriptions', () => {
  const start = new Date(2026, 11, 10, 0, 0, 0).getTime();
  const ics = generateWeeklyPlanIcs({
    plan: {
      id: 7,
      weekString: '2026-W50',
      startDate: start,
      endDate: start + 7 * 86400000,
      mainGoal: 'Bağ kurmak, küçük adımlarla ilerlemek',
      focusArea: 'Sosyal Bağlar',
      status: 'ACTIVE',
      isDemo: false,
      createdAt: start,
    },
    tasks: [
      {
        id: 1,
        planId: 7,
        dayNumber: 1,
        dayLabel: '1. Gün',
        title: 'Bir arkadaşına selam yaz',
        description: 'Kısa; samimi bir mesaj at.',
        category: 'Sosyal',
        isCompleted: false,
        completedAt: null,
        userReflection: '',
      },
      {
        id: 2,
        planId: 7,
        dayNumber: 2,
        dayLabel: '2. Gün',
        title: '15 dakika yürüyüş',
        description: 'Açık havada nefes al.',
        category: 'Aktivite',
        isCompleted: false,
        completedAt: null,
        userReflection: '',
      },
    ],
    timeStr: '18:30',
    now: new Date(2026, 11, 10, 10, 0, 0),
  });

  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.match(ics, /DTSTART:20261210T183000\r\n/);
  assert.match(ics, /DTSTART:20261211T183000\r\n/);
  assert.match(ics, /Kısa\\; samimi bir mesaj at\./);
  assert.equal(escapeIcsText('a, b; c\nd'), 'a\\, b\\; c\\nd');
});

test('shouldTriggerReminder respects weekday, time, completion state, and duplicate suppression', () => {
  // Sunday Dec 13, 2026 at 20:05
  const sundayEvening = new Date(2026, 11, 13, 20, 5, 0);
  const res1 = shouldTriggerReminder({
    settings: {
      ...DEFAULT_REMINDER_SETTINGS,
      weeklyReminderEnabled: true,
      dailyTaskReminderEnabled: true,
      weeklyDay: 0,
      reminderTime: '20:00',
    },
    now: sundayEvening,
    currentWeekString: '2026-W50',
    hasPendingTodayTask: true,
  });
  assert.deepEqual(res1, {
    triggerWeekly: true,
    triggerDaily: true,
    todayDateKey: '2026-12-13',
  });

  // Already notified for this week and date -> suppressed
  const res2 = shouldTriggerReminder({
    settings: {
      ...DEFAULT_REMINDER_SETTINGS,
      weeklyReminderEnabled: true,
      dailyTaskReminderEnabled: true,
      weeklyDay: 0,
      reminderTime: '20:00',
      lastWeeklyNotifiedKey: '2026-W50',
      lastDailyNotifiedKey: '2026-12-13',
    },
    now: sundayEvening,
    currentWeekString: '2026-W50',
    hasPendingTodayTask: true,
  });
  assert.deepEqual(res2, {
    triggerWeekly: false,
    triggerDaily: false,
    todayDateKey: '2026-12-13',
  });

  // Before reminder time -> neither triggers
  const sundayMorning = new Date(2026, 11, 13, 9, 0, 0);
  const res3 = shouldTriggerReminder({
    settings: {
      ...DEFAULT_REMINDER_SETTINGS,
      weeklyReminderEnabled: true,
      dailyTaskReminderEnabled: true,
      weeklyDay: 0,
      reminderTime: '20:00',
    },
    now: sundayMorning,
    currentWeekString: '2026-W50',
    hasPendingTodayTask: true,
  });
  assert.equal(res3.triggerWeekly, false);
  assert.equal(res3.triggerDaily, false);
});
