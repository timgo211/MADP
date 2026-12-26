export interface Release {
  /** Jour de mise en ligne, AAAA-MM-JJ. */
  date: string;
  title: string;
  changes: readonly string[];
}

/** Écrit à la main, la plus récente en premier : ce qui change pour qui utilise l'atlas, pas pour le code. */
export const RELEASES: readonly Release[] = [
  {
    date: '2026-12-26',
    title: 'Le relief sur la carte',
    changes: ['Un ombrage léger révèle montagnes, gorges et volcans. À allumer dans Mes Pépites, Apparence.', 'Hors ligne, le relief reste visible là où tu es déjà passé.'],
  },
  {
    date: '2026-12-26',
    title: 'Des lieux au bon endroit',
    changes: ['29 lieux mal placés sur la carte ont retrouvé leur vraie position, parfois à plus de 100 km.'],
  },
  {
    date: '2026-12-26',
    title: 'Plus de 300 photos en plus',
    changes: ['318 lieux sans image ont maintenant une photo de Wikimedia Commons, avec son auteur et sa licence.'],
  },
  {
    date: '2026-12-26',
    title: 'Des fiches moins courtes',
    changes: [
      'Plus de 2 300 fiches qui tenaient en une phrase ont maintenant un vrai paragraphe, tiré de Wikipédia.',
      'Plus de 1 200 fiches relues : fautes de frappe, accents et apostrophes perdus.',
    ],
  },
  {
    date: '2026-12-26',
    title: 'Tes visites, plus complètes',
    changes: [
      'Un lieu « Visité » garde sa date, les personnes avec qui tu y étais et jusqu\'à trois photos à toi.',
      'Les filtres retrouvent les lieux visités avec quelqu\'un, une année ou un mois donné.',
      'La sauvegarde contient aussi tes photos. Au-delà de 50 Mo, elle peut se faire en ZIP.',
    ],
  },
  {
    date: '2026-12-26',
    title: 'Autour de moi et sur la route',
    changes: [
      '« Autour de moi » montre, sur la carte et en liste, les lieux à 10, 25 ou 50 km, du plus proche au plus loin.',
      'Chaque itinéraire propose les pépites à 5, 15 ou 30 km de sa route.',
      'Dix badges à débloquer dans les statistiques, avec ta progression.',
    ],
  },
  {
    date: '2026-12-26',
    title: 'Les lieux en liste',
    changes: [
      'Le bouton « Liste » de la carte montre les lieux des filtres, avec photo, statut et note.',
      'Tri par notoriété, nom, visites, note ou ajout récent.',
    ],
  },
  {
    date: '2026-12-26',
    title: 'Plus confortable en route',
    changes: [
      '« Y aller » ouvre un lieu dans Plans, Google Maps ou Waze, et retient ton choix.',
      'Mode sombre, selon le téléphone ou à ton goût, carte comprise.',
      'La recherche fouille aussi les descriptions, les communes et les départements.',
      'Un lieu au hasard à 10, 25 ou 50 km, dans les filtres.',
      'Un itinéraire daté peut rejoindre ton agenda.',
      'Un rappel de sauvegarde tous les 14 jours si tu as modifié quelque chose. La sauvegarde garde aussi tes réglages.',
      'Un message prévient quand une nouvelle version est prête.',
    ],
  },
  {
    date: '2026-12-26',
    title: "L'outre-mer et de nouveaux labels",
    changes: [
      "248 lieux d'outre-mer de plus : l'atlas en compte 18 845.",
      'Jardins remarquables, Maisons des Illustres, architecture contemporaine et Plus Beaux Détours.',
    ],
  },
  {
    date: '2026-12-25',
    title: "L'atlas est en ligne",
    changes: [
      'La carte, les fiches, les filtres et les itinéraires, même hors ligne.',
      'Tous les châteaux et manoirs protégés.',
      'La page « Sources et licences ».',
    ],
  },
];
