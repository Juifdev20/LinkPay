/**
 * Contenu des pages de présentation (CDC §4 et §5). Texte de départ : il devient modifiable depuis le portail
 * Super Admin (CDC §14.2, lot C). Les fonctions pas encore ouvertes portent « soon: true » (jamais annoncées comme disponibles).
 */
export interface Family {
  slug: string;
  icon: string;
  title: string;
  tagline: string;
  intro: string;
  points: { t: string; d: string; soon?: boolean }[];
  audience: string;
}

export const FAMILIES: Family[] = [
  {
    slug: 'portefeuille', icon: 'wallet', title: 'Portefeuille', audience: 'Particuliers, commerçants, entreprises',
    tagline: 'Deux monnaies, un seul compte.',
    intro: "Un portefeuille en francs congolais et un en dollars américains, séparés, avec votre numéro ScanLinkPay personnel. Rien n'est jamais converti ni mélangé à votre insu.",
    points: [
      { t: 'CDF et USD séparés', d: 'Chaque opération se fait dans la devise choisie. Vos deux soldes restent distincts.' },
      { t: 'Numéro ScanLinkPay', d: 'Un numéro unique pour recevoir de l’argent sans rien demander d’autre.' },
      { t: 'Recharger par Mobile Money', d: 'M-Pesa, Orange, Airtel et Africell.' },
      { t: 'Recharger par carte bancaire', d: 'Visa, Mastercard, Amex et Diners.', soon: true },
      { t: 'Retirer vers Mobile Money ou une banque', d: 'Le retrait Mobile Money est automatique sous réserve d’activation du service ; le retrait bancaire est traité par un administrateur.' },
      { t: 'Historique et notifications', d: 'Chaque mouvement est tracé et notifié. Recherche, mode clair et sombre.' },
      { t: 'Bureau d’échange CDF ↔ USD', d: 'Changer vos monnaies depuis l’application.', soon: true },
    ],
  },
  {
    slug: 'paiements', icon: 'qr', title: 'Paiements', audience: 'Particuliers, commerçants',
    tagline: 'Un scan, votre PIN, c’est payé.',
    intro: "Payer, encaisser et envoyer de l'argent en quelques secondes, avec une confirmation claire à chaque étape.",
    points: [
      { t: 'Payer en scannant un QR', d: 'Le montant s’affiche, vous confirmez avec votre PIN.' },
      { t: 'Payer par numéro ou par lien', d: 'Un numéro ScanLinkPay ou un lien de facture suffisent.' },
      { t: 'Envoyer et recevoir', d: 'Entre utilisateurs, par numéro ou par QR.' },
      { t: 'QR statique et dynamique', d: 'Un QR fixe pour votre comptoir, ou un QR par vente.' },
      { t: 'Demandes de paiement', d: 'Par lien et par QR, avec suivi du statut.' },
      { t: 'Commission au choix', d: 'Payée par le commerçant, par le client ou partagée, affichée avant de payer.' },
      { t: 'Règlements et remboursements', d: 'Suivi des règlements, remboursements simples et tracés.' },
    ],
  },
  {
    slug: 'caisse-pos', icon: 'receipt', title: 'Caisse POS', audience: 'Vendeurs, caissiers, gérants',
    tagline: 'Une caisse rapide, même sans réseau.',
    intro: "La caisse enregistreuse de ScanLinkPay encaisse en espèces ou par QR, imprime les tickets et continue de vendre quand le réseau tombe.",
    points: [
      { t: 'Tickets avec TVA', d: 'Mise en attente, annulation de ligne autorisée par PIN.' },
      { t: 'Paiement mixte', d: 'Espèces et QR ScanLinkPay sur le même ticket, monnaie calculée.' },
      { t: 'Tickets et factures', d: 'Ticket thermique numéroté ; facture A4 avec garantie et IMEI pour l’électronique.' },
      { t: 'Codes-barres', d: 'Par la caméra du téléphone ou un lecteur USB, avec bip et voix.' },
      { t: 'Impression directe', d: 'Sur les imprimantes de caisse, depuis l’application Windows.' },
      { t: 'Hors ligne', d: 'Les ventes en espèces sont gardées sur l’appareil et envoyées toutes seules au retour du réseau.' },
    ],
  },
  {
    slug: 'stock', icon: 'package', title: 'Stock et inventaire', audience: 'Magasiniers, gérants, patrons',
    tagline: 'Savoir ce qu’il y a en rayon, et ce qui manque.',
    intro: "Un stock à jour à chaque vente, des alertes avant la rupture et un inventaire physique par rayon, avec rapport de démarque.",
    points: [
      { t: 'Catégories et codes-barres', d: 'Chaque article est classé et scannable.' },
      { t: 'Seuils d’alerte', d: 'Une notification quand un article passe sous son seuil.' },
      { t: 'Inventaire par rayon', d: 'Comptage physique, écarts et rapport de démarque.' },
      { t: 'Demandes d’achat et fournisseurs', d: 'Réapprovisionnez et suivez vos fournisseurs.' },
      { t: 'Prix d’achat et marge', d: 'Visibles du patron et du gérant seulement.' },
      { t: 'Réseau de fournisseurs', d: 'Espace fournisseur et commandes entre entreprises.' },
    ],
  },
  {
    slug: 'caisse-de-station', icon: 'clock', title: 'Caisse de station', audience: 'Vendeurs, gérants, patrons',
    tagline: 'Chaque journée se ferme, chaque écart se voit.',
    intro: "La clôture quotidienne de la caisse, avec comptage, écart, verrouillage de la journée et archives prêtes à imprimer.",
    points: [
      { t: 'Clôture quotidienne', d: 'Comptage des espèces et calcul de l’écart.' },
      { t: 'Journée verrouillée', d: 'Après clôture, plus de nouvelle opération. Déverrouillage d’urgence par code personnel, avec motif tracé.' },
      { t: 'Règle de la veille', d: 'Impossible d’opérer aujourd’hui tant que la veille n’est pas clôturée.' },
      { t: 'Dépenses validées', d: 'Les dépenses du vendeur sont validées par le gérant ou le patron, avec notification.' },
      { t: 'Livre de caisse mensuel', d: 'Rapports signés en PDF.' },
      { t: 'Classeurs annuels', d: 'Archives imprimables, par année.' },
    ],
  },
  {
    slug: 'rapports', icon: 'chart', title: 'Rapports', audience: 'Patrons, gérants, comptables',
    tagline: 'Des chiffres clairs, du jour à l’année.',
    intro: "Des rapports lisibles pour décider : ventes, marges, vendeurs et trésorerie, par jour, semaine, mois et année.",
    points: [
      { t: 'Statistiques de ventes', d: 'Jour, semaine, mois, année.' },
      { t: 'Rapport par vendeur', d: 'Qui a vendu quoi, et pour combien.' },
      { t: 'Marges', d: 'Prix d’achat et marge visibles du patron et du gérant.' },
      { t: 'Trésorerie', d: 'Protégée par mot de passe : collecté, dépensé, espèces réelles.' },
      { t: 'Journal d’audit', d: 'Qui a fait quoi, et quand.' },
    ],
  },
  {
    slug: 'equipe', icon: 'users', title: 'Équipe et rôles', audience: 'Patrons, gérants',
    tagline: 'Chacun voit seulement ce qui le concerne.',
    intro: "Créez les comptes de votre personnel et donnez à chacun un rôle : les écrans sont filtrés et les droits contrôlés côté serveur.",
    points: [
      { t: 'Comptes du personnel', d: 'Création avec mot de passe temporaire et fiche imprimable.' },
      { t: 'Rôles', d: 'Patron, gérant, magasinier, comptable, vendeur.' },
      { t: 'Accès retirés ou rétablis', d: 'En un geste, sans perdre l’historique.' },
      { t: 'Multi-stations', d: 'Un sélecteur de station et un numéro ScanLinkPay pour l’entreprise.' },
      { t: 'Portefeuille personnel', d: 'Chaque employé reçoit et retire son salaire.' },
      { t: 'Abonnement unique', d: 'Tout inclus, payé depuis le portefeuille, avec essai gratuit.' },
    ],
  },
  {
    slug: 'carte', icon: 'card', title: 'Carte ScanLinkPay', audience: 'Particuliers, commerçants',
    tagline: 'Votre QR sur une carte.',
    intro: "Une carte physique avec votre QR : présentez-la, le commerçant la scanne, vous confirmez avec votre PIN.",
    points: [
      { t: 'Payer avec la carte', d: 'Le commerçant scanne, vous confirmez avec votre PIN.' },
      { t: 'Une carte par portefeuille', d: 'Votre carte est liée à votre compte.' },
      { t: 'Sécurité', d: 'Blocage immédiat en cas de perte.' },
      { t: 'Chez le commerçant', d: 'Encaissement par carte, confirmé par le PIN du client.' },
    ],
  },
];

