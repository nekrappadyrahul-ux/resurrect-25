import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected interface error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#101112] text-[#F5F5F5] p-6">
          <div className="max-w-md w-full rounded-xl bg-[#181A1B] border border-white/10 p-6 space-y-4">
            <h2 className="text-lg font-semibold font-display">RKI Workspace Recovery</h2>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              Something interrupted the workspace view. Your saved documents and sessions remain safe.
            </p>
            <div className="text-xs font-mono text-[#71717A] bg-[#101112] border border-[#292C2E] rounded-lg p-3 break-words">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#F5F5F5] text-[#101112] text-sm font-medium hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
