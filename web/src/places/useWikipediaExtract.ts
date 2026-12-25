import { useEffect, useState } from 'react';

/** Introduction de l'article Wikipédia, demandée seulement si l'atlas n'a pas de vraie description. */
export function useWikipediaExtract(articleUrl: string | null): string | null {
  const [result, setResult] = useState<{ url: string; text: string } | null>(null);

  useEffect(() => {
    if (!articleUrl) return;
    const controller = new AbortController();
    const title = articleUrl.replace(/^.*\/wiki\//, '');
    fetch(`https://fr.wikipedia.org/api/rest_v1/page/summary/${title.replace(/\//g, '%2F')}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const { extract } = (await response.json()) as { extract?: string };
        if (extract) setResult({ url: articleUrl, text: extract });
      })
      .catch(() => undefined); // hors ligne : la courte description suffit
    return () => controller.abort();
  }, [articleUrl]);

  return result && result.url === articleUrl ? result.text : null;
}
