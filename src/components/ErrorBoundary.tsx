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

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#0B1120] px-6 text-[#F8FAFC]">
          <div className="max-w-lg rounded-2xl border border-[#FF2A6D]/50 bg-[#151E31] p-8 shadow-2xl">
            <h1 className="font-display text-2xl font-bold text-[#FF2A6D]">
              Interface Recovery Required
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="cyber-btn-primary mt-6 px-5 py-2.5 text-sm font-bold"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
