const USERNAME_PATTERN = /^[\p{L}\p{N}._-]{3,24}$/u;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLocaleLowerCase('tr-TR');
}

export function validateUsername(raw: string): string | null {
  const normalized = normalizeUsername(raw);
  if (!normalized) {
    return 'Lütfen bir kullanıcı adı gir.';
  }
  if (normalized.length < 3 || normalized.length > 24) {
    return 'Kullanıcı adı 3 ile 24 karakter arasında olmalıdır.';
  }
  if (!USERNAME_PATTERN.test(normalized)) {
    return 'Kullanıcı adı yalnızca harf, rakam, nokta (.), alt çizgi (_) veya tire (-) içerebilir.';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) {
    return 'Lütfen şifreni gir.';
  }
  if (password.length < 6) {
    return 'Şifre en az 6 karakter olmalıdır.';
  }
  if (password.length > 128) {
    return 'Şifre en fazla 128 karakter olabilir.';
  }
  return null;
}

export function validatePasswordConfirm(password: string, confirm: string): string | null {
  if (password !== confirm) {
    return 'Girdiğin şifreler eşleşmiyor.';
  }
  return null;
}

export function usernameToAuthEmail(rawUsername: string): string {
  const normalized = normalizeUsername(rawUsername);
  const bytes = new TextEncoder().encode(normalized);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `u_${hex}@users.sosyalpusula.app`;
}

export interface MappedAuthError {
  message: string;
  isProviderDisabled: boolean;
}

export function mapFirebaseAuthError(err: unknown): MappedAuthError {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const lower = `${code} ${rawMessage}`.toLocaleLowerCase('en-US');

  if (lower.includes('auth/operation-not-allowed')) {
    return {
      isProviderDisabled: true,
      message:
        'Kullanıcı adı/şifre girişi henüz Firebase Console üzerinden etkinleştirilmemiş.',
    };
  }
  if (lower.includes('auth/email-already-in-use')) {
    return {
      isProviderDisabled: false,
      message: 'Bu kullanıcı adı zaten kayıtlı. Giriş yapmayı deneyebilirsin.',
    };
  }
  if (
    lower.includes('auth/invalid-credential') ||
    lower.includes('auth/wrong-password') ||
    lower.includes('auth/user-not-found')
  ) {
    return {
      isProviderDisabled: false,
      message: 'Kullanıcı adı veya şifre hatalı.',
    };
  }
  if (lower.includes('auth/weak-password')) {
    return {
      isProviderDisabled: false,
      message: 'Şifre en az 6 karakter olmalıdır.',
    };
  }
  if (lower.includes('auth/too-many-requests')) {
    return {
      isProviderDisabled: false,
      message: 'Çok fazla başarısız deneme yapıldı. Lütfen biraz bekleyip tekrar dene.',
    };
  }
  if (lower.includes('auth/popup-closed-by-user')) {
    return {
      isProviderDisabled: false,
      message: 'Google giriş penceresi tamamlanmadan kapatıldı.',
    };
  }
  if (lower.includes('auth/network-request-failed')) {
    return {
      isProviderDisabled: false,
      message: 'İnternet bağlantısı sağlanamadı. Lütfen bağlantını kontrol edip tekrar dene.',
    };
  }

  return {
    isProviderDisabled: false,
    message: rawMessage || 'Hesap işlemi sırasında beklenmeyen bir hata oluştu.',
  };
}
