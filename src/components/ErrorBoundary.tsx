import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught app error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let friendly = 'Something interrupted your match session. Your local save is protected.';
      if (this.state.message.includes('Quota exceeded')) {
        friendly = 'Cloud save daily quota reached. Your club stays saved locally until tomorrow.';
      }
      return (
        <div className="min-h-dvh w-full bg-[#07090E] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#0F1623] border border-white/15 p-6 shadow-2xl text-center">
            <h1 className="font-display text-2xl font-black uppercase tracking-wide text-[#1DF59C]">
              Recovery Mode
            </h1>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 px-5 py-2.5 rounded-lg bg-[#1DF59C] hover:bg-[#34FFAB] text-[#03140D] font-display text-sm font-black uppercase tracking-wider cursor-pointer"
            >
              Reload SL 27
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
