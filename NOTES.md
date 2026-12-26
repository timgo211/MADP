# Notes de reprise

État au 26 décembre 2026. Les commandes, les variables et les sources sont dans le [README](README.md) ; ici, ce qu'il faut savoir pour reprendre le projet.

## Où en est l'atlas

En ligne : https://timgo211.github.io/MADP/, sans indexation par les moteurs de recherche.

- **18 845 lieux**, métropole et outre-mer, en 16 catégories (un lieu peut en avoir plusieurs). Plafond fixé : 22 000, pour garder la carte fluide sur téléphone.
- 14 691 lieux ont une photo. 443 n'ont pas de commune, 1 534 ont une description de moins de 150 caractères : les sources n'ont rien de mieux.
- Carte, relief en option, liste, filtres, recherche dans les fiches, « Autour de moi », itinéraires avec pépites sur la route, agenda, notes, visites, compagnons, photos personnelles, statistiques et badges, mode sombre, hors ligne.
- Tout ce qui est personnel reste dans le navigateur du téléphone. **« Exporter » dans « Mes Pépites » est la seule sauvegarde** : effacer les données du site efface aussi les notes.

## Refaire les gestes courants

| Geste | Commande |
| --- | --- |
| Vérifier avant une PR | `npm test && npm run typecheck && npm run build` |
| Publier | Fusionner dans `main` : la publication est automatique |
| Tout réimporter | `npm run ingest` (plusieurs heures, Wikimedia limite le débit) |
| Rafraîchir une source | `npm run ingest:<source> -- --refresh`, puis `npm run ingest:merimee` si `data/normalized/merimee.json` manque, puis `npm run merge` et `npm run ingest:notoriety` |
| Corriger une coquille | Compléter `data/manual/corrections.json`, puis `npm run corrections` |
| Ajouter une photo de Commons | Compléter `data/manual/photos.json`, puis `npm run photos` |

À chaque version visible, compléter « Quoi de neuf » (`web/src/mine/changelog.ts`). Une nouvelle source s'ajoute aussi à la page « Sources et licences » (`web/src/mine/SourcesPage.tsx`).

## Règles à garder

- Ne jamais perdre une note : l'identifiant d'un lieu ne change pas, un import n'écrase pas plus récent et n'enlève pas de photo.
- L'export et l'import couvrent tout le personnel, réglages compris. `web/src/mine/transfer.test.ts` vérifie l'aller-retour : le compléter avec tout nouveau réglage.
- Les corrections à la main vont dans `data/manual/`, jamais dans les fichiers sources.
- Un label s'ajoute aux catégories d'un lieu, il n'en remplace aucune.

## Pièges connus

- **Publication** : si elle échoue sur « No artifacts named github-pages », ne pas relancer le même passage. Lancer « Mise en ligne » à neuf depuis l'onglet Actions, sur `main`.
- **Adresse du site** : les notes sont liées à `timgo211.github.io`. Changer de domaine, ou passer à une APK, demande un export puis un import.
- **Aperçu** : GitHub Pages ne montre que `main`. Une PR ne se teste sur téléphone qu'après sa fusion, ou sur un autre hébergeur.
- **Relief** : les noms de villes sont dans les images d'OpenStreetMap, donc sous l'ombrage. Un fond de carte vectoriel réglerait ce point.

## En suspens

Rien n'est commencé.

1. **Synchronisation entre appareils.** Il faut un compte, une base en ligne et une règle quand deux appareils ont changé la même note (aujourd'hui, à l'import, la plus récente gagne). `server/` a déjà les tables des notes et des itinéraires (d'avant les visites et les photos), mais son API ne sert que le catalogue. En attendant, l'export et l'import font le transfert.
2. **APK Android (Capacitor).** Le site s'installe déjà depuis Chrome (« Ajouter à l'écran d'accueil »). Une APK aurait son propre stockage, donc un import au premier lancement.
3. **Ouverture publique.** À régler avant :
   - le fond d'OpenStreetMap et le calcul de trajets d'OSRM sont des serveurs partagés, pour un usage léger : prendre un fournisseur (`VITE_TILES_URL`, `VITE_OSRM_URL`) ;
   - la liste des Plus Beaux Villages est sous ODbL : la base publiée doit le rester ;
   - relire les conditions de l'UNESCO, puis enlever `noindex` de `web/index.html` et les contrôles qui l'exigent dans `.github/workflows/`.

Données laissées en l'état :

- `data/manual/positions-a-revoir.csv` : 39 positions douteuses, dont 23 sans solution, 14 à garder et 2 corrections refusées.
- 408 photos possibles de Commons écartées de l'import : 76 au mauvais sujet, 332 incertaines.
- Villes d'art et d'histoire, et sites classés : listes incomplètes, tirées de Wikipédia. Petites Cités de Caractère : liste d'août 2023.
- La Guadeloupe, la Martinique et La Réunion n'ont pas eu la passe fine faite pour les autres territoires.
