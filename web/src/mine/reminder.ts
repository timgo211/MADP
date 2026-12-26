import { create } from 'zustand';

const DAY = 86_400_000;
/** Délai entre deux rappels de sauvegarde. */
export const REMINDER_DAYS = 14;
const SNOOZE_DAYS = 3;
const KEY = 'atlas-sauvegarde';

/** Propre à l'appareil : ne part pas dans la sauvegarde. */
export interface BackupDates {
  /** Dernier fichier créé ; à défaut, première ouverture avec ce rappel. */
  since: string;
  saved: boolean;
  snoozed_until: string | null;
}

/** Vrai si quelque chose a changé depuis la dernière sauvegarde, et qu'elle date d'au moins 14 jours. */
export function isBackupDue({ since, saved, snoozed_until }: BackupDates, changes: readonly { updated_at: string }[], now: Date): boolean {
  if (now.getTime() - Date.parse(since) < REMINDER_DAYS * DAY) return false;
  if (snoozed_until && now.getTime() < Date.parse(snoozed_until)) return false;
  // Jamais sauvegardé : tout compte, même les notes d'avant ce rappel.
  return changes.some(({ updated_at }) => !saved || updated_at > since);
}

function stored(): BackupDates {
  try {
    const dates = JSON.parse(localStorage.getItem(KEY) ?? 'null') as BackupDates | null;
    if (dates && !Number.isNaN(Date.parse(dates.since))) return dates;
  } catch (error) {
    console.error(error);
  }
  return write({ since: new Date().toISOString(), saved: false, snoozed_until: null });
}

function write(dates: BackupDates): BackupDates {
  try {
    localStorage.setItem(KEY, JSON.stringify(dates));
  } catch (error) {
    console.error(error);
  }
  return dates;
}

interface ReminderState {
  dates: BackupDates;
  markSaved: (at: string) => void;
  snooze: () => void;
}

export const useReminder = create<ReminderState>((set, get) => ({
  dates: stored(),
  markSaved: (since) => set({ dates: write({ since, saved: true, snoozed_until: null }) }),
  snooze: () => set({ dates: write({ ...get().dates, snoozed_until: new Date(Date.now() + SNOOZE_DAYS * DAY).toISOString() }) }),
}));
