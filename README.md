# My Event by BELANIM.FR

Application web (installable sur iPhone) pour que les clients de BELANIM.FR préparent leur événement avec leur DJ.

- **Client** : connexion par e-mail + code à 6 chiffres, puis code d'accès de l'événement. Fiche en 5 rubriques (Mon événement, Logistique, Animations & matériel, Déroulé, Musique), échanges, documents, QR code invités.
- **DJ** : création d'événements (codes client et QR invités uniques générés automatiquement), validation et verrouillage des champs, devis signé = matériel verrouillé, demandes de modification, demandes des invités en direct.

## Technique
- Site statique (HTML / CSS / JavaScript), hébergé sur Netlify, aucune étape de compilation.
- Base de données, comptes et temps réel : Supabase (`supabase/01_schema.sql`, puis `04_spotify.sql` `05_spotify_playlist.sql`, `06_paiements.sql` et `07_demandes_gratuites.sql`).
- Recherche de titres : fonction Netlify `netlify/functions/recherche.mjs` (Spotify si `SPOTIFY_CLIENT_ID` et `SPOTIFY_CLIENT_SECRET` sont réglés dans Netlify, sinon Deezer en secours).
- Playlist automatique : fonctions `spotify.mjs` et `spotify-retour.mjs` (le DJ connecte son compte Spotify une fois depuis l'espace DJ ; chaque titre accepté s'ajoute à la playlist privée de la soirée, créée au premier ajout).
- Demandes payantes : fonction `paiement.mjs` (Stripe, carte réservée puis débitée à l'acceptation). Variables Netlify : `STRIPE_SECRET_KEY`, `SUPABASE_SECRET_KEY` ; clé publiable Stripe dans `js/config.js`.
- `js/config.js` ne contient que des clés publiques. Ne jamais y mettre la clé `service_role`.

## Feuille de route

### Fait
- **0.1** : connexion par e-mail + code, fiche client en 5 rubriques, verrouillage des champs, devis signé = matériel verrouillé, demandes de modification, échanges en direct, espace DJ, QR code invités unique par soirée, demandes des invités en direct, bouton « Ouvrir dans Spotify », modification des infos de l'événement et détachement d'un client.
- **0.2** : un même compte client (même e-mail) peut avoir plusieurs événements : écran « Mes événements » pour changer d'événement ou en ajouter un avec un nouveau code d'accès.

### À faire (dans l'ordre)
1. **Fin du test client** : déroulé, validation, devis signé, puis bilan.
2. **Spotify**
   - L'invité trouve son titre directement dans l'appli : recherche Spotify pendant la saisie (pochette, titre, artiste) **ou** collage d'un lien Spotify.
   - Le titre choisi arrive dans l'espace DJ (Demandes reçues) avec son lien Spotify.
   - À l'acceptation, ajout automatique à la playlist Spotify de la soirée, sur le compte BELANIM.FR.
   - Même recherche pour les rubriques Musique du client (3 titres, incontournables, blacklist).
3. **Demandes payantes (Stripe)**
   - **Paiements activés par défaut** sur chaque nouvelle soirée, désactivables en un clic (ex. mariage).
   - Prix réglables par soirée (demande simple / demande prioritaire).
   - Carte bloquée à la demande, débitée seulement si le DJ accepte le titre.
   - Carte bancaire, Apple Pay, Google Pay ; demandes payées en tête de liste avec le montant.
   - Conditions de vente sur la page invités.
4. **Documents** : dépôt des PDF par le DJ, signature du contrat par le client.
5. **Adresse myevent.belanim.fr**, logo BELANIM.FR dans l'appli, chevalets QR imprimables.
6. **Réveil automatique** hebdomadaire de la base Supabase (offre gratuite).
7. **Version App Store** (compte Apple Developer).
