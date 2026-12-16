import React from 'react';
import { RajTutorial } from './components/RajTutorial';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.warn('App recovered from render error:', error.message);
    const msg = error?.message || '';
    if (
      msg.includes('Failed to fetch dynamically imported module') ||
      msg.includes('Importing a module script failed') ||
      msg.includes('error loading dynamically imported module')
    ) {
      const storageKey = 'eb_chunk_reload';
      const last = Number(sessionStorage.getItem(storageKey) || 0);
      if (Date.now() - last > 5000) {
        sessionStorage.setItem(storageKey, String(Date.now()));
        Promise.resolve()
          .then(async () => {
            if ('caches' in window) {
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            }
            if ('serviceWorker' in navigator) {
              const regs = await navigator.serviceWorker.getRegistrations();
              await Promise.all(regs.map((r) => r.unregister()));
            }
          })
          .finally(() => {
            window.location.reload();
          });
      }
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#12121c] text-white flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-[#18182b] border border-cyan-500/35 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
            <div className="text-3xl text-amber-400">
              <i className="fa-solid fa-triangle-exclamation"></i>
            </div>
            <h2 className="text-base font-bold text-white">সাময়িক ত্রুটি হয়েছে</h2>
            <p className="text-xs text-zinc-300 leading-relaxed">
              পেজটি লোড হতে সমস্যা হয়েছে। অনুগ্রহ করে নিচের বাটনে ক্লিক করে রিলোড করুন।
            </p>
            <button
              type="button"
              onClick={async () => {
                try {
                  if ('caches' in window) {
                    const keys = await caches.keys();
                    await Promise.all(keys.map((k) => caches.delete(k)));
                  }
                  if ('serviceWorker' in navigator) {
                    const regs = await navigator.serviceWorker.getRegistrations();
                    await Promise.all(regs.map((r) => r.unregister()));
                  }
                } catch {
                  // ignore
                }
                this.setState({ hasError: false });
                window.location.reload();
              }}
              className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#061524] font-bold text-xs cursor-pointer transition-colors"
            >
              আবার চেষ্টা করুন
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <RajTutorial />
    </AppErrorBoundary>
  );
}
