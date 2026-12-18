import type { Tally } from '../lib/stats';
import { pct } from '../lib/stats';

export const MAX_SEGMENTS = 16;

/** Segmented for short lists (one tick per place, like a stamp card); continuous for long ones. */
export function ProgressBar({
  tally,
  label,
  size = 'md',
  segmented,
}: {
  tally: Tally;
  label: string;
  size?: 'sm' | 'md';
  /** Force a style so rows in one list match; defaults to segmented for short lists. */
  segmented?: boolean;
}) {
  const { done, total } = tally;
  const h = size === 'sm' ? 'h-1.5' : 'h-2.5';
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-valuetext={`${done} of ${total}, ${pct(tally)}%`}
      className={`flex ${h} w-full gap-[3px]`}
    >
      {total > 0 && (segmented ?? total <= MAX_SEGMENTS) ? (
        Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`flex-1 rounded-[2px] transition-colors duration-500 ${i < done ? 'bg-visited' : 'bg-ink/12'}`}
          />
        ))
      ) : (
        <span className="relative flex-1 overflow-hidden rounded-full bg-ink/12">
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-visited transition-[width] duration-500"
            style={{ width: `${total ? (done / total) * 100 : 0}%` }}
          />
        </span>
      )}
    </div>
  );
}
