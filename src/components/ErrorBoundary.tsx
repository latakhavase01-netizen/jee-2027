import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || 'Unexpected application error' };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('JEE STUDY 2027 ErrorBoundary:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-bold">Workspace Recovery Needed</h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
              A runtime issue interrupted this view. Your saved study records remain safe in local storage and cloud sync.
            </p>
            <div className="rounded-lg bg-slate-100 dark:bg-slate-800 p-3 text-xs font-mono text-slate-700 dark:text-slate-300 break-all mb-4 max-h-36 overflow-auto">
              {this.state.errorMessage}
            </div>
            <button
              onClick={() => window.location.reload()}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#2b50ec] hover:bg-blue-700 text-white font-semibold py-2.5 px-4 text-sm transition"
            >
              <RefreshCw className="w-4 h-4" />
              Reload JEE STUDY 2027
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
