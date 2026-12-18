import { useMemo } from 'react';
import { PLACES } from '../data/places';
import { globalStats } from '../lib/stats';
import type { Visit } from '../types';
import { backupDue } from '../lib/backupActions';

export function Header({ visits, onOpenData }: { visits: Record<string, Visit>; onOpenData: () => void }) {
  const g = useMemo(() => globalStats(PLACES, visits), [visits]);
  const due = backupDue(Object.keys(visits).length);
  return (
    <>
    <header className="theme-rani px-4 pt-[max(env(safe-area-inset-top),0.6rem)] pb-2 sm:pt-[max(env(safe-area-inset-top),0.85rem)]">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow hidden sm:block">
            <span lang="hi" className="font-display text-[13px] tracking-normal text-accent normal-case">भारत</span> · An atlas of where you've been
          </p>
          <h1 className="truck-title font-display text-[1.5rem] leading-[1.05] whitespace-nowrap text-ink min-[400px]:text-[1.65rem] sm:text-[2.1rem]">
            Bharat <span className="text-accent">Explorer</span>
          </h1>
        </div>
        <div className="flex items-center gap-1.5">
          <p className="text-right" aria-live="polite">
            <span className="truck-title block font-display text-[1.9rem] leading-none text-accent tabular-nums sm:text-[2.3rem]">
              {g.exploredPct}
              <span className="text-base sm:text-lg">%</span>
            </span>
            <span className="eyebrow whitespace-nowrap tracking-[0.1em]">of India explored</span>
          </p>
          <button type="button" onClick={onOpenData} className="icon-btn relative -mr-2" aria-label={due ? 'Backup & data (backup recommended)' : 'Backup & data'}>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Z" />
              <path d="M4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
            </svg>
            {due && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-accent ring-2 ring-paper" aria-hidden="true" />}
          </button>
        </div>
      </div>
      <dl className="mt-2 grid grid-cols-3 divide-x divide-ink/25 rounded-xl border-2 border-[#1a0b2e] bg-[#3a0d63] py-1 text-center sm:mt-2.5 sm:py-1.5">
        <Stat value={`${g.statesCovered}`} suffix={`/${g.statesTotal}`} label="States & UTs" />
        <Stat value={`${g.placesVisited}`} label={g.placesVisited === 1 ? 'Place visited' : 'Places visited'} />
        <Stat value={`${g.verified}`} label="Photo-verified" gold />
      </dl>
    </header>
    <div className="truck-trim shrink-0" aria-hidden="true" />
    </>
  );
}

function Stat({ value, suffix, label, gold }: { value: string; suffix?: string; label: string; gold?: boolean }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-[10.5px] font-semibold tracking-wide text-ink/85">{label}</dt>
      <dd className={`font-display text-lg leading-tight tabular-nums sm:text-xl ${gold ? 'text-gold' : 'text-ink'}`}>
        {value}
        {suffix && <span className="text-sm text-ink/80">{suffix}</span>}
      </dd>
    </div>
  );
}
