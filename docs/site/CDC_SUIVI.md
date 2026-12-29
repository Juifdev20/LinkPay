# Suivi du site ScanLinkPay (à comparer au CDC, `CDC_Site_ScanLinkPay.md`)

Légende : [x] fait · [ ] reste. Mis à jour à chaque lot poussé sur `site_scanlinkpay`.

## Lot A — fondations et accueil
- [x] Projet `linkpay-site` (Astro + React + Tailwind, Poppins, charte, clair/sombre)
- [x] Accueil : 12 blocs du §15.2, version ordinateur et mobile (billets en fond, badges « Bientôt », onglets, FAQ)
- [x] Barre fixe, menu burger, bouton Télécharger, pied de page, bandeau d'information, service worker

## Lot B — téléchargement, tarifs, contenu
- [x] Télécharger (3 onglets, badges « Bientôt », APK/.exe, détection d'appareil, bloc iPhone/Mac)
- [x] Tarifs + simulateur de frais (appelle `/site/fees-preview` ; estimation de secours tant que l'API n'existe pas : lot C)
- [x] Pages : Fonctionnalités (8 familles), Particuliers, Commerçants, Entreprises, Secteurs (2), Sécurité, Carte, Partenaires/API, Aide/FAQ (recherche), État des services, À propos, Contact + démo (hors ligne : message gardé), Conditions et Mentions légales (en attente des textes validés), 404
- [ ] À fournir : textes légaux validés, contacts, liens de téléchargement, URL de l'application (CDC §13)

## Lot C — API publique et Super Admin « Site web » (§14)
- [ ] Migration 098 + API publique + routes super admin + écran SiteWeb

## Phases 2 et 3
- [ ] Blog, newsletter, anglais, état détaillé, vidéos
