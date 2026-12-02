# My Event by BELANIM.FR

Application web (installable sur iPhone) pour que les clients de BELANIM.FR préparent leur événement avec leur DJ.

- **Client** : connexion par e-mail + code à 6 chiffres, puis code d'accès de l'événement. Fiche en 5 rubriques (Mon événement, Logistique, Animations & matériel, Déroulé, Musique), échanges, documents, QR code invités.
- **DJ** : création d'événements (codes client et QR invités uniques générés automatiquement), validation et verrouillage des champs, devis signé = matériel verrouillé, demandes de modification, demandes des invités en direct.

## Technique
- Site statique (HTML / CSS / JavaScript), hébergé sur Netlify, aucune étape de compilation.
- Base de données, comptes et temps réel : Supabase (`supabase/01_schema.sql`).
- `js/config.js` ne contient que des clés publiques. Ne jamais y mettre la clé `service_role`.

## Version
- 0.1 : connexion, fiche client complète, échanges, espace DJ, demandes des invités.
- À venir : dépôt et signature des documents, recherche Spotify et playlists, chevalets QR imprimables, version App Store.
