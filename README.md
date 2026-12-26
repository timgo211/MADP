# Mon Atlas des Pépites

Atlas personnel des lieux patrimoniaux de France, métropole et outre-mer. Aucun lieu n'est saisi à la main : tout vient de sources ouvertes, par des scripts relançables.

État de l'atlas, pièges connus et suites possibles : [NOTES.md](NOTES.md).

## Installer

Il faut Node 22 ou plus récent.

```sh
npm install
```

## Importer les lieux

```sh
npm run ingest            # tout, dans l'ordre
```

Ou étape par étape :

| Commande | Rôle | Résultat |
| --- | --- | --- |
| `npm run ingest:geo` | Contours des départements et régions, actuelles et anciennes | `data/geo/` |
| `npm run ingest:unesco` | Patrimoine mondial | `data/normalized/unesco.json` |
| `npm run ingest:merimee` | Toutes les notices de monuments historiques | `data/normalized/merimee.json` |
| `npm run ingest:villages`, `ingest:cites` | Plus Beaux Villages, Petites Cités de Caractère | `plus_beaux_villages.json`, `petites_cites.json` |
| `npm run ingest:detours` | Plus Beaux Détours de France (membres selon Wikidata) | `plus_beaux_detours.json` |
| `npm run ingest:art-et-histoire` | Villes et Pays d'art et d'histoire | `art_et_histoire.json` |
| `npm run ingest:sites-classes` | Sites classés ou inscrits | `sites_classes.json` |
| `npm run ingest:museofile` | Musées de France | `museofile.json` |
| `npm run ingest:jardins` | Jardins remarquables | `jardins_remarquables.json` |
| `npm run ingest:illustres` | Maisons des Illustres | `maisons_des_illustres.json` |
| `npm run ingest:architecture` | Architecture contemporaine remarquable | `architecture_contemporaine.json` |
| `npm run ingest:wikidata` | Légendes, mégalithes, mémoire, gastronomie, nature, sélection Mérimée, noms régionaux, photos créditées | `data/normalized/wikidata.json`, `merimee-selection.json`, `wikidata-details.json` |
| `npm run ingest:wikipedia` | Introduction des articles, pour les fiches sans vraie description. Long : Wikipédia limite le débit | `data/normalized/wikipedia.json` |
| `npm run ingest:articles` | Paragraphe suivant des articles, pour les fiches de moins de 150 caractères. Seul, il complète aussi `data/atlas/details/` sans nouvel import | `data/normalized/wikipedia-articles.json` |
| `npm run communes` | Commune de chaque lieu, d'après ses coordonnées. Compris dans `merge` ; seul, il ne demande ni base ni nouvel import | `data/atlas/places.json` |
| `npm run ingest:notoriety` | Nombre de pages Wikimedia de chaque lieu, pour trier par notoriété. À lancer après `merge` | `sitelinks.json`, `data/atlas/places.json` |
| `npm run corrections` | Coquilles des sources, relues à la main dans `data/manual/corrections.json`, et défauts répétés (`scripts/lib/corrections.ts`). Compris dans `merge` ; les fichiers sources ne changent pas | `data/atlas/places.json`, `data/atlas/details/` |
| `npm run positions` | Lieux que leur source plaçait dans la mauvaise commune, listés avec leur position avant et après dans `data/coord-corrections.json` ; les cas laissés en l'état sont dans `data/manual/positions-a-revoir.csv`. Compris dans `merge` | `data/atlas/` |
| `npm run photos` | Photos de Commons trouvées pour des lieux sans image, regardées une à une et listées avec leur crédit dans `data/manual/photos.json`. Ne remplace jamais une photo. Compris dans `merge` | `data/atlas/details/`, `data/atlas/thumbs.json` |
| `npm run thumbs` | Photos des miniatures de la liste. Compris dans `merge` | `data/atlas/thumbs.json` |
| `npm run merge` | Dédoublonnage, départements, régions, base SQLite, puis export du catalogue | `data/atlas.sqlite`, `data/rejects.json`, `data/atlas/` |

- Les téléchargements restent dans `data/raw/`. Pour les refaire : `npm run ingest:unesco -- --refresh`.
- L'import Wikidata peut être interrompu : il reprend où il s'était arrêté. Il est lent, car Wikimedia limite le nombre d'appels.
- Chaque import affiche les lignes lues, insérées, dédupliquées et rejetées. Les lieux hors de tout département sont détaillés dans `data/rejects.json`.
- Relancer la fusion garde l'identifiant des lieux, donc les notes personnelles.

`data/raw/`, `merimee.json` (25 Mo) et la base ne sont pas versionnés. Le catalogue exporté l'est : un clone suffit pour construire le site. Pour recréer la base : `npm run ingest:merimee` puis `npm run merge`.

Avant un import, copier `.env.example` dans `.env` et y mettre une adresse de contact pour Wikimedia. Sans elle, les imports marchent mais sont plus vite limités.

## Lancer

```sh
npm run dev                       # développement, sur le port 5173
npm run build && npm run preview  # version finale, sur le port 4173
```

L'application n'a pas besoin de serveur : elle embarque tout le catalogue (`data/atlas/`).

## Mettre en ligne

