import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
  };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FDF9F5] text-[#2A1E24] flex items-center justify-center px-6">
          <div className="max-w-md w-full border border-[#C89B3C]/60 bg-[#FFFFFF] p-8 text-center">
            <h1 className="font-editorial text-3xl font-semibold text-[#5B2358]">
              Something went wrong
            </h1>
            <p className="mt-3 text-sm text-[#6E5B65] leading-relaxed">
              We encountered an unexpected interruption while loading this page. Please refresh to
              continue.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-6 px-6 py-2.5 text-sm font-medium bg-[#5B2358] text-[#FDF9F5] hover:bg-[#471A45] transition-colors cursor-pointer"
            >
              Refresh Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
