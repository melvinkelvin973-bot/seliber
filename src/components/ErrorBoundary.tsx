import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = 'Something went wrong while loading this screen. Please try again.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) message = parsed.error;
    } catch {
      if (error.message) message = error.message;
    }
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
          <h1 className="text-xl font-bold text-[#0B2F29]">We hit a small snag</h1>
          <p className="mt-2 text-sm text-[#4C6B64]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 min-h-[44px] rounded-[12px] bg-[#0A7C66] px-5 text-sm font-semibold text-white hover:bg-[#0E9F83]"
          >
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
