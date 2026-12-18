import { useEffect, useMemo, useRef, useState } from 'react';
import { PLACES } from '../data/places';
import { backupDue, downloadBackup, getLastBackup, LAST_BACKUP_KEY } from '../lib/backupActions';
import {
  applyImport,
  BackupError,
  parseBackup,
  planImport,
  type ImportMode,
  type ImportPlan,
  type ParsedBackup,
} from '../lib/backup';
import { storage } from '../lib/storage';
import { useStore } from '../store/useStore';

const knownIds = new Set(PLACES.map((p) => p.id));
const fmtBytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

type Pending = { parsed: ParsedBackup; plans: Record<ImportMode, ImportPlan>; fileName: string };

export function DataPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { visits, hydrate, notify } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirmErase, setConfirmErase] = useState(false);
  const [usage, setUsage] = useState<{ used?: number; persisted?: boolean }>({});
  const [lastBackup, setLastBackup] = useState(getLastBackup);

  const counts = useMemo(() => {
    const list = Object.values(visits);
    return { visits: list.length, photos: list.filter((v) => v.photoId).length };
  }, [visits]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      setError(null);
      setPending(null);
      setConfirmErase(false);
      setLastBackup(getLastBackup());
      void refreshUsage();
    } else if (!open && d.open) d.close();
  }, [open]);

  async function refreshUsage() {
    const est = await navigator.storage?.estimate?.().catch(() => undefined);
    const persisted = await navigator.storage?.persisted?.().catch(() => undefined);
    setUsage({ used: est?.usage, persisted });
  }

  async function onExport() {
    setBusy('Packing your backup…');
    setError(null);
    try {
      const r = await downloadBackup();
      setLastBackup(getLastBackup());
      notify('info', `Backup saved: ${r.visits} places, ${r.photos} photos.`);
      // ask the browser not to evict our data (silent in Chrome; may prompt in Firefox)
      await navigator.storage?.persist?.().catch(() => undefined);
      void refreshUsage();
    } catch (e) {
      console.error(e);
      setError("Couldn't create the backup. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('Reading backup…');
    setError(null);
    try {
      const parsed = await parseBackup(file);
      const inZip = new Set(parsed.photos.keys());
      const current = useStore.getState().visits;
      setPending({
        parsed,
        fileName: file.name,
        plans: {
          merge: planImport(current, parsed.visits, 'merge', knownIds, inZip),
          replace: planImport(current, parsed.visits, 'replace', knownIds, inZip),
        },
      });
    } catch (err) {
      setError(err instanceof BackupError ? err.message : "That file couldn't be read as a backup.");
    } finally {
      setBusy(null);
    }
  }

  async function onApply(mode: ImportMode) {
    if (!pending) return;
    setBusy(mode === 'merge' ? 'Merging…' : 'Restoring…');
    try {
      const current = useStore.getState().visits;
      // re-plan against the latest state in case something changed while the dialog was open
      const plan = planImport(current, pending.parsed.visits, mode, knownIds, new Set(pending.parsed.photos.keys()));
      await applyImport(storage, current, plan, pending.parsed.photos);
      await hydrate();
      setPending(null);
      notify('info', `Backup ${mode === 'merge' ? 'merged' : 'restored'}: ${plan.added} added, ${plan.updated} updated${plan.removed ? `, ${plan.removed} removed` : ''}.`);
      onClose();
    } catch (err) {
      console.error(err);
      setError("The import didn't finish. Your existing data was kept where possible. Try again, or use Replace.");
    } finally {
      setBusy(null);
    }
  }

  async function onErase() {
    setBusy('Erasing…');
    try {
      await storage.clearAll();
      localStorage.removeItem(LAST_BACKUP_KEY);
      await hydrate();
      notify('info', 'All visits and photos were erased from this device.');
      onClose();
    } catch {
      setError("Couldn't erase everything. Try clearing this site's data in your browser settings.");
    } finally {
      setBusy(null);
      setConfirmErase(false);
    }
  }

  const due = backupDue(counts.visits);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()} // tap on the backdrop
      aria-labelledby="data-title"
      className="data-dialog"
    >
      <div className="max-h-[85dvh] overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Your travel journal</p>
            <h2 id="data-title" tabIndex={-1} autoFocus className="font-display text-2xl leading-tight font-semibold text-ink outline-none">Backup & data</h2>
          </div>
          <button type="button" className="icon-btn -mr-2" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <p className="mt-2 text-[14px] leading-relaxed text-ink/75">
          Everything lives only on this device. Clearing your browser data, or losing the phone, deletes it, so export a
          backup now and then.
        </p>

        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-land p-2"><dd className="font-display text-lg font-semibold">{counts.visits}</dd><dt className="text-[11px] text-ink/70">visits</dt></div>
          <div className="rounded-lg bg-land p-2"><dd className="font-display text-lg font-semibold">{counts.photos}</dd><dt className="text-[11px] text-ink/70">photos</dt></div>
          <div className="rounded-lg bg-land p-2"><dd className="font-display text-lg font-semibold">{usage.used != null ? fmtBytes(usage.used) : '–'}</dd><dt className="text-[11px] text-ink/70">used on device</dt></div>
        </dl>

        <p className={`mt-3 text-[13px] ${due ? 'font-semibold text-accent' : 'text-ink/70'}`}>
          Last backup: {lastBackup ? fmtDate(lastBackup) : 'never'}
          {due && '. Time for a new one.'}
        </p>
        {usage.persisted === false && (
          <p className="mt-1 text-[12px] text-ink/70">Your browser may clear this data if the device runs low on space. Exporting a backup asks it to keep it.</p>
        )}

        {pending ? (
          <section aria-label="Import options" className="mt-4 rounded-xl border border-ink/20 bg-land p-3">
            <p className="text-[14px] font-semibold text-ink">{pending.fileName}</p>
            <p className="text-[12.5px] text-ink/70">
              {pending.parsed.visits.length} visits, {pending.parsed.photos.size} photos
              {pending.parsed.exportedAt && `, saved ${fmtDate(Date.parse(pending.parsed.exportedAt))}`}
              {pending.plans.merge.skippedUnknown > 0 && `. ${pending.plans.merge.skippedUnknown} for places no longer on the map will be skipped`}
            </p>
            <div className="mt-3 grid gap-2">
              <button type="button" className="btn btn-primary flex-col items-start gap-0.5 text-left" disabled={!!busy} onClick={() => onApply('merge')}>
                <span>Merge with what's here</span>
                <span className="text-[12px] font-normal opacity-85">+{pending.plans.merge.added} new · {pending.plans.merge.updated} filled in</span>
              </button>
              <button type="button" className="btn btn-ghost flex-col items-start gap-0.5 text-left" disabled={!!busy} onClick={() => onApply('replace')}>
                <span>Replace everything</span>
                <span className="text-[12px] font-normal text-ink/70">
                  {Object.keys(pending.plans.replace.result).length} visits{pending.plans.replace.removed ? ` · ${pending.plans.replace.removed} removed` : ''}
                </span>
              </button>
              <button type="button" className="text-[13px] font-medium text-ink/70 underline underline-offset-2" onClick={() => setPending(null)}>Cancel</button>
            </div>
            <p className="mt-2 text-[11.5px] leading-snug text-ink/70">
              Merge keeps your current dates, notes and photos, and only fills in what's missing. Replace makes this device
              match the backup exactly.
            </p>
          </section>
        ) : (
          <div className="mt-4 grid gap-2">
            <button type="button" className="btn btn-primary" disabled={!!busy} onClick={onExport}>⤓ Export backup (.zip)</button>
            <button type="button" className="btn btn-ghost" disabled={!!busy} onClick={() => fileRef.current?.click()}>⤒ Import a backup…</button>
            <input ref={fileRef} type="file" accept=".zip,application/zip" hidden onChange={onPickFile} />
          </div>
        )}

        {busy && <p role="status" className="mt-3 text-[13px] font-medium text-ink">{busy}</p>}
        {error && <p role="alert" className="mt-3 text-[13px] font-medium text-accent">{error}</p>}

        <details className="mt-5 text-[12.5px] leading-relaxed text-ink/75">
          <summary className="cursor-pointer font-semibold text-ink">Credits & data sources</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              State boundaries:{' '}
              <a className="underline" href="https://github.com/datameet/maps" target="_blank" rel="noreferrer">India boundaries by the DataMeet community</a>,
              CC BY 4.0. They follow the official Survey of India outline.
            </li>
            <li>
              Place coordinates: Wikipedia, Wikidata (CC0) and{' '}
              <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> (ODbL).
            </li>
            <li>Monument outlines on the note cards were drawn for this app.</li>
          </ul>
        </details>

        <div className="mt-4 border-t border-dashed border-ink/20 pt-3">
          {confirmErase ? (
            <div role="alertdialog" aria-label="Confirm erase" className="rounded-xl border border-accent/40 bg-accent/5 p-3">
              <p className="text-[13px] text-ink">Erase all {counts.visits} visits and {counts.photos} photos from this device? This can't be undone.</p>
              <div className="mt-2 flex gap-2">
                <button type="button" className="btn btn-danger flex-1 py-2" onClick={onErase} disabled={!!busy}>Erase everything</button>
                <button type="button" className="btn btn-ghost flex-1 py-2" onClick={() => setConfirmErase(false)} autoFocus>Cancel</button>
              </div>
            </div>
          ) : (
            <button type="button" className="text-[13px] font-medium text-accent underline underline-offset-2" onClick={() => setConfirmErase(true)} disabled={counts.visits === 0}>
              Erase all data on this device…
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
