import type { CSSProperties } from 'react';
import type { NoteDef } from '../data/notes';
import { placeById } from '../data/places';
import { usePhotoUrl } from '../lib/photos';
import { noteStatus } from '../lib/stats';
import { usePhotoUpload } from '../lib/usePhotoUpload';
import type { Visit } from '../types';
import { NoteMotif } from './NoteMotifs';

const WORDS: Record<number, string> = { 10: 'Ten', 20: 'Twenty', 50: 'Fifty', 100: 'One hundred', 200: 'Two hundred', 500: 'Five hundred' };

type Props = { note: NoteDef; visit?: Visit; onShowOnMap: () => void };

/**
 * A collectible game card inspired by a banknote's reverse motif. Deliberately unlike legal tender:
 * trading-card proportions, no portrait, no issuer text, no serials, no security features.
 */
export function NoteCard({ note, visit, onShowOnMap }: Props) {
  const place = placeById[note.placeId];
  const status = noteStatus(note.placeId, visit ? { [note.placeId]: visit } : {});
  const url = usePhotoUrl(visit?.photoId);
  const { busy, error, openCamera, openGallery, inputs } = usePhotoUpload(note.placeId);
  const inColor = status !== 'unvisited';
  const fg = note.text === 'paper' ? 'var(--color-paper)' : 'var(--color-ink)';

  const statusText =
    status === 'completed' ? 'Completed' : status === 'visited' ? 'Visited. Add your photo to complete it' : 'Not visited yet';

  return (
    <article aria-labelledby={`note-${note.value}`} className="note-item theme-light">
      {inputs}
      <div
        className={`note-card ${inColor ? '' : 'note-card--grey'} ${status === 'completed' ? 'note-card--done' : ''}`}
        style={{ '--note': note.color, '--note-deep': note.deep, '--note-fg': fg } as CSSProperties}
      >
        <svg className="note-contours" viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <ellipse key={i} cx="20" cy="110" rx={30 + i * 22} ry={20 + i * 15} />
          ))}
        </svg>

        <div className="note-side">
          <p className="note-eyebrow">Bharat Explorer</p>
          <h3 id={`note-${note.value}`} className="note-value">
            <span className="note-rupee">₹</span>
            {note.value}
          </h3>
          <p className="note-words">{WORDS[note.value]}</p>
          <p className="note-motif">{note.motif}</p>
          <p className="note-state">{place.state}</p>
        </div>

        <div className="note-window">
          {status === 'completed' && url ? (
            <img src={url} alt={`Your photo of ${note.motif}, recreating the ₹${note.value} note`} className="size-full object-cover" />
          ) : status === 'completed' ? (
            <div className="grid size-full place-items-center text-xs opacity-70" role="status">Loading photo…</div>
          ) : (
            <div className="note-guide">
              <NoteMotif placeId={note.placeId} guide className="note-guide-art" />
              <p className="note-prompt">
                {status === 'visited' ? 'You were here! Add your photo' : 'Have you been here? Recreate this note.'}
              </p>
            </div>
          )}
          {busy && (
            <div className="absolute inset-0 grid place-items-center bg-paper/85 text-xs font-semibold text-ink" role="status">
              Developing…
            </div>
          )}
          {status === 'completed' && <span className="note-check" aria-hidden="true">✓</span>}
        </div>

        <p className="note-footer" aria-hidden="true">Collector's card · Not currency</p>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-1">
        <p className={`text-[12.5px] font-medium whitespace-nowrap ${status === 'completed' ? 'text-visited' : 'text-ink/70'}`}>
          <span className="sr-only">₹{note.value} note: </span>
          {statusText}
        </p>
        <div className="flex shrink-0 gap-1.5">
          {status === 'completed' ? (
            <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={openGallery} disabled={busy}>
              Replace
            </button>
          ) : (
            <>
              <button type="button" className="btn btn-primary px-3 py-1.5 text-xs" onClick={openCamera} disabled={busy}
                aria-label={`Take a photo for the ₹${note.value} note`}>
                📷 <span aria-hidden="true">Camera</span>
              </button>
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={openGallery} disabled={busy}
                aria-label={`Choose a photo for the ₹${note.value} note`}>
                🖼 <span aria-hidden="true">Gallery</span>
              </button>
            </>
          )}
          <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={onShowOnMap}
            aria-label={`Show ${note.motif} on the map`}>
            Map
          </button>
        </div>
      </div>
      {error && <p role="alert" className="mt-1 px-1 text-sm text-accent">{error}</p>}
    </article>
  );
}
