import { Download, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '../ui/button.tsx';
import { useReminder } from './reminder.ts';
import { restoreBackup, saveBackup } from './transfer.ts';

const count = (total: number, one: string, many: string): string => `${total.toLocaleString('fr')} ${total > 1 ? many : one}`;

export function BackupSection() {
  const { since, saved } = useReminder((state) => state.dates);
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  const download = () => {
    const backup = saveBackup();
    setMessage({ text: `Fichier créé : ${count(backup.user_flags.length, 'lieu annoté', 'lieux annotés')}, ${count(backup.itineraries.length, 'itinéraire', 'itinéraires')}.`, failed: false });
  };

  const upload = async (file: File) => {
    try {
      const added = await restoreBackup(await file.text());
      const parts = [
        added.flags > 0 && count(added.flags, 'lieu annoté', 'lieux annotés'),
        added.itineraries > 0 && count(added.itineraries, 'itinéraire', 'itinéraires'),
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
      <p className="text-sm text-ink/70">Tes notes, tes itinéraires et tes réglages sont gardés sur cet appareil seulement. Exporte-les pour ne pas les perdre ou les reprendre ailleurs.</p>
      {saved && <p className="text-sm text-ink/70">Dernière sauvegarde : {new Date(since).toLocaleDateString('fr', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={download}><Download aria-hidden />Exporter</Button>
        <Button onClick={() => input.current?.click()}><Upload aria-hidden />Importer</Button>
      </div>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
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