export const FAMILY_BY_SLUG = Object.fromEntries(FAMILIES.map((f) => [f.slug, f]));

export const SECTORS = [
  { slug: 'supermarche-alimentation', icon: 'store', title: 'Supermarché et alimentation', tagline: 'Une caisse rapide pour le quotidien.', points: ['Caisse rapide et ticket thermique numéroté', 'Gestion par rayons et codes-barres', 'Inventaire physique et alertes de stock', 'Paiement mixte espèces + QR'], note: 'Secteur couvert par les tests ; validation sur compte réel en cours avant mise en avant.' },
  { slug: 'electronique', icon: 'smartphone', title: 'Électronique', tagline: 'Des ventes traçables, de l’IMEI à la garantie.', points: ['Ventes avec IMEI et numéro de série', 'Garantie imprimée sur la facture', 'Facture A4 professionnelle', 'Testé sur le terrain (station de Kasindi)'], note: '' },
];

export const SECURITY = [
  ['lock', 'Code d’accès à 6 chiffres', 'Verrouillage au lancement et après inactivité (1, 3, 5 ou 15 minutes). Cinq essais, puis blocage de 15 minutes. Biométrie en raccourci sur les téléphones compatibles.'],
  ['shield', 'PIN de transaction', 'Chaque paiement et chaque sortie d’argent est confirmé par votre PIN.'],
  ['clock', 'Pause de 24 heures', 'Après un changement de mot de passe, de PIN, de téléphone ou d’e-mail, aucun argent ne sort pendant 24 heures.'],
  ['book', 'Grand livre en double entrée', 'Un solde est la somme des écritures. Il n’est jamais modifié à la main.'],
  ['finger', 'Android vérifié', 'Intégrité de l’appareil contrôlée, captures d’écran noires, une session par appareil.'],
  ['file', 'Moteur de risque', 'Les opérations inhabituelles sont vérifiées avant d’aboutir.'],
  ['wifioff', 'Hors ligne sans danger', 'Aucun mouvement d’argent sans le serveur : seules les ventes en espèces se gardent sur l’appareil.'],
  ['user', 'Votre compte, votre décision', 'Suppression de compte encadrée : refusée s’il reste de l’argent.'],
] as [string, string, string][];

