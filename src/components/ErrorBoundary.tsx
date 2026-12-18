import { Component, type ReactNode } from 'react';
import { downloadBackup } from '../lib/backupActions';

/** Last-resort fallback. User data lives in storage, not React state, so a reload is safe. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error(error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="grid h-dvh place-items-center bg-paper p-6 text-center text-ink">
        <div className="max-w-sm">
          <p className="font-display text-2xl font-semibold">The map got a little crumpled.</p>
          <p className="mt-2 text-sm text-ink/75">Something went wrong. Your visits and photos are stored safely on this device.</p>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" className="btn btn-primary" onClick={() => location.reload()}>Reload</button>
            <button type="button" className="btn btn-ghost" onClick={() => void downloadBackup()}>Download backup</button>
          </div>
        </div>
      </div>
    );
  }
}
