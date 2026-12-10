import React, { useState } from 'react';
import { AlertCircle, Cloud, Eye, EyeOff, Loader2, LogIn, UserPlus, X } from 'lucide-react';
import { useCompass } from '../data/compassStore';
import { firebaseProjectId } from '../firebase';
import {
  validatePassword,
  validatePasswordConfirm,
  validateUsername,
} from '../utils/accountValidation';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  onClose,
}) => {
  const {
    loginWithUsername,
    registerWithUsername,
    loginWithGoogle,
    authError,
    isProviderDisabledError,
    clearAuthError,
  } = useCompass();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setLocalError(null);
    clearAuthError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setLocalError(null);
    clearAuthError();

    const usernameErr = validateUsername(username);
    if (usernameErr) {
      setLocalError(usernameErr);
      return;
    }

    const passwordErr = validatePassword(password);
    if (passwordErr) {
      setLocalError(passwordErr);
      return;
    }

    if (mode === 'register') {
      const confirmErr = validatePasswordConfirm(password, confirmPassword);
      if (confirmErr) {
        setLocalError(confirmErr);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const ok =
        mode === 'login'
          ? await loginWithUsername(username, password)
          : await registerWithUsername(username, password);
      if (ok) {
        setPassword('');
        setConfirmPassword('');
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (isSubmitting) return;
    setLocalError(null);
    clearAuthError();
    setIsSubmitting(true);
    try {
      const ok = await loginWithGoogle();
      if (ok) {
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayedError = localError || authError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[28px] p-6 border shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--sp-primary-container)' }}
            >
              <Cloud className="w-5 h-5" style={{ color: 'var(--sp-primary)' }} />
            </div>
            <div>
              <h2
                id="auth-modal-title"
                className="text-lg font-bold font-display"
                style={{ color: 'var(--sp-on-surface)' }}
              >
                {mode === 'login' ? 'Hesabına Giriş Yap' : 'Yeni Hesap Oluştur'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                İsteğe bağlıdır — hesap açmadan da uygulamayı kullanabilirsin
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer hover:opacity-80 shrink-0"
            style={{ borderColor: 'var(--sp-outline)', color: 'var(--sp-on-surface-variant)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div
          className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl"
          style={{ backgroundColor: 'var(--sp-surface-variant)' }}
        >
          <button
            type="button"
            onClick={() => switchMode('login')}
            className="min-h-[40px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: mode === 'login' ? 'var(--sp-surface)' : 'transparent',
              color: mode === 'login' ? 'var(--sp-on-surface)' : 'var(--sp-on-surface-variant)',
            }}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Giriş Yap</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className="min-h-[40px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: mode === 'register' ? 'var(--sp-surface)' : 'transparent',
              color: mode === 'register' ? 'var(--sp-on-surface)' : 'var(--sp-on-surface-variant)',
            }}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Hesap Oluştur</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label
              htmlFor="auth-username"
              className="block text-xs font-semibold"
              style={{ color: 'var(--sp-on-surface)' }}
            >
              Kullanıcı Adı
            </label>
            <input
              id="auth-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="ör. ahmet_yilmaz"
              disabled={isSubmitting}
              className="w-full min-h-[44px] px-3.5 rounded-xl border text-sm outline-none"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 35%, var(--sp-surface))',
                borderColor: 'var(--sp-outline)',
                color: 'var(--sp-on-surface)',
              }}
            />
            <p className="text-[11px]" style={{ color: 'var(--sp-on-surface-variant)' }}>
              3–24 karakter · harf, rakam, nokta (.), alt çizgi (_) veya tire (-)
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="auth-password"
              className="block text-xs font-semibold"
              style={{ color: 'var(--sp-on-surface)' }}
            >
              Şifre
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="En az 6 karakter"
                disabled={isSubmitting}
                className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl border text-sm outline-none"
                style={{
                  backgroundColor:
                    'color-mix(in srgb, var(--sp-surface-variant) 35%, var(--sp-surface))',
                  borderColor: 'var(--sp-outline)',
                  color: 'var(--sp-on-surface)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer hover:opacity-80"
                style={{ color: 'var(--sp-on-surface-variant)' }}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div className="space-y-1.5">
              <label
                htmlFor="auth-password-confirm"
                className="block text-xs font-semibold"
                style={{ color: 'var(--sp-on-surface)' }}
              >
                Şifre Tekrar
              </label>
              <input
                id="auth-password-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Şifreni tekrar yaz"
                disabled={isSubmitting}
                className="w-full min-h-[44px] px-3.5 rounded-xl border text-sm outline-none"
                style={{
                  backgroundColor:
                    'color-mix(in srgb, var(--sp-surface-variant) 35%, var(--sp-surface))',
                  borderColor: 'var(--sp-outline)',
                  color: 'var(--sp-on-surface)',
                }}
              />
            </div>
          )}

          {displayedError && (
            <div
              className="rounded-2xl p-3.5 border text-xs space-y-2"
              style={{
                backgroundColor: 'var(--sp-error-container)',
                borderColor: 'var(--sp-error)',
                color: 'var(--sp-on-error-container)',
              }}
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{displayedError}</span>
              </div>
              {isProviderDisabledError && (
                <div className="pl-6 space-y-1 text-[11px] opacity-95">
                  <p>
                    Firebase Console → Authentication → Sign-in method bölümünden{' '}
                    <strong>Email/Password</strong> sağlayıcısını etkinleştirip kaydedebilirsin:
                  </p>
                  <a
                    href={`https://console.firebase.google.com/project/${firebaseProjectId}/authentication/providers`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-semibold inline-block"
                  >
                    Firebase Authentication Ayarlarını Aç
                  </a>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[46px] px-5 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-55"
            style={{ backgroundColor: 'var(--sp-primary)', color: 'var(--sp-on-primary)' }}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>İşlem Yapılıyor...</span>
              </>
            ) : mode === 'login' ? (
              <>
                <LogIn className="w-4 h-4" />
                <span>Giriş Yap</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                <span>Hesabı Oluştur</span>
              </>
            )}
          </button>
        </form>

        <div className="relative flex items-center py-0.5">
          <div className="flex-grow border-t" style={{ borderColor: 'var(--sp-outline)' }} />
          <span
            className="px-3 text-[11px] font-medium"
            style={{ color: 'var(--sp-on-surface-variant)' }}
          >
            veya
          </span>
          <div className="flex-grow border-t" style={{ borderColor: 'var(--sp-outline)' }} />
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isSubmitting}
          className="w-full min-h-[44px] px-4 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer hover:opacity-85 disabled:opacity-55"
          style={{
            backgroundColor: 'transparent',
            borderColor: 'var(--sp-outline)',
            color: 'var(--sp-on-surface)',
          }}
        >
          <span>Google Hesabıyla Devam Et</span>
        </button>
      </div>
    </div>
  );
};
