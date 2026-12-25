import type { Place, PlaceDetails, PlaceSummary } from '@atlas/shared';
import { useEffect, useMemo, useState } from 'react';
import { completePlace, loadDetails } from '../lib/catalogue.ts';

/** Fiche complète d'un lieu. */
export function usePlace(summary: PlaceSummary | undefined): { place: Place | null; failed: boolean } {
  const [details, setDetails] = useState<Record<string, PlaceDetails> | null>(null);
  const [failed, setFailed] = useState(false);

  const dept = summary?.dept;
  useEffect(() => {
    if (!dept) return;
    let current = true;
    loadDetails(dept).then(
      (all) => current && setDetails(all),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [dept]);

  const extra = summary && details?.[summary.id];
  const place = useMemo(() => (summary && extra ? completePlace(summary, extra) : null), [summary, extra]);
  return { place, failed };
}
