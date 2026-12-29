import type { QA } from '../components/Islands';

/** Questions fréquentes (copie de secours ; la FAQ complète sera éditée depuis le portail Super Admin, CDC §14.2). */
export const HOME_FAQ: QA[] = [
  { q: 'Mes francs et mes dollars sont-ils mélangés ?', a: 'Jamais. Vous avez un portefeuille en CDF et un en USD, séparés. Tout se fait dans la devise choisie.' },
  { q: 'La caisse marche-t-elle sans internet ?', a: "Oui pour les ventes en espèces : la caisse garde la file des ventes et se synchronise toute seule au retour du réseau. Tout mouvement d'argent par ScanLinkPay demande le réseau." },
  { q: "Sur quels appareils puis-je l'utiliser ?", a: "Sur téléphone Android, sur ordinateur Windows et dans le navigateur (aussi sur iPhone et Mac, en l'installant depuis Safari)." },
  { q: 'Y a-t-il des frais ?', a: "Ils sont affichés avant chaque opération. Voir la page Tarifs." },
];
