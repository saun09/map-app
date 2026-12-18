import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DataPanel } from './components/DataPanel';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { MapView } from './components/MapView';
import { NotesPage } from './components/NotesPage';
import { PlaceSheet } from './components/PlaceSheet';
import { StatsStrip } from './components/StatsStrip';
import { Toast } from './components/Toast';
import { NOTES } from './data/notes';
import { PLACES, placeById } from './data/places';
import { filterKey, placesForFilter } from './lib/filter';
import { noteCollection } from './lib/stats';
import { useStore, type Tab } from './store/useStore';
import type { Visit } from './types';

export default function App() {
  const { visits, hydrated, filter, selectedId, tab, hydrate, setFilter, select, setTab, showOnMap } = useStore();

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const visible = useMemo(() => placesForFilter(PLACES, filter), [filter]);
  const selected = selectedId ? placeById[selectedId] : null;
  const close = useCallback(() => select(null), [select]);
  const insets = useSheetInsets();
  const [dataOpen, setDataOpen] = useState(false);
  const closeData = useCallback(() => setDataOpen(false), []);

  return (
    <div className="flex h-dvh flex-col bg-paper text-ink">
      <a href="#panel-map" className="skip-link">Skip to map</a>
      <Header visits={visits} onOpenData={() => setDataOpen(true)} />
      <main className="relative flex min-h-0 flex-1 flex-col">
        <div id="panel-map" role="tabpanel" aria-labelledby="tab-map" tabIndex={-1} className="flex min-h-0 flex-1 flex-col outline-none" inert={tab !== 'map'}>
          <FilterBar filter={filter} places={PLACES} visits={visits} onChange={setFilter} />
          <StatsStrip places={PLACES} visits={visits} filter={filter} onFilter={setFilter} />
          <div className="relative min-h-0 flex-1">
            {!hydrated ? (
              <div className="grid h-full place-items-center text-sm text-ink/70" role="status">Unfolding the map…</div>
            ) : (
              <MapView places={visible} visits={visits} selectedId={selectedId} fitKey={filterKey(filter)} onSelect={select} insets={insets.value} />
            )}
            <Legend />
            {selected && tab === 'map' && (
              <PlaceSheet key={selected.id} place={selected} visit={visits[selected.id]} onClose={close} sheetRef={insets.ref} onOpenNotes={() => setTab('notes')} />
            )}
          </div>
        </div>
        {/* The notes page sits over the map so the map keeps its zoom while you're away */}
        {tab === 'notes' && (
          <div id="panel-notes" role="tabpanel" aria-labelledby="tab-notes" className="absolute inset-0 z-40 bg-paper">
            {hydrated ? <NotesPage visits={visits} onShowOnMap={showOnMap} /> : <div className="grid h-full place-items-center text-sm text-ink/70" role="status">Opening your wallet…</div>}
          </div>
        )}
      </main>
      <TabBar tab={tab} onTab={setTab} visits={visits} />
      <DataPanel open={dataOpen} onClose={closeData} />
      <Toast />
    </div>
  );
}

function TabBar({ tab, onTab, visits }: { tab: Tab; onTab: (t: Tab) => void; visits: Record<string, Visit> }) {
  const c = useMemo(() => noteCollection(NOTES, visits), [visits]);
  const tabs: { id: Tab; label: string; icon: React.ReactNode; badge?: string }[] = [
    {
      id: 'map',
      label: 'Map',
      icon: (
        <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" />
          <path d="M9 4v13.5M15 6.5V20" />
        </svg>
      ),
    },
    { id: 'notes', label: 'Notes', icon: '₹', badge: `${c.completed}/${c.total}` },
  ];
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const next = tab === 'map' ? 'notes' : 'map';
      onTab(next);
      document.getElementById(`tab-${next}`)?.focus();
    }
  };
  return (
    <nav className="theme-night toran-top pt-6 pb-[env(safe-area-inset-bottom)]">
      <div role="tablist" aria-label="Sections" className="mx-auto flex max-w-md" onKeyDown={onKey}>
        {tabs.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            className="tab"
            onClick={() => onTab(t.id)}
          >
            <span className="tab-icon font-display text-lg" aria-hidden="true">{t.icon}</span>
            <span>
              {t.label}
              {t.badge && <span className="ml-1 font-normal text-ink/70 tabular-nums">{t.badge}</span>}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}

/**
 * Measures how much of the map the detail sheet covers: the bottom on phones,
 * the right side on wide screens, where it is a floating panel.
 */
function useSheetInsets() {
  const [value, setValue] = useState({ right: 0, bottom: 0 });
  const ro = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: HTMLElement | null) => {
    ro.current?.disconnect();
    if (!el) {
      setValue({ right: 0, bottom: 0 });
      return;
    }
    const measure = () => {
      const parent = el.parentElement!.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const side = r.width < parent.width * 0.7;
      const next = side ? { right: parent.right - r.left, bottom: 0 } : { right: 0, bottom: parent.bottom - r.top };
      setValue((v) => (Math.abs(v.right - next.right) < 2 && Math.abs(v.bottom - next.bottom) < 2 ? v : next));
    };
    ro.current = new ResizeObserver(measure);
    ro.current.observe(el);
    measure();
  }, []);
  return { ref, value };
}

function Legend() {
  return (
    <div className="pointer-events-none absolute right-3 bottom-3 flex flex-col gap-1 rounded-xl border-2 border-indigo bg-paper px-2.5 py-1.5 text-[11px] font-semibold text-ink/80 shadow-[3px_3px_0_var(--color-indigo)]">
      <span className="flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-visited" /> Visited</span>
      <span className="flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-visited ring-2 ring-marigold ring-offset-1 ring-offset-paper" /> Photo verified</span>
      <span className="flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-unvisited" /> Not yet</span>
      <a
        href="https://github.com/datameet/maps"
        target="_blank"
        rel="noreferrer"
        className="pointer-events-auto mt-0.5 border-t border-ink/10 pt-1 text-[9.5px] text-ink/70 underline-offset-2 hover:underline"
      >
        Boundaries: DataMeet, CC BY 4.0
      </a>
    </div>
  );
}
