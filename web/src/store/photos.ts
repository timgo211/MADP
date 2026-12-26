import { localDb } from './db.ts';
import { useFlags } from './flags.ts';

/** Photo prise par l'utilisateur, déjà réduite. */
export interface Photo {
  id: string;
  place_id: string;
  blob: Blob;
  width: number;
  height: number;
  added_at: string;
}

export const MAX_PHOTOS = 3;
const MAX_SIDE = 1280;
const QUALITY = 0.8;

/** Taille réduite pour tenir dans un carré, sans jamais agrandir. */
export function fitWithin(width: number, height: number, side = MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, side / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** JPEG réduit et remis à l'endroit. Repasser par une image retire aussi la position GPS du fichier d'origine. */
async function compress(file: Blob): Promise<Pick<Photo, 'blob' | 'width' | 'height'>> {
  let source: ImageBitmap;
  try {
    source = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (error) {
    throw new Error("Cette image n'est pas lisible ici. Choisis une photo JPEG ou PNG.", { cause: error });
  }
  try {
    const { width, height } = fitWithin(source.width, source.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error("Ce navigateur n'a pas pu réduire la photo.");
    context.fillStyle = '#fff'; // fond des images transparentes, noir sinon
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
    if (!blob) throw new Error("Ce navigateur n'a pas pu réduire la photo.");
    return { blob, width, height };
  } finally {
    source.close();
  }
}

const photosOf = (placeId: string): readonly string[] => useFlags.getState().flags[placeId]?.photos ?? [];

export async function addPhoto(placeId: string, file: Blob): Promise<void> {
  const reduced = await compress(file);
  const photo: Photo = { id: crypto.randomUUID(), place_id: placeId, ...reduced, added_at: new Date().toISOString() };
  try {
    await (await localDb()).put('photos', photo);
  } catch (error) {
    throw new Error("La photo n'a pas pu être enregistrée : la place manque peut-être sur cet appareil.", { cause: error });
  }
  await useFlags.getState().update(placeId, { photos: [...photosOf(placeId), photo.id] });
}

export async function removePhoto(placeId: string, id: string): Promise<void> {
  await useFlags.getState().update(placeId, { photos: photosOf(placeId).filter((other) => other !== id) });
  await (await localDb()).delete('photos', id);
}

export const readPhoto = async (id: string): Promise<Photo | undefined> => (await localDb()).get('photos', id);
