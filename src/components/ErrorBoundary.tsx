import React, { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Top-level runtime error boundary preventing blank white-screen crashes.
 * Preserves saved user progress by default, with an optional safe reset button
 * in case corrupted localStorage data caused the crash.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected simulator error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    // Structured console log for diagnostics without leaking secrets
    console.error('[FWVL ErrorBoundary]', {
      name: error?.name,
      message: error?.message,
      componentStack: info?.componentStack?.slice(0, 600),
    });
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleResetAndReload = (): void => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('fwvl_')) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage access errors in restricted/private contexts
    }
    window.location.reload();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="fixed inset-0 flex items-center justify-center p-6 bg-[#12100e] text-amber-50"
      >
        <div className="max-w-md w-full rounded-lg border border-amber-700/60 bg-[#1a1612] p-6 shadow-2xl space-y-4">
          <div className="text-[11px] font-mono uppercase tracking-widest text-[#e5a918]">
            Simulator Recovery
          </div>
          <h1 className="text-xl font-bold text-white">Something went wrong</h1>
          <p className="text-xs text-stone-300 leading-relaxed">
            The workshop simulator encountered an unexpected error. Your saved progress is kept
            safe unless you choose to reset it below.
          </p>
          <div className="px-3 py-2 rounded border border-red-900/60 bg-red-950/30 font-mono text-[11px] text-red-200 break-words">
            {this.state.errorMessage}
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 px-4 py-2 rounded bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 font-mono font-bold text-xs uppercase cursor-pointer"
            >
              Reload Simulator
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="px-4 py-2 rounded border border-red-600/70 bg-red-950/60 hover:bg-red-900/70 text-red-100 font-mono font-semibold text-xs uppercase cursor-pointer"
            >
              Reset Saved Data
            </button>
          </div>
        </div>
      </div>
    );
  }
}
