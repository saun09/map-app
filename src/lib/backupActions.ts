import { useStore } from '../store/useStore';
import { backupFileName, buildBackup } from './backup';
import { storage } from './storage';

export const LAST_BACKUP_KEY = 'bharat-explorer:lastBackup';

export const getLastBackup = () => Number(localStorage.getItem(LAST_BACKUP_KEY)) || 0;

/** True when there's something worth protecting and no backup in the last 30 days. */
export function backupDue(visitCount: number) {
  return visitCount >= 3 && Date.now() - getLastBackup() > 30 * 24 * 3600 * 1000;
}

export async function downloadBackup() {
  const visits = Object.values(useStore.getState().visits);
  const { blob, photos } = await buildBackup(storage, visits);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = backupFileName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()));
  return { visits: visits.length, photos };
}
