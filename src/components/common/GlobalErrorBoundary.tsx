import React from 'react';

interface Props {
  children: React.ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

const ERROR_REDIRECT_GUARD_KEY = 'th_error_boundary_redirect_ts';

/**
 * Resilient Global Error Boundary.
 * Shows only the glowing Trade Heaven logo while automatically redirecting
 * back to the homepage without any error or maintenance card.
 */
export class GlobalErrorBoundary extends React.Component<Props, State> {
  private redirectTimer: number | null = null;

  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.warn('[GlobalErrorBoundary] Intercepted runtime exception:', {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo?.componentStack
    });

    if (typeof window !== 'undefined') {
      try {
        window.history.replaceState({}, '', '/');
      } catch {}

      if (this.redirectTimer !== null) {
        window.clearTimeout(this.redirectTimer);
      }

      this.redirectTimer = window.setTimeout(() => {
        this.redirectTimer = null;
        this.handleRecovery();
      }, 250);
    }
  }

  componentWillUnmount() {
    if (typeof window !== 'undefined' && this.redirectTimer !== null) {
      window.clearTimeout(this.redirectTimer);
      this.redirectTimer = null;
    }
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && prevProps.fallbackTitle !== this.props.fallbackTitle) {
      this.setState({ hasError: false, error: null });
    }
  }

  handleRecovery = () => {
    if (typeof window !== 'undefined') {
      const now = Date.now();
      let recentRedirect = false;
      try {
        const last = Number(window.sessionStorage.getItem(ERROR_REDIRECT_GUARD_KEY) || 0);
        recentRedirect = now - last < 4000;
        window.sessionStorage.setItem(ERROR_REDIRECT_GUARD_KEY, String(now));
      } catch {}

      if (window.location.pathname !== '/' || window.location.search) {
        try {
          window.history.replaceState({}, '', '/');
        } catch {}
      }

      if (!recentRedirect && !this.props.onReset) {
        window.location.replace('/');
        return;
      }
    }

    if (this.props.onReset) {
      this.props.onReset();
    }
    this.setState({
      hasError: false,
      error: null
    });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="fixed inset-0 z-[9999] bg-slate-50 flex items-center justify-center p-6 select-none"
          role="status"
          aria-label="Redirecting to Trade Heaven home"
        >
          <div className="relative flex items-center justify-center">
            <div className="absolute -inset-4 rounded-3xl bg-blue-500/25 blur-xl th-glow-halo pointer-events-none" />
            <div className="absolute -inset-2 rounded-2xl bg-sky-400/20 blur-md th-glow-halo pointer-events-none" />
            <div className="relative w-20 h-20 bg-white border-2 border-slate-900 rounded-2xl overflow-hidden flex items-center justify-center p-2 th-glow-logo-box shrink-0">
              <svg
                viewBox="0 0 512 512"
                width={64}
                height={64}
                className="block w-full h-full shrink-0"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <rect width="512" height="512" fill="#FFFFFF" />
                <g fill="#000000">
                  <path d="M 66 136 H 246 V 186 H 181 V 376 H 131 V 186 H 66 Z" />
                  <path d="M 266 136 H 316 V 231 H 396 V 136 H 446 V 376 H 396 V 281 H 316 V 376 H 266 Z" />
                </g>
              </svg>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
