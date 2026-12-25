import { Download, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useItineraries } from '../itineraries/store.ts';
import { useFlags } from '../store/flags.ts';
import { Button } from '../ui/button.tsx';
import { makeBackup, newer, parseBackup } from './backup.ts';

const count = (total: number, one: string, many: string): string => `${total.toLocaleString('fr')} ${total > 1 ? many : one}`;

export function BackupSection() {
  const { flags, restore: restoreFlags } = useFlags();
  const { itineraries, restore: restoreItineraries } = useItineraries();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  const download = () => {
    const backup = makeBackup(flags, itineraries);
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `atlas-pepites-${backup.exported_at.slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMessage({ text: `Fichier créé : ${count(backup.user_flags.length, 'lieu annoté', 'lieux annotés')}, ${count(backup.itineraries.length, 'itinéraire', 'itinéraires')}.`, failed: false });
  };

  const upload = async (file: File) => {
    try {
      const backup = parseBackup(await file.text());
      const freshFlags = newer(backup.user_flags, flags, (flag) => flag.place_id);
      const freshItineraries = newer(backup.itineraries, itineraries, (itinerary) => itinerary.id);
      await restoreFlags(freshFlags);
      await restoreItineraries(freshItineraries);
      setMessage({
        text:
          freshFlags.length + freshItineraries.length === 0
            ? 'Tout était déjà à jour sur cet appareil.'
            : `Importé : ${count(freshFlags.length, 'lieu annoté', 'lieux annotés')}, ${count(freshItineraries.length, 'itinéraire', 'itinéraires')}.`,
        failed: false,
      });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "L'import a échoué.", failed: true });
    }
  };

  return (
    <section className="space-y-3 border-t border-ink/15 pt-5">
      <h3 className="font-serif text-lg">Sauvegarde</h3>
      <p className="text-sm text-ink/70">Tes notes et tes itinéraires sont gardés sur cet appareil seulement. Exporte-les pour ne pas les perdre ou les reprendre ailleurs.</p>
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
      {message && <p role={message.failed ? 'alert' : 'status'} className={message.failed ? 'text-sm text-[#9C3F2E]' : 'text-sm text-ink/70'}>{message.text}</p>}
    </section>
  );
}
