import { useEffect } from 'react';
import { useStore } from '../store/useStore';

/** One message at a time, above the tab bar. Errors stay longer and use role="alert". */
export function Toast() {
  const notice = useStore((s) => s.notice);
  const dismiss = useStore((s) => s.dismissNotice);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(dismiss, notice.kind === 'error' ? 9000 : 4000);
    return () => clearTimeout(t);
  }, [notice, dismiss]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-[60] flex justify-center px-3">
      {notice && (
        <div
          key={notice.id}
          role={notice.kind === 'error' ? 'alert' : 'status'}
          className={`sheet pointer-events-auto flex max-w-md items-start gap-3 rounded-xl px-4 py-3 text-[13.5px] shadow-lg ${
            notice.kind === 'error' ? 'bg-accent text-paper' : 'bg-ink text-paper'
          }`}
        >
          <span className="flex-1">{notice.text}</span>
          <button type="button" onClick={dismiss} className="-mr-1 opacity-80 hover:opacity-100" aria-label="Dismiss">✕</button>
        </div>
      )}
    </div>
  );
}
