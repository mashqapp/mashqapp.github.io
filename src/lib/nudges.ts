// Gentle reminders: back up every 10 finished tests, and one share nudge after the 3rd. Saved in kv 'nudges'
// (Settings group), so an imported backup brings its state with it. No verification that anyone shared anything.
import { db, getSetting, setSetting } from './db';

export const BACKUP_EVERY = 10;
export const SHARE_AFTER = 3;

export interface NudgeState {
  /** Finished tests counted at the last export or dismissal of the backup reminder. */
  backupAt?: number;
  /** The share nudge has been shown (it is shown once, ever). */
  shareShown?: boolean;
  /** The first-visit guide was finished or turned down. It can still be opened from Settings. */
  guideSeen?: boolean;
  /** When the student last exported a backup. */
  lastExport?: string;
}

export const backupDue = (done: number, s: NudgeState) => done >= (s.backupAt ?? 0) + BACKUP_EVERY;
export const shareDue = (done: number, s: NudgeState) => !s.shareShown && done >= SHARE_AFTER;

export const finishedCount = () => db.attempts.where('status').equals('done').count();
export const loadNudges = () => getSetting<NudgeState>('nudges', {});

/** Change the saved state on the stored copy, so two screens can't overwrite each other's change. */
export async function updateNudges(fn: (s: NudgeState) => NudgeState) {
  await db.transaction('rw', db.kv, async () => setSetting('nudges', fn(await loadNudges())));
}

export async function markExported(now = new Date().toISOString()) {
  const done = await finishedCount();
  await updateNudges(s => ({ ...s, backupAt: done, lastExport: now }));
}
