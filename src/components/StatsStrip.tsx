import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { categoryOfSub } from '../data/taxonomy';
import { filterStats, pct, tally } from '../lib/stats';
import type { Category, Filter, Place, Visit } from '../types';
import { MAX_SEGMENTS, ProgressBar } from './ProgressBar';

type Props = {
  places: Place[];
  visits: Record<string, Visit>;
  filter: Filter;
  onFilter: (f: Filter) => void;
};

/** Live headline for the active filter, expandable into per-list progress bars. */
export function StatsStrip({ places, visits, filter, onFilter }: Props) {
  const s = useMemo(() => filterStats(places, visits, filter), [places, visits, filter]);
  const segmented = s.breakdown.every((r) => r.tally.total <= MAX_SEGMENTS);
  const listSize = useMemo(() => tally(places, {}).total, [places]);
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);

  // close on Escape or a tap outside
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onDown = (e: PointerEvent) => !wrapRef.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  const pick = (id: string) => {
    if (filter.kind === 'all') onFilter({ kind: 'category', category: id as Category });
    else onFilter({ kind: 'sub', category: categoryOfSub(id), sub: id });
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="theme-turmeric teeth-bottom relative z-30 border-y-2 border-[#1a0b2e]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-4 py-2 text-left"
      >
        <span className="min-w-0 flex-1" aria-live="polite">
          <span className="block font-display text-[16px] leading-snug text-ink">{s.headline}</span>
          <span className="block text-[12.5px] font-medium text-ink/80">{s.detail}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-indigo px-2.5 py-1 text-[12px] font-bold text-white">
          Details
          <svg viewBox="0 0 12 12" className={`size-3 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true">
            <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          className="theme-light stripe-top sheet absolute inset-x-0 top-full mt-[9px] max-h-[60dvh] overflow-y-auto border-b border-ink/20 bg-paper px-4 pt-4 pb-4 shadow-lg md:right-auto md:left-3 md:mt-3 md:w-[380px] md:rounded-2xl md:border"
        >
          <p className="eyebrow mb-2">{s.breakdownTitle}</p>
          <ul className="space-y-1">
            {s.breakdown.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => pick(r.id)}
                  aria-current={r.active || undefined}
                  className={`w-full rounded-lg px-2 py-2 text-left transition-colors hover:bg-ink/5 ${r.active ? 'bg-accent/8 ring-1 ring-accent/40' : ''}`}
                >
                  <span className="mb-1.5 flex items-baseline justify-between gap-2">
                    <span className="text-[14px] font-semibold text-ink">{r.label}</span>
                    <span className="text-[12.5px] text-ink/70 tabular-nums">
                      {r.tally.done}/{r.tally.total} · <span className="font-semibold text-ink">{pct(r.tally)}%</span>
                    </span>
                  </span>
                  <ProgressBar tally={r.tally} label={`${r.label} progress`} segmented={segmented} />
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-dashed border-ink/20 pt-2.5 text-[12px] leading-relaxed text-ink/70">
            <strong className="font-semibold text-ink/80">About these numbers:</strong> percentages are based on this
            app's curated list of {listSize} places. India has far more temples, beaches and forts than any list can
            hold, so "all temples in India" means all the temples on this map. Where a site is disputed (for example
            the two claimed Vaidyanath Jyotirlingas), every claimant is pinned but counts once.
          </p>
        </div>
      )}
    </div>
  );
}
