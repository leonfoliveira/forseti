import React from "react";

import { Composition } from "@/config/composition";

type Props = {
  children: React.ReactNode;
};

type State = {
  error: Error | null;
};

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    Composition.logger.error(
      `[React render crash]${info.componentStack ?? ""}`,
      error,
    );
  }

  render() {
    if (this.state.error) {
      return (
        <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-3 p-6">
          <h1 className="text-xl font-semibold">Page failed to render</h1>
          <pre className="bg-muted text-muted-foreground overflow-x-auto rounded-md border p-3 font-mono text-sm">
            {this.state.error.message}
          </pre>
        </main>
      );
    }

    return this.props.children;
  }
}
