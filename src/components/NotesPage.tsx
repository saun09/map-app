import { useEffect, useMemo, useRef, useState } from 'react';
import { NOTES } from '../data/notes';
import { noteCollection } from '../lib/stats';
import type { Visit } from '../types';
import { NoteCard } from './NoteCard';
import { ProgressBar } from './ProgressBar';

type Props = { visits: Record<string, Visit>; onShowOnMap: (placeId: string) => void };

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export function NotesPage({ visits, onShowOnMap }: Props) {
  const c = useMemo(() => noteCollection(NOTES, visits), [visits]);

  // celebrate when the last note is completed in this session (not on every visit to the tab)
  const prevDone = useRef(c.allDone);
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => {
    if (c.allDone && !prevDone.current) setCelebrate(true);
    prevDone.current = c.allDone;
  }, [c.allDone]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl px-4 pt-4 pb-8">
        <p className="eyebrow">The collection</p>
        <h2 className="font-display text-[1.9rem] leading-[1.05] font-semibold text-ink">Notes from the road</h2>
        <p className="mt-1.5 max-w-prose text-[14.5px] leading-relaxed text-ink/75">
          The back of every rupee note shows a monument. Visit each one, take your own photo of it, and fill your wallet.
        </p>

        <section aria-label="Collection progress" className={`mt-4 rounded-2xl border p-4 ${c.allDone ? 'wallet-full' : 'border-ink/15 bg-land'}`}>
          <div className="flex items-end justify-between gap-3">
            <div aria-live="polite">
              <p className="font-display text-xl leading-tight font-semibold text-ink">
                {c.completed} of {c.total} notes completed
              </p>
              <p className="text-[13px] text-ink/70">
                {c.allDone ? 'Every note recreated. A full wallet!' : c.completed === 0 ? 'Start with any note below.' : `${c.total - c.completed} to go`}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="eyebrow">Wallet value</p>
              <p className="font-display text-2xl leading-none font-semibold whitespace-nowrap text-gold tabular-nums">{inr(c.walletValue)}</p>
              <p className="text-[11.5px] text-ink/70 tabular-nums">of {inr(c.maxValue)}</p>
            </div>
          </div>
          <div className="mt-3">
            <ProgressBar tally={{ done: c.completed, total: c.total }} label="Notes completed" />
          </div>
          {c.allDone && (
            <p className="mt-3 flex items-center gap-2 font-display text-[15px] font-semibold text-gold">
              <span aria-hidden="true">🏆</span> Collection complete: all six monuments, recreated by you.
            </p>
          )}
        </section>

        <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {NOTES.map((n) => (
            <NoteCard key={n.value} note={n} visit={visits[n.placeId]} onShowOnMap={() => onShowOnMap(n.placeId)} />
          ))}
        </div>

        <p className="mt-8 border-t border-dashed border-ink/20 pt-3 text-[12px] leading-relaxed text-ink/70">
          These are game cards inspired by the monuments on the reverse of the Mahatma Gandhi (New) Series notes. They are
          not currency. They don't reproduce banknote artwork or security features, and the colours are only loose nods to
          each note. A note counts as completed once you've visited its monument and added your own photo.
        </p>
      </div>
      {celebrate && <Confetti onDone={() => setCelebrate(false)} />}
    </div>
  );
}

const CONFETTI_COLORS = ['#8b5a3a', '#c3c548', '#4cb3d4', '#b3a5d9', '#f2be35', '#9a978f', '#2b7448', '#a9471f'];

function Confetti({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onDone();
      return;
    }
    const t = setTimeout(onDone, 3200);
    return () => clearTimeout(t);
  }, [onDone]);
  const [pieces] = useState(() =>
      Array.from({ length: 48 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        dur: 2 + Math.random() * 1.1,
        rot: Math.random() * 360,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        w: 6 + Math.random() * 6,
      })),
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti"
          style={{ left: `${p.left}%`, width: p.w, height: p.w * 0.45, background: p.color, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, rotate: `${p.rot}deg` }}
        />
      ))}
    </div>
  );
}
