import { useCallback, useEffect, useState } from 'react';
import { getCurrentWeekString } from '../utils/rollingPlanSchedule';
import {
  DEFAULT_REMINDER_SETTINGS,
  type ReminderSettings,
  shouldTriggerReminder,
} from '../utils/reminderCalendar';

const STORAGE_REMINDERS_KEY = 'sosyal_pusula_reminders_v1';

function loadReminderSettings(): ReminderSettings {
  try {
    const raw = localStorage.getItem(STORAGE_REMINDERS_KEY);
    if (!raw) return DEFAULT_REMINDER_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      weeklyReminderEnabled: Boolean(parsed?.weeklyReminderEnabled),
      dailyTaskReminderEnabled: Boolean(parsed?.dailyTaskReminderEnabled),
      weeklyDay:
        typeof parsed?.weeklyDay === 'number' && parsed.weeklyDay >= 0 && parsed.weeklyDay <= 6
          ? Math.floor(parsed.weeklyDay)
          : 0,
      reminderTime:
        typeof parsed?.reminderTime === 'string' && /^\d{2}:\d{2}$/.test(parsed.reminderTime)
          ? parsed.reminderTime
          : '20:00',
      lastWeeklyNotifiedKey:
        typeof parsed?.lastWeeklyNotifiedKey === 'string' ? parsed.lastWeeklyNotifiedKey : null,
      lastDailyNotifiedKey:
        typeof parsed?.lastDailyNotifiedKey === 'string' ? parsed.lastDailyNotifiedKey : null,
    };
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

function saveReminderSettings(settings: ReminderSettings): void {
  try {
    localStorage.setItem(STORAGE_REMINDERS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export type NotificationPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

function readPermissionState(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

async function showAppNotification(title: string, body: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: 'sosyal-pusula-reminder',
        });
        return true;
      }
    }
    new Notification(title, { body, icon: '/pwa-192x192.png' });
    return true;
  } catch {
    return false;
  }
}

export function useReminders(hasPendingTodayTask: boolean) {
  const [settings, setSettings] = useState<ReminderSettings>(() => loadReminderSettings());
  const [permission, setPermission] = useState<NotificationPermissionState>(() =>
    readPermissionState()
  );

  const updateSettings = useCallback((patch: Partial<ReminderSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveReminderSettings(next);
      return next;
    });
  }, []);

  const requestPermission = useCallback(async (): Promise<NotificationPermissionState> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported';
    }
    try {
      const res = await Notification.requestPermission();
      setPermission(res);
      return res;
    } catch {
      const current = readPermissionState();
      setPermission(current);
      return current;
    }
  }, []);

  const sendTestNotification = useCallback(async (): Promise<boolean> => {
    const perm = permission === 'granted' ? 'granted' : await requestPermission();
    if (perm !== 'granted') return false;
    return showAppNotification(
      'Sosyal Pusula',
      'Hatırlatıcıların aktif! Haftalık değerlendirme ve günlük mikro-adımların için nazik bildirimler alacaksın.'
    );
  }, [permission, requestPermission]);

  useEffect(() => {
    if (!settings.weeklyReminderEnabled && !settings.dailyTaskReminderEnabled) return;
    if (permission !== 'granted') return;

    const evaluate = async () => {
      const now = new Date();
      const currentWeek = getCurrentWeekString();
      const { triggerWeekly, triggerDaily, todayDateKey } = shouldTriggerReminder({
        settings,
        now,
        currentWeekString: currentWeek,
        hasPendingTodayTask,
      });

      if (triggerWeekly) {
        const sent = await showAppNotification(
          'Sosyal Pusula · Haftalık Değerlendirme',
          'Bu haftaki sosyal dengeni gözden geçirmek ve yeni mikro-adımlarını almak için 3 dakikan var mı?'
        );
        if (sent) {
          updateSettings({ lastWeeklyNotifiedKey: currentWeek });
        }
      }

      if (triggerDaily) {
        const sent = await showAppNotification(
          'Sosyal Pusula · Günün Mikro-Adımı',
          'Bugünkü küçük sosyal adımın haftalık planında seni bekliyor.'
        );
        if (sent) {
          updateSettings({ lastDailyNotifiedKey: todayDateKey });
        }
      }
    };

    void evaluate();
    const timer = setInterval(() => {
      void evaluate();
    }, 60_000);

    return () => clearInterval(timer);
  }, [hasPendingTodayTask, permission, settings, updateSettings]);

  return {
    settings,
    permission,
    updateSettings,
    requestPermission,
    sendTestNotification,
  };
}
