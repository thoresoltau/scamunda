import { Component, type ErrorInfo, type ReactNode } from 'react';
import { STORAGE_KEY } from '../lib/storage';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error captured in state for local recovery UI
  }

  private handleResetLocalData = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-dvh bg-[#1E3133] text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-rose-500/40 bg-[#253B3E] p-6 space-y-4">
          <h1 className="text-base font-mono font-bold text-rose-300">
            ZEEBE.DRILL // Runtime Recovery
          </h1>
          <p className="text-sm text-zinc-300 leading-relaxed">
            The UI hit an unexpected error (often caused by corrupted localStorage data):
          </p>
          <pre className="m-0 rounded-lg border border-[#7BC0C9]/20 bg-[#162628] p-3 font-mono text-xs text-rose-200 overflow-x-auto">
            {this.state.errorMessage}
          </pre>
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-3.5 py-2 rounded-lg border border-[#7BC0C9]/30 bg-white/5 hover:bg-white/10 text-xs font-mono text-zinc-200 cursor-pointer"
            >
              Reload
            </button>
            <button
              type="button"
              onClick={this.handleResetLocalData}
              className="px-3.5 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white cursor-pointer"
            >
              Reset Corrupted Local Data
            </button>
          </div>
        </div>
      </div>
    );
  }
}
