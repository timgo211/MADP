import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useItineraries } from './itineraries/store.ts';
import { useUpdates } from './lib/updates.ts';
import { isBackupDue, useReminder } from './mine/reminder.ts';
import { saveBackup } from './mine/transfer.ts';
import { useDbBlocked } from './store/db.ts';
import { useFlags } from './store/flags.ts';
import { Button } from './ui/button.tsx';

/** Un seul message à la fois, sous l'en-tête : un onglet qui bloque les notes, la nouvelle version, sinon le rappel de sauvegarde. */
export function Notices() {
  const { waiting, apply, postpone } = useUpdates();
  const { dates, snooze } = useReminder();
  const flags = useFlags((state) => state.flags);
  const itineraries = useItineraries((state) => state.itineraries);
  const blocked = useDbBlocked((state) => state.blocked);
  if (blocked) return <Notice><span className="flex-1 py-2">Ferme les autres onglets de l'atlas pour retrouver tes notes ici.</span></Notice>;
  if (waiting) {
    return (
      <Notice onClose={postpone}>
        <button type="button" onClick={apply} className="min-h-11 flex-1 text-left font-medium underline decoration-ochre underline-offset-3">Nouvelle version disponible, toucher pour recharger</button>
      </Notice>
    );
  }
  if (!isBackupDue(dates, [...Object.values(flags), ...Object.values(itineraries)], new Date())) return null;
  return (
    <Notice onClose={snooze}>
      <span className="flex-1">{dates.saved ? 'Tu as modifié ton atlas depuis ta dernière sauvegarde.' : "Ton atlas n'est pas encore sauvegardé."}</span>
      <Button size="sm" onClick={() => void saveBackup().catch(console.error)}>Enregistrer</Button>
    </Notice>
  );
}

function Notice({ onClose, children }: { onClose?: () => void; children: ReactNode }) {
  return (
    <div role="status" className="z-20 flex shrink-0 items-center gap-2 border-b border-ink/15 bg-paper py-1 pr-2 pl-4 text-sm">
      {children}
      {onClose && <Button variant="ghost" size="icon" aria-label="Plus tard" onClick={onClose}><X aria-hidden /></Button>}
    </div>
  );
}
