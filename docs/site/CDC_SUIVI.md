# Suivi du site ScanLinkPay (à comparer au CDC, `Cahier_des_charges_Site_ScanLinkPay.pdf` (résumé texte : `CDC_RESUME_TEXTE.md`))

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
- [x] Migration `098_site_web.sql` (à exécuter : LinkPay Test puis production) ; `base_test.sql` régénéré
- [x] API publique en lecture seule (`/site/public`, `/site/releases`, `/site/faq`, `/site/fees-preview`, `/site/contact`, `/site/download`), limitée en débit
- [x] Routes super admin `/admin/site/*` : brouillon, aperçu, publication, retour arrière, versions (SHA-256 calculée), FAQ, boîte de réception, journal d'audit, OTP
- [x] Écran `Site web` du portail (6 onglets, maquette §15.5), hors ligne : lecture seule
- [x] Site relié à l'API : liens et versions, boutiques, disponibilités, bandeau, état des services, texte d'accroche, FAQ, simulateur, compteur de téléchargements
- [ ] Témoignages et partenaires, annonces/actualités, pages légales éditables, statistiques de visites : phase 2

## Phases 2 et 3
- [ ] Blog, newsletter, anglais, état détaillé, vidéos

## Contrôles faits le 29/12/2026
- [x] Accueil comparé aux maquettes officielles (ordinateur 1440 px, mobile) : mêmes 12 blocs, même ordre ; billets détourés discrets derrière les écrans
- [x] Lighthouse mobile : accueil 97/97/100/100, Tarifs 99/98/100/100, Télécharger 99/95/100/100 (performance, accessibilité, bonnes pratiques, SEO) ; contrastes et ordre des titres corrigés ensuite
- [x] API publique lue sur la base après migration 098 : `/site/public`, `/site/releases`, `/site/faq`, `/site/fees-preview` répondent
- [ ] Écran Super Admin « Site web » à essayer par le patron (connexion super admin + code de confirmation) ; rien n'a été publié
- [ ] Valeurs de la base à régler avant la mise en ligne : bureau d'échange (« Disponible » tant que son interrupteur est ouvert), prix d'abonnement, essai, règle de commission générale
