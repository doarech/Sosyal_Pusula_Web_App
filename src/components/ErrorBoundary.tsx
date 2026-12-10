import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Beklenmeyen bir uygulama hatası oluştu.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('App ErrorBoundary caught error:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="min-h-screen flex items-center justify-center p-4"
        style={{ backgroundColor: 'var(--sp-bg)', color: 'var(--sp-on-bg)' }}
      >
        <div
          className="max-w-md w-full rounded-[24px] p-6 border space-y-4 text-center"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'var(--sp-error-container)' }}
          >
            <AlertTriangle className="w-6 h-6" style={{ color: 'var(--sp-error)' }} />
          </div>
          <h1 className="text-lg font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
            Bir Şeyler Ters Gitti
          </h1>
          <p className="text-xs leading-relaxed break-words" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Veriler senkronize edilirken beklenmeyen bir sorun oluştu. Sayfayı yenileyerek devam
            edebilirsin.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--sp-primary)', color: 'var(--sp-on-primary)' }}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Uygulamayı Yenile</span>
          </button>
        </div>
      </div>
    );
  }
}
