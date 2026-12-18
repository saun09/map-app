import { useEffect, useRef, useState } from 'react';
import { noteByPlace } from '../data/notes';
import { categoryById, subById } from '../data/taxonomy';
import { usePhotoUrl } from '../lib/photos';
import { usePhotoUpload } from '../lib/usePhotoUpload';
import { useStore } from '../store/useStore';
import type { Place, Visit } from '../types';

const today = () => new Date().toLocaleDateString('en-CA'); // yyyy-mm-dd in local time

type Props = { place: Place; visit?: Visit; onClose: () => void; sheetRef?: React.Ref<HTMLElement>; onOpenNotes?: () => void };

/** Place detail: blurb, visit toggle with date + note, and photo proof. Render with key={place.id}. */
export function PlaceSheet({ place, visit, onClose, sheetRef, onOpenNotes }: Props) {
  const note = noteByPlace[place.id];
  const { markVisited, unmarkVisited, removePhoto } = useStore.getState();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [confirmUnmark, setConfirmUnmark] = useState(false);

  // focus the heading when a place opens, so keyboard and screen-reader users land in the sheet
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const visited = !!visit;
  const cat = categoryById[place.category];

  const toggle = () => {
    if (!visited) return void markVisited(place.id, { visitedOn: today() });
    if (visit?.photoId || visit?.note) return setConfirmUnmark(true);
    void unmarkVisited(place.id);
  };

  return (
    <section
      ref={sheetRef}
      aria-labelledby={`sheet-${place.id}`}
      className="sheet stripe-top absolute inset-x-0 bottom-0 z-20 flex max-h-[72%] flex-col rounded-t-3xl bg-paper shadow-[0_-12px_40px_-12px_rgb(30_14_75/0.55)]
                 md:inset-y-3 md:right-3 md:left-auto md:max-h-none md:w-[380px] md:rounded-3xl md:border-2 md:border-indigo md:shadow-[5px_5px_0_var(--color-indigo)]"
    >
      <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-ink/20 md:hidden" aria-hidden="true" />
      <div className="flex items-start justify-between gap-3 px-5 pt-3">
        <div className="min-w-0">
          <p className="eyebrow">
            <span aria-hidden="true">{cat.glyph}</span> {place.state}
          </p>
          <h2
            id={`sheet-${place.id}`}
            ref={headingRef}
            tabIndex={-1}
            className="font-display text-[1.75rem] leading-[1.1] text-ink outline-none"
          >
            {place.name}
          </h2>
        </div>
        <button type="button" onClick={onClose} className="icon-btn -mr-2" aria-label="Close details">
          ✕
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
        <ul className="flex flex-wrap gap-1" aria-label="Lists this place belongs to">
          {place.subcategories.map((s) => (
            <li key={s} className="tag">{subById[s]?.label ?? s}</li>
          ))}
          {place.countsAs && <li className="tag border-accent/40 text-accent">Disputed site</li>}
        </ul>
        {note && (
          <button type="button" onClick={onOpenNotes} className="mt-2 flex w-full items-center gap-2 rounded-lg border border-gold/40 bg-gold/5 px-3 py-2 text-left text-[13px] text-ink hover:bg-gold/10">
            <span className="font-display text-lg text-gold">₹{note.value}</span>
            <span className="flex-1">
              On the back of the ₹{note.value} note.{' '}
              {visit?.photoId ? 'Your photo completes it in the collection.' : 'Add a photo to complete it in your collection.'}
            </span>
            <span aria-hidden="true" className="text-ink/70">→</span>
          </button>
        )}
        {place.blurb && <p className="mt-3 text-[15px] leading-relaxed text-ink/85">{place.blurb}</p>}

        {confirmUnmark ? (
          <div role="alertdialog" aria-label="Confirm removing visit" className="mt-4 rounded-xl border border-accent/40 bg-accent/5 p-3">
            <p className="text-sm text-ink">
              Remove this visit? {visit?.photoId ? 'Your photo and note' : 'Your note'} will be deleted too.
            </p>
            <div className="mt-2 flex gap-2">
              <button type="button" className="btn btn-danger flex-1 py-2" onClick={() => { setConfirmUnmark(false); void unmarkVisited(place.id); }}>
                Remove visit
              </button>
              <button type="button" className="btn btn-ghost flex-1 py-2" onClick={() => setConfirmUnmark(false)} autoFocus>
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={visited}
            onClick={toggle}
            className={`mt-4 flex w-full items-center justify-between rounded-xl border-2 px-4 py-3 text-left transition-colors ${
              visited ? 'border-visited bg-visited text-white' : 'border-ink/20 bg-land text-ink hover:border-ink/50'
            }`}
          >
            <span className="font-bold">{visited ? 'Visited' : 'Mark as visited'}</span>
            <span className={`relative h-6 w-11 rounded-full transition-colors ${visited ? 'bg-white/30' : 'bg-ink/15'}`} aria-hidden="true">
              <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left] ${visited ? 'left-[22px]' : 'left-0.5'}`} />
            </span>
          </button>
        )}

        {visited && visit && <VisitDetails place={place} visit={visit} onRemovePhoto={() => removePhoto(place.id)} />}
        {!visited && <PhotoProof place={place} />}
      </div>
    </section>
  );
}

function VisitDetails({ place, visit, onRemovePhoto }: { place: Place; visit: Visit; onRemovePhoto: () => void }) {
  const markVisited = useStore((s) => s.markVisited);
  const [note, setNote] = useState(visit.note ?? '');
  const saved = useRef(visit.note ?? '');

  // Debounce note saves, and flush on unmount so closing the sheet never loses typing.
  // Only save while the visit still exists: un-marking must not resurrect it.
  const saveNote = (value: string) => {
    saved.current = value;
    if (useStore.getState().visits[place.id]) void markVisited(place.id, { note: value.trim() ? value : undefined });
  };
  useEffect(() => {
    if (note === saved.current) return;
    const t = setTimeout(() => saveNote(note), 500);
    return () => clearTimeout(t);
  });
  const latest = useRef(note);
  useEffect(() => {
    latest.current = note;
  }, [note]);
  useEffect(
    () => () => {
      if (latest.current !== saved.current) saveNote(latest.current);
    },
    [],
  );

  return (
    <div className="mt-4 space-y-4">
      <PhotoProof place={place} visit={visit} onRemove={onRemovePhoto} />
      <div className="grid gap-3">
        <label className="field">
          <span className="field-label">Date visited <span className="font-normal text-ink/70">(optional)</span></span>
          <input
            type="date"
            className="field-input"
            value={visit.visitedOn ?? ''}
            max={today()}
            onChange={(e) => void markVisited(place.id, { visitedOn: e.target.value || undefined })}
          />
        </label>
        <label className="field">
          <span className="field-label">Note <span className="font-normal text-ink/70">(optional)</span></span>
          <textarea
            className="field-input min-h-20 resize-y"
            placeholder="Who you went with, what you ate, the view…"
            value={note}
            maxLength={1000}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      </div>
    </div>
  );
}

function PhotoProof({ place, visit, onRemove }: { place: Place; visit?: Visit; onRemove?: () => void }) {
  const { busy, error, openCamera, openGallery, inputs } = usePhotoUpload(place.id);
  const url = usePhotoUrl(visit?.photoId);
  const hasPhoto = !!visit?.photoId;

  return (
    <div>
      {inputs}
      {hasPhoto ? (
        <figure className="polaroid relative">
          <div className="relative aspect-[4/3] overflow-hidden rounded-sm bg-paper-deep">
            {url ? (
              <img src={url} alt={`Your photo at ${place.name}`} className="size-full object-cover" />
            ) : (
              <div className="grid size-full place-items-center text-sm text-ink/70" role="status">{url === null ? 'Photo missing' : 'Loading photo…'}</div>
            )}
            {busy && <BusyOverlay />}
          </div>
          <span className="stamp" aria-label="Photo verified visit">
            <span aria-hidden="true">✓</span> Verified
          </span>
          <figcaption className="mt-2 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-ink/75">
              {visit?.visitedOn ? new Date(visit.visitedOn + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : place.name}
            </span>
            <span className="flex gap-1">
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={openGallery} disabled={busy}>Replace</button>
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs text-accent" onClick={onRemove} disabled={busy}>Remove</button>
            </span>
          </figcaption>
        </figure>
      ) : (
        <div className="relative mt-4 rounded-2xl border-2 border-dashed border-accent/50 bg-paper-deep/50 p-4 text-center">
          <p className="font-display text-xl text-ink">Prove it with a photo</p>
          <p className="mt-0.5 text-sm text-ink/70">
            {visit ? 'Add a photo to earn the Verified stamp.' : 'Adding a photo also marks this place visited.'}
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn btn-primary flex-1 py-2.5" onClick={openCamera} disabled={busy}>
              <span aria-hidden="true">📷</span> Camera
            </button>
            <button type="button" className="btn btn-ghost flex-1 py-2.5" onClick={openGallery} disabled={busy}>
              <span aria-hidden="true">🖼</span> Gallery
            </button>
          </div>
          {busy && <BusyOverlay />}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-accent">{error}</p>}
    </div>
  );
}

function BusyOverlay() {
  return (
    <div className="absolute inset-0 grid place-items-center rounded-[inherit] bg-paper/80 text-sm font-medium text-ink" role="status">
      <span className="flex items-center gap-2">
        <span className="size-4 animate-spin rounded-full border-2 border-ink/25 border-t-ink" aria-hidden="true" /> Developing photo…
      </span>
    </div>
  );
}
