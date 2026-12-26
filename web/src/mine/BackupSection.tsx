import { Download, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '../ui/button.tsx';
import { useReminder } from './reminder.ts';
import { jsonSize, type Backup } from './backup.ts';
import { currentBackup, isLarge, restoreBackup, saveBackup } from './transfer.ts';

const count = (total: number, one: string, many: string): string => `${total.toLocaleString('fr')} ${total > 1 ? many : one}`;

export function BackupSection() {
  const { since, saved } = useReminder((state) => state.dates);
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  /** Sauvegarde lourde, en attente du format choisi. */
  const [large, setLarge] = useState<Backup | null>(null);

  const write = async (backup: Backup, format: 'json' | 'zip') => {
    setLarge(null);
    try {
      await saveBackup(backup, format);
      const parts = [count(backup.user_flags.length, 'lieu annoté', 'lieux annotés'), count(backup.itineraries.length, 'itinéraire', 'itinéraires')];
      if (backup.photos.length > 0) parts.push(count(backup.photos.length, 'photo', 'photos'));
      setMessage({ text: `Fichier créé : ${parts.join(', ')}.`, failed: false });
    } catch (error) {
      console.error(error);
      setMessage({ text: "L'export a échoué. Tes notes sont toujours sur cet appareil.", failed: true });
    }
  };

  const download = async () => {
    setMessage(null);
    try {
      const backup = await currentBackup();
      if (isLarge(backup)) setLarge(backup);
      else await write(backup, 'json');
    } catch (error) {
      console.error(error);
      setMessage({ text: "L'export a échoué. Tes notes sont toujours sur cet appareil.", failed: true });
    }
  };

  const upload = async (file: File) => {
    try {
      const added = await restoreBackup(file);
      const parts = [
        added.flags > 0 && count(added.flags, 'lieu annoté', 'lieux annotés'),
        added.itineraries > 0 && count(added.itineraries, 'itinéraire', 'itinéraires'),
        added.photos > 0 && count(added.photos, 'photo', 'photos'),
        added.settings && 'réglages',
      ].filter(Boolean);
      setMessage({
        text: parts.length === 0 ? 'Tout était déjà à jour sur cet appareil.' : `Importé : ${parts.join(', ')}.`,
        failed: false,
      });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "L'import a échoué.", failed: true });
    }
  };

  return (
    <section className="space-y-3 border-t border-ink/15 pt-5">
      <h3 className="font-serif text-lg">Sauvegarde</h3>
      <p className="text-sm text-ink/70">Tes notes, tes photos, tes itinéraires et tes réglages sont gardés sur cet appareil seulement. Exporte-les pour ne pas les perdre ou les reprendre ailleurs.</p>
      {saved && <p className="text-sm text-ink/70">Dernière sauvegarde : {new Date(since).toLocaleDateString('fr', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => void download()}><Download aria-hidden />Exporter</Button>
        <Button onClick={() => input.current?.click()}><Upload aria-hidden />Importer</Button>
      </div>
      {large && (
        <div role="group" aria-label="Format de la sauvegarde" className="space-y-2 rounded-lg border border-ink/20 p-3">
          <p className="text-sm">Avec tes photos, la sauvegarde pèse environ {Math.round(jsonSize(large) / 1e6)} Mo. En ZIP, elle est un quart plus légère et tes photos s'ouvrent directement.</p>
          <div className="flex gap-2">
            <Button variant="primary" className="flex-1" onClick={() => void write(large, 'zip')}>ZIP</Button>
            {/* Au-delà, les navigateurs ne savent plus relire un texte aussi long. */}
            {jsonSize(large) < 300_000_000 && <Button className="flex-1" onClick={() => void write(large, 'json')}>JSON</Button>}
          </div>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="application/json,.json,application/zip,.zip"
        aria-label="Fichier de sauvegarde"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ''; // permet de rechoisir le même fichier
          if (file) void upload(file);
        }}
      />
      {message && <p role={message.failed ? 'alert' : 'status'} className={message.failed ? 'text-sm text-alert' : 'text-sm text-ink/70'}>{message.text}</p>}
    </section>
  );
}
