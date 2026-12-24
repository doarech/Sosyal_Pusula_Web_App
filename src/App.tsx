import React, { useState } from 'react';
import { BarChart3, CalendarCheck2, Home, LogIn, UserCheck } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { CompassProvider, useCompass } from './data/compassStore';
import { CheckInScreen } from './screens/CheckInScreen';
import { DigitalBalanceScreen } from './screens/DigitalBalanceScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { PlanReviewScreen } from './screens/PlanReviewScreen';
import { ResultDetailScreen } from './screens/ResultDetailScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { StatsScreen } from './screens/StatsScreen';
import { WeeklyPlanScreen } from './screens/WeeklyPlanScreen';

type ScreenKey =
  | 'home'
  | 'weekly_plan'
  | 'stats'
  | 'checkin'
  | 'plan_review'
  | 'result'
  | 'settings'
  | 'history'
  | 'digital_balance';

type TopTabKey = 'home' | 'weekly_plan' | 'stats';

const TOP_TABS: { key: TopTabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'home', label: 'Ana Sayfa', icon: Home },
  { key: 'weekly_plan', label: 'Haftalık Plan', icon: CalendarCheck2 },
  { key: 'stats', label: 'İstatistikler', icon: BarChart3 },
];

const AppShell: React.FC = () => {
  const { brandTone, accountUser } = useCompass();
  const [currentScreen, setCurrentScreen] = useState<ScreenKey>('home');
  const [returnScreen, setReturnScreen] = useState<ScreenKey>('home');
  const [selectedCheckInId, setSelectedCheckInId] = useState<number | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  const openAuthModal = (mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const isTopTab =
    currentScreen === 'home' ||
    currentScreen === 'weekly_plan' ||
    currentScreen === 'stats';

  const openResult = (id: number, from: ScreenKey) => {
    setSelectedCheckInId(id);
    setReturnScreen(from);
    setCurrentScreen('result');
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--sp-bg)' }}>
      {/* Desktop Top Navigation */}
      {isTopTab && (
        <nav
          className="hidden md:block sticky top-0 z-30 border-b backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--sp-surface) 88%, transparent)',
            borderColor: 'var(--sp-outline)',
          }}
        >
          <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setCurrentScreen('home')}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <img
                src={`/logos/${brandTone}.png`}
                alt="Sosyal Pusula"
                className="w-8 h-8 rounded-lg object-cover border"
                style={{ borderColor: 'var(--sp-outline)' }}
              />
              <span className="font-display font-bold text-base" style={{ color: 'var(--sp-on-surface)' }}>
                Sosyal Pusula
              </span>
            </button>

            <div className="flex items-center gap-1.5">
              {TOP_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = currentScreen === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setCurrentScreen(tab.key)}
                    className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--sp-primary-container)' : 'transparent',
                      color: active ? 'var(--sp-on-primary-container)' : 'var(--sp-on-surface-variant)',
                    }}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}

              <PWAInstallButton variant="compact" />

              <div className="h-5 w-px mx-1" style={{ backgroundColor: 'var(--sp-outline)' }} />

              {accountUser ? (
                <button
                  type="button"
                  onClick={() => {
                    setReturnScreen(currentScreen);
                    setCurrentScreen('settings');
                  }}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--sp-surface)',
                    borderColor: 'var(--sp-outline)',
                    color: 'var(--sp-primary)',
                  }}
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="max-w-[120px] truncate">@{accountUser.username}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'transparent',
                    borderColor: 'var(--sp-outline)',
                    color: 'var(--sp-on-surface-variant)',
                  }}
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>Giriş Yap</span>
                </button>
              )}
            </div>
          </div>
        </nav>
      )}

      {/* Main Content */}
      <main
        className={`flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 ${
          isTopTab ? 'pb-24 md:pb-10' : 'pb-10'
        }`}
      >
        {currentScreen === 'home' && (
          <HomeScreen
            onStartCheckIn={() => setCurrentScreen('checkin')}
            onOpenResult={(id) => openResult(id, 'home')}
            onNavigateTab={(tab) => setCurrentScreen(tab)}
            onOpenPlanReview={() => {
              setReturnScreen('home');
              setCurrentScreen('plan_review');
            }}
            onOpenScreen={(scr) => {
              setReturnScreen('home');
              setCurrentScreen(scr);
            }}
          />
        )}

        {currentScreen === 'weekly_plan' && (
          <WeeklyPlanScreen
            onStartCheckIn={() => setCurrentScreen('checkin')}
            onOpenPlanReview={() => {
              setReturnScreen('weekly_plan');
              setCurrentScreen('plan_review');
            }}
          />
        )}

        {currentScreen === 'stats' && (
          <StatsScreen onStartCheckIn={() => setCurrentScreen('checkin')} />
        )}

        {currentScreen === 'checkin' && (
          <CheckInScreen
            onBack={() => setCurrentScreen('home')}
            onComplete={(id) => openResult(id, 'home')}
          />
        )}

        {currentScreen === 'plan_review' && (
          <PlanReviewScreen
            onBack={() => setCurrentScreen(returnScreen === 'plan_review' ? 'home' : returnScreen)}
            onComplete={() => setCurrentScreen('weekly_plan')}
            onStartCheckIn={() => setCurrentScreen('checkin')}
          />
        )}

        {currentScreen === 'result' && (
          <ResultDetailScreen
            checkInId={selectedCheckInId}
            onBack={() => setCurrentScreen(returnScreen === 'result' ? 'home' : returnScreen)}
            onGoToPlan={() => setCurrentScreen('weekly_plan')}
            onGoHome={() => setCurrentScreen('home')}
          />
        )}

        {currentScreen === 'settings' && (
          <SettingsScreen
            onBack={() => setCurrentScreen('home')}
            onOpenAuth={openAuthModal}
            onOpenHistory={() => {
              setReturnScreen('settings');
              setCurrentScreen('history');
            }}
            onOpenDigitalBalance={() => {
              setReturnScreen('settings');
              setCurrentScreen('digital_balance');
            }}
          />
        )}

        {currentScreen === 'history' && (
          <HistoryScreen
            onBack={() => setCurrentScreen(returnScreen === 'history' ? 'settings' : returnScreen)}
            onOpenResult={(id) => openResult(id, 'history')}
          />
        )}

        {currentScreen === 'digital_balance' && (
          <DigitalBalanceScreen
            onBack={() =>
              setCurrentScreen(returnScreen === 'digital_balance' ? 'home' : returnScreen)
            }
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      {isTopTab && (
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--sp-surface) 94%, transparent)',
            borderColor: 'var(--sp-outline)',
          }}
        >
          <div className="grid grid-cols-3 h-16 px-2">
            {TOP_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = currentScreen === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCurrentScreen(tab.key)}
                  className="flex flex-col items-center justify-center gap-1 cursor-pointer"
                  style={{
                    color: active ? 'var(--sp-primary)' : 'var(--sp-on-surface-variant)',
                  }}
                >
                  <div
                    className="px-4 py-1 rounded-full transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--sp-primary-container)' : 'transparent',
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-bold whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
      <OfflineBanner />
      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <CompassProvider>
        <AppShell />
      </CompassProvider>
    </ErrorBoundary>
  );
}

export default App;
