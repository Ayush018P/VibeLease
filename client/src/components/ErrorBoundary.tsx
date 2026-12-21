import React from 'react';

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
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('VibeLease ErrorBoundary caught:', error, info);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center px-4">
          <div className="max-w-md w-full bg-surface border border-border rounded-2xl p-6 sm:p-8 space-y-4 text-center">
            <p className="text-xs uppercase tracking-widest text-terracotta-dark font-semibold">
              Unexpected Error
            </p>
            <h1 className="font-serif text-2xl text-charcoal">Unable to render this view</h1>
            <p className="text-xs text-muted leading-relaxed">{this.state.message}</p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-4 py-2 rounded-xl border border-border text-xs font-medium text-charcoal hover:bg-sand/50"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={() => window.location.assign('/')}
                className="px-4 py-2 rounded-xl bg-forest text-white text-xs font-medium hover:bg-forest-dark"
              >
                Return home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

