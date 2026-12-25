import type { Place } from '@atlas/shared';
import { useEffect, useState } from 'react';
import { fetchPlace } from '../lib/api.ts';
import { localDb } from '../store/db.ts';

type Result = { id: string; place: Place | null; failed: boolean };

/** Fiche d'un lieu : la copie locale d'abord si elle existe, puis la version du serveur. */
export function usePlace(id: string): { place: Place | null; failed: boolean } {
  const [result, setResult] = useState<Result>({ id, place: null, failed: false });

  useEffect(() => {
    let current = true;
    const load = async () => {
      const db = await localDb().catch(() => null);
      const saved = (await db?.get('places', id).catch(() => undefined)) ?? null;
      if (current) setResult({ id, place: saved, failed: false });
      try {
        const place = await fetchPlace(id);
        if (current) setResult({ id, place, failed: false });
        await db?.put('places', place).catch(() => undefined);
      } catch {
        if (current) setResult({ id, place: saved, failed: saved === null });
      }
    };
    void load();
    return () => {
      current = false;
    };
  }, [id]);

  return result.id === id ? result : { place: null, failed: false };
}