Le site est statique. Le workflow `.github/workflows/pages.yml` teste, construit et publie `main` sur GitHub Pages à chaque fusion. Il ne fait rien tant que Pages n'est pas activé : Settings, Pages, Source : « GitHub Actions ». Avec un compte gratuit, GitHub Pages demande un dépôt public.

Le site est ouvert à qui connaît l'adresse. La balise `noindex` de `web/index.html` demande aux moteurs de recherche de l'ignorer. `robots.txt` ne compte que si le site est à la racine d'un domaine, pas dans un sous-dossier comme `/MADP/`.

Ailleurs, par exemple sur Cloudflare Pages : commande `npm run build`, dossier `web/dist`. Aucun secret n'est nécessaire en ligne : `ATLAS_USER_AGENT` ne sert qu'aux imports, lancés à la main.

## Vérifier

```sh
npm test
npm run typecheck
```

## Organisation

```text
data/       fichiers bruts, normalisés et contours
scripts/    ingestion (un script par source) et fusion
server/     schéma SQLite et API, gardée pour une future synchronisation
web/        application
shared/     types, catégories et codes géographiques communs
```

## Variables d'environnement

| Variable | Rôle | Défaut |
| --- | --- | --- |
| `ATLAS_DB` | Chemin de la base SQLite | `data/atlas.sqlite` |
| `VITE_TILES_URL`, `VITE_TILES_ATTRIBUTION` | Fond de carte et sa mention | OpenStreetMap |
| `VITE_OSRM_URL` | Calcul des trajets. Le serveur de démonstration ne convient qu'à un usage personnel | serveur public d'OSRM |
| `BASE_PATH` | Sous-dossier du site, avec les deux barres (`/MADP/`), lu au moment du build | `/` |
| `ATLAS_USER_AGENT` | Nom envoyé aux API Wikimedia, à mettre dans `.env`. Leur règle demande un moyen de contact : `MonAtlasDesPepites/1.0 (contact: xxx@yyy)` | nom générique sans adresse, avec un avertissement |

## Hors ligne

Après une première visite, l'application s'ouvre sans réseau, avec tous les lieux et toutes leurs fiches. Seuls les fonds de carte, le relief et les photos se limitent à ceux déjà vus ; le relief est éteint par défaut (« Mes Pépites »). Statuts, avis, notes, visites, photos (JPEG de 1280 px au plus) et itinéraires sont dans IndexedDB, les réglages dans localStorage, sur l'appareil seulement.

Une nouvelle version se télécharge en arrière-plan, puis une bannière propose de recharger. À chaque version, compléter « Quoi de neuf » dans `web/src/mine/changelog.ts`.

Dans « Mes Pépites », « Exporter » crée un fichier JSON (`user_flags`, `itineraries`, `settings` et `photos` en base64) et « Importer » le relit, sans écraser ce qui est plus récent sur l'appareil ni enlever de photo. Au-delà de 50 Mo, un ZIP est proposé, avec les photos en fichiers. Les sauvegardes des versions 1 et 2 s'importent toujours.

Le mode hors-ligne demande la version finale (`npm run build && npm run preview`) et une adresse en HTTPS, ou `localhost`.

## Sources et licences

La même liste s'affiche dans l'application, au bas de « Mes Pépites » (`web/src/mine/SourcesPage.tsx`).

- Patrimoine mondial : descriptions de l'UNESCO sous CC BY-SA 3.0 IGO, créditées dans chaque fiche. Noms et coordonnées pris dans Wikidata, car le site de l'UNESCO demande une [autorisation écrite](https://whc.unesco.org/en/faq/126) pour republier ses données. Son logo n'est pas utilisé.
- Base Mérimée : ministère de la Culture, Licence Ouverte. L'atlas garde les 3 000 monuments les plus traduits, toutes les notices d'outre-mer, et tous les châteaux et manoirs protégés, avec ou sans article Wikipédia.
- Musées de France (Muséofile) et Petites Cités de Caractère (liste d'août 2023) : Licence Ouverte.
- Jardins remarquables, Maisons des Illustres, Architecture contemporaine remarquable et Base adresse nationale : Licence Ouverte. Plus Beaux Détours : membres d'après Wikidata, CC0.
- Plus Beaux Villages : ODbL. Une base publiée qui les contient doit rester sous ODbL.
- Relief : Terrain Tiles (AWS, projet Tilezen Joerd), chargées en direct seulement si le réglage est allumé. Altitudes de Copernicus EU-DEM, USGS et NOAA.
- Villes d'art et d'histoire, sites classés ou inscrits : catégories de Wikipédia, faute de liste nationale ouverte. Ces deux sources sont incomplètes.
- Wikidata : CC0. Photos : Wikimedia Commons, auteur et licence enregistrés pour chaque photo.
- Fond de carte : © contributeurs OpenStreetMap. Descriptions trop courtes remplacées par l'introduction de Wikipédia, et par le paragraphe suivant si elle est courte, CC BY-SA 4.0.
- Départements et communes : IGN via [france-geojson](https://github.com/gregoiredavid/france-geojson). Collectivités : côtes d'OpenStreetMap (ODbL) via [geo-maps](https://github.com/simonepri/geo-maps), et Natural Earth, domaine public, pour les Terres australes.
