# Mon Atlas des Pépites

Atlas personnel des lieux patrimoniaux de France, métropole et outre-mer. Aucun lieu n'est saisi à la main : tout vient de sources ouvertes, par des scripts relançables.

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
| `npm run ingest:art-et-histoire` | Villes et Pays d'art et d'histoire | `art_et_histoire.json` |
| `npm run ingest:sites-classes` | Sites classés ou inscrits | `sites_classes.json` |
| `npm run ingest:museofile` | Musées de France | `museofile.json` |
| `npm run ingest:wikidata` | Légendes, mégalithes, mémoire, gastronomie, nature, sélection Mérimée, noms régionaux, photos créditées | `data/normalized/wikidata.json`, `merimee-selection.json`, `wikidata-details.json` |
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

Le site est statique. Sur Cloudflare Pages, relié au dépôt GitHub :

| Réglage | Valeur |
| --- | --- |
| Branche de production | `main` |
| Commande de build | `npm run build` |
| Dossier de sortie | `web/dist` |

Chaque fusion dans `main` publie une nouvelle version. Aucun secret n'est nécessaire en ligne : `ATLAS_USER_AGENT` ne sert qu'aux imports, lancés à la main. Le site est public pour qui a l'adresse ; `web/public/_headers` demande aux moteurs de recherche de l'ignorer.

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
| `ATLAS_USER_AGENT` | Nom envoyé aux API Wikimedia, à mettre dans `.env`. Leur règle demande un moyen de contact : `MonAtlasDesPepites/1.0 (contact: xxx@yyy)` | nom générique sans adresse, avec un avertissement |

## Hors ligne

Après une première visite, l'application s'ouvre sans réseau, avec tous les lieux et toutes leurs fiches. Seuls les fonds de carte et les photos se limitent à ceux déjà vus. Statuts, avis, notes et itinéraires sont dans IndexedDB, sur l'appareil seulement.

Dans « Mes Pépites », « Exporter » crée un fichier JSON (`user_flags` et `itineraries`) et « Importer » le relit, sans écraser ce qui est plus récent sur l'appareil.

Le mode hors-ligne demande la version finale (`npm run build && npm run preview`) et une adresse en HTTPS, ou `localhost`.

## Sources et licences

- Patrimoine mondial : UNESCO, conditions d'usage à revoir avant toute publication.
- Base Mérimée : ministère de la Culture, Licence Ouverte.
- Musées de France (Muséofile) et Petites Cités de Caractère (liste d'août 2023) : Licence Ouverte.
- Plus Beaux Villages : ODbL. Une base publiée qui les contient doit rester sous ODbL.
- Villes d'art et d'histoire, sites classés ou inscrits : catégories de Wikipédia, faute de liste nationale ouverte. Ces deux sources sont incomplètes.
- Wikidata : CC0. Photos : Wikimedia Commons, auteur et licence enregistrés pour chaque photo.
- Fond de carte : © contributeurs OpenStreetMap. Descriptions complétées par Wikipédia, CC BY-SA 4.0.
- Départements : IGN via [france-geojson](https://github.com/gregoiredavid/france-geojson). Collectivités : Natural Earth, domaine public.
