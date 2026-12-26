import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from '../ui/button.tsx';

interface Link {
  label: string;
  url: string;
}
interface Source {
  name: string;
  url: string;
  use: string;
  licenses: readonly Link[];
}

const LICENSES = {
  cc0: { label: 'CC0', url: 'https://creativecommons.org/publicdomain/zero/1.0/deed.fr' },
  wikipedia: { label: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr' },
  unesco: { label: 'CC BY-SA 3.0 IGO', url: 'https://creativecommons.org/licenses/by-sa/3.0/igo/deed.fr' },
  odbl: { label: 'ODbL 1.0', url: 'https://opendatacommons.org/licenses/odbl/1-0/' },
  open: { label: 'Licence Ouverte 2.0 (Etalab)', url: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/' },
} as const satisfies Record<string, Link>;

/** La source et la licence de ce qui est vraiment importé : à tenir à jour avec scripts/ingest. */
const SECTIONS: readonly { title: string; sources: readonly Source[] }[] = [
  {
    title: 'Les lieux',
    sources: [
      {
        name: 'Patrimoine mondial',
        url: 'https://whc.unesco.org/fr/list/',
        use: "Descriptions © UNESCO, sous CC BY-SA 3.0 IGO. Noms et coordonnées pris dans Wikidata, sous CC0. L'atlas n'est ni affilié à l'UNESCO ni approuvé par elle.",
        licenses: [LICENSES.unesco, LICENSES.cc0],
      },
      {
        name: 'Base Mérimée',
        url: 'https://www.data.gouv.fr/datasets/immeubles-proteges-au-titre-des-monuments-historiques-2',
        use: 'Monuments historiques. Ministère de la Culture.',
        licenses: [LICENSES.open],
      },
      {
        name: 'Musées de France (Muséofile)',
        url: 'https://www.data.gouv.fr/datasets/musees-de-france-base-museofile',
        use: 'Ministère de la Culture.',
        licenses: [LICENSES.open],
      },
      {
        name: 'Jardins remarquables',
        url: 'https://www.data.gouv.fr/datasets/liste-des-jardins-remarquables',
        use: 'Liste et descriptions du label. Ministère de la Culture.',
        licenses: [LICENSES.open],
      },
      {
        name: 'Maisons des Illustres',
        url: 'https://www.data.gouv.fr/datasets/liste-des-maisons-des-illustres',
        use: 'Liste et descriptions du label. Ministère de la Culture.',
        licenses: [LICENSES.open],
      },
      {
        name: 'Architecture contemporaine remarquable',
        url: 'https://www.data.gouv.fr/datasets/liste-des-edifices-labellises-architecture-contemporaine-remarquable-acr',
        use: 'Liste et descriptions du label, qui a remplacé « Patrimoine du XXe siècle » en 2016. Ministère de la Culture.',
        licenses: [LICENSES.open],
      },
      {
        name: 'Base adresse nationale',
        url: 'https://adresse.data.gouv.fr/',
        use: "Position de quelques édifices contemporains dont la notice n'a pas de coordonnées justes.",
        licenses: [LICENSES.open],
      },
      {
        name: 'Les Plus Beaux Villages de France',
        url: 'https://www.data.gouv.fr/datasets/les-plus-beaux-villages-de-france-183-communes-labellisees-geolocalisees',
        use: 'Liste des villages publiée par Seavien sur data.gouv.fr. Une base publiée qui la reprend doit rester sous la même licence.',
        licenses: [LICENSES.odbl],
      },
      {
        name: 'Petites Cités de Caractère',
        url: 'https://www.data.gouv.fr/datasets/petites-cites-de-caractere-de-france-aout-2023',
        use: "Liste d'août 2023 publiée par Makina Corpus sur data.gouv.fr.",
        licenses: [LICENSES.open],
      },
      {
        name: 'Les Plus Beaux Détours de France',
        url: 'https://www.wikidata.org/wiki/Q3234783',
        use: "Communes membres de l'association d'après Wikidata, rangées dans les villages remarquables. La liste peut différer de celle de l'année en cours.",
        licenses: [LICENSES.cc0],
      },
      {
        name: "Villes et Pays d'art et d'histoire",
        url: 'https://fr.wikipedia.org/wiki/Villes_et_Pays_d%27art_et_d%27histoire',
        use: "Liste tirée des catégories de Wikipédia, coordonnées de Wikidata. Elle est incomplète, faute de liste nationale ouverte.",
        licenses: [LICENSES.wikipedia, LICENSES.cc0],
      },
      {
        name: 'Sites classés ou inscrits',
        url: 'https://fr.wikipedia.org/wiki/Site_class%C3%A9_ou_inscrit_(France)',
        use: "Liste tirée des catégories de Wikipédia, coordonnées de Wikidata. Elle est incomplète, faute de fichier national.",
        licenses: [LICENSES.wikipedia, LICENSES.cc0],
      },
      {
        name: 'Wikidata',
        url: 'https://www.wikidata.org',
        use: "Lieux de légende, de mémoire, de gastronomie et de nature, outre-mer, noms régionaux et coordonnées. Courte description des lieux sans article Wikipédia.",
        licenses: [LICENSES.cc0],
      },
    ],
  },
  {
    title: 'Textes et photos',
    sources: [
      {
        name: 'Wikipédia en français',
        url: 'https://fr.wikipedia.org',
        use: "Introduction de l'article, parfois raccourcie, et paragraphe suivant si elle est courte, quand la description d'origine est trop courte. Les auteurs sont dans l'historique de l'article, dont le lien figure au bas de la fiche.",
        licenses: [LICENSES.wikipedia],
      },
      {
        name: 'Wikimedia Commons',
        url: 'https://commons.wikimedia.org',
        use: "Chaque photo a sa propre licence. Elle est indiquée sous la photo, avec le nom de l'auteur. 318 photos ont été cherchées et vérifiées à la main pour des lieux qui n'en avaient pas.",
        licenses: [],
      },
    ],
  },
  {
    title: 'Cartes et trajets',
    sources: [
      {
        name: 'OpenStreetMap',
        url: 'https://www.openstreetmap.org/copyright',
        use: "© contributeurs OpenStreetMap. Fond de carte, côtes des collectivités d'outre-mer (par geo-maps) et réseau routier des itinéraires, calculés par OSRM.",
        licenses: [LICENSES.odbl],
      },
      {
        name: 'Terrain Tiles (AWS, projet Tilezen Joerd)',
        url: 'https://registry.opendata.aws/terrain-tiles/',
        use: "Relief de la carte, quand il est allumé. Métropole : produit avec des données et informations Copernicus financées par l'Union européenne, couches EU-DEM. Outre-mer : SRTM et GMTED2010, avec l'aimable autorisation de l'U.S. Geological Survey, et ETOPO1, U.S. National Oceanic and Atmospheric Administration.",
        licenses: [{ label: 'Crédits demandés', url: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md' }],
      },
      {
        name: 'IGN, Admin Express',
        url: 'https://github.com/gregoiredavid/france-geojson',
        use: "Contours des départements, des régions et des communes, édition 2018, par france-geojson. La commune d'un lieu est déduite de ses coordonnées.",
        licenses: [{ label: 'Licence Ouverte', url: LICENSES.open.url }],
      },
      {
        name: 'Natural Earth',
        url: 'https://www.naturalearthdata.com/about/terms-of-use/',
        use: 'Contours des Terres australes et limite entre Saint-Martin et Sint Maarten.',
        licenses: [{ label: 'Domaine public', url: 'https://www.naturalearthdata.com/about/terms-of-use/' }],
      },
    ],
  },
];

const linkClass = 'underline decoration-ochre underline-offset-3 focus-visible:outline-2 focus-visible:outline-ochre';

export function SourcesPage({ onBack }: { onBack: () => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  // Le lien est en bas de « Mes Pépites » : on remonte au début de la page.
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    title.current?.parentElement?.scrollIntoView();
  }, []);
  return (
    <div className="space-y-6 px-5 py-5">
      <Button size="sm" onClick={onBack}><ArrowLeft aria-hidden />Mes Pépites</Button>
      <h2 ref={title} tabIndex={-1} className="font-serif text-2xl outline-none">Sources et licences</h2>
      <p className="text-[15px] text-ink/75">Tout ce que montre l'atlas vient de sources ouvertes. Merci à celles et ceux qui les tiennent à jour.</p>
      {SECTIONS.map(({ title: section, sources }) => (
        <section key={section}>
          <h3 className="font-serif text-lg">{section}</h3>
          <ul className="mt-2 divide-y divide-ink/12 border-y border-ink/12">
            {sources.map(({ name, url, use, licenses }) => (
              <li key={name} className="space-y-1 py-3 text-sm">
                <a href={url} target="_blank" rel="noreferrer" className={`text-[15px] font-medium ${linkClass}`}>{name}</a>
                <p className="text-ink/75">{use}</p>
                {licenses.length > 0 && (
                  <p>
                    {licenses.length > 1 ? 'Licences : ' : 'Licence : '}
                    {licenses.map((license, index) => (
                      <span key={license.label}>
                        {index > 0 && ', '}
                        <a href={license.url} target="_blank" rel="noreferrer" className={linkClass}>{license.label}</a>
                      </span>
                    ))}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
