import { CATEGORIES } from '../data/taxonomy';
import type { Filter, Place, Visit } from '../types';
import { inCategory, inSub } from '../lib/filter';
import { tally } from '../lib/stats';

type Props = {
  filter: Filter;
  places: Place[];
  visits: Record<string, Visit>;
  onChange: (f: Filter) => void;
};

export function FilterBar({ filter, places, visits, onChange }: Props) {
  const activeCat = filter.kind === 'all' ? null : filter.category;
  const activeCatDef = CATEGORIES.find((c) => c.id === activeCat);

  return (
    <nav aria-label="Filter places" className="border-b border-ink/15 bg-paper">
      <div className="scroll-x flex gap-1.5 px-3 pt-2.5 pb-2" role="toolbar" aria-label="Categories">
        <button
          type="button"
          className="chip"
          aria-pressed={filter.kind === 'all'}
          onClick={() => onChange({ kind: 'all' })}
        >
          All
        </button>
        {CATEGORIES.map((c) => {
          const { done, total } = tally(places.filter((p) => inCategory(p, c.id)), visits);
          return (
            <button
              key={c.id}
              type="button"
              className="chip"
              aria-pressed={activeCat === c.id}
              onClick={() => onChange(activeCat === c.id ? { kind: 'all' } : { kind: 'category', category: c.id })}
            >
              <span aria-hidden="true">{c.glyph}</span> {c.label}
              <span className="chip-count">{done}/{total}</span>
            </button>
          );
        })}
      </div>

      {activeCatDef && (
        <div className="scroll-x flex gap-1.5 px-3 pb-2.5" role="toolbar" aria-label={`${activeCatDef.label} subcategories`}>
          {activeCatDef.subs.map((s) => {
            const active = filter.kind === 'sub' && filter.sub === s.id;
            const { done, total } = tally(places.filter((p) => inSub(p, s.id)), visits);
            return (
              <button
                key={s.id}
                type="button"
                className="chip chip-sub"
                aria-pressed={active}
                onClick={() =>
                  onChange(active ? { kind: 'category', category: activeCatDef.id } : { kind: 'sub', category: activeCatDef.id, sub: s.id })
                }
              >
                {s.label}
                <span className="chip-count">{done}/{total}</span>
              </button>
            );
          })}
        </div>
      )}
    </nav>
  );
}
