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
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07090e] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#0e131f] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-red-400">
              Session Recovery Required
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              The game encountered a runtime interruption. Your saved progress remains intact.
            </p>
            <div className="text-xs font-mono-tabular text-slate-400 bg-black/40 p-3 rounded border border-slate-800 break-words">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 bg-red-600 hover:bg-red-500 text-white font-medium text-sm rounded-lg transition-colors"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