export const FAQ_BY_PROFILE: { profile: string; items: { q: string; a: string }[] }[] = [
  { profile: 'Particulier', items: [
    { q: 'Mes francs et mes dollars sont-ils mélangés ?', a: 'Jamais. Vous avez un portefeuille en CDF et un en USD, séparés.' },
    { q: 'Comment recharger mon portefeuille ?', a: 'Par Mobile Money : M-Pesa, Orange, Airtel ou Africell. Le paiement par carte bancaire arrive bientôt.' },
    { q: 'Comment retirer mon argent ?', a: 'Vers votre Mobile Money (automatique sous réserve d’activation du service) ou vers une banque, traité par un administrateur.' },
    { q: 'Pourquoi mon argent ne sort-il pas juste après avoir changé mon code ?', a: 'Pour votre sécurité : après un changement de mot de passe, de PIN, de téléphone ou d’e-mail, les sorties d’argent sont en pause pendant 24 heures.' },
  ] },
  { profile: 'Commerçant', items: [
    { q: 'Comment encaisser mes clients ?', a: 'Avec un QR statique ou dynamique, un lien de paiement ou la carte ScanLinkPay du client, confirmée par son PIN.' },
    { q: 'Qui paie la commission ?', a: 'Vous choisissez : le commerçant, le client, ou partagée. Elle est affichée avant le paiement.' },
    { q: 'Puis-je donner accès à mes caissiers ?', a: 'Oui, vous invitez des caissiers qui n’ont accès qu’à l’encaissement.' },
  ] },
  { profile: 'Entreprise', items: [
    { q: 'La caisse marche-t-elle sans internet ?', a: 'Oui pour les ventes en espèces : elles se synchronisent toutes seules au retour du réseau. Tout mouvement d’argent ScanLinkPay demande le réseau.' },
    { q: 'Combien coûte l’abonnement ?', a: 'Un seul abonnement tout inclus, payé depuis le portefeuille, avec un essai gratuit. Le prix est affiché sur la page Tarifs.' },
    { q: 'Peut-on gérer plusieurs stations ?', a: 'Oui, avec un sélecteur de station, des rôles et une caisse de station par site.' },
    { q: 'Que se passe-t-il si une caisse n’est pas clôturée ?', a: 'La veille doit être clôturée avant de continuer : l’application refuse toute opération du jour tant que ce n’est pas fait.' },
  ] },
  { profile: 'Installation', items: [
    { q: 'Sur quels appareils puis-je l’utiliser ?', a: 'Sur Android, sur Windows et dans le navigateur (aussi sur iPhone et Mac en l’installant depuis Safari).' },
    { q: 'Comment installer l’APK ?', a: 'Téléchargez le fichier, ouvrez-le et autorisez l’installation depuis cette source si Android le demande, puis lancez ScanLinkPay.' },
    { q: 'Windows affiche un avertissement', a: 'Cliquez sur « Informations complémentaires », puis « Exécuter quand même ».' },
  ] },
];
