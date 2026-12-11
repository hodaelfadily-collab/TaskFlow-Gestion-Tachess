# TaskFlow - version complète (US-01 à US-10)

## Lancer
- **Mode local (sans compte)** : ouvrir `public/index.html` dans le navigateur. US-01 à US-08 fonctionnent, données dans `localStorage`.
- **Mode complet (comptes, partage, synchronisation)** : Node.js 18+ requis, aucune dépendance.
  ```bash
  cd app-complete
  node server.js
  # puis ouvrir http://localhost:3000
  ```

## Correspondance User Stories
| US | Fonctionnalité | Où |
|---|---|---|
| US-01 | Ajouter une tâche (validation, 100 caractères, sauvegarde) | `public/app.js` |
| US-02 | Liste, statut, compteur, message liste vide | `public/app.js` |
| US-03 | Case à cocher, titre barré | `public/app.js` |
| US-04 | Modifier, supprimer avec confirmation | `public/app.js` |
| US-05 | Date d'échéance, « En retard », tri par échéance | `public/app.js` |
| US-06 | Catégories colorées, suppression sans perte de tâches | `public/app.js` |
| US-07 | Filtres statut / catégorie, recherche, « Aucun résultat » | `public/app.js` |
| US-08 | Rappels (notification navigateur + bandeau) | `public/app.js` |
| US-09 | Partage par e-mail, droits lecture / modification | `server.js` + `public/app.js` |
| US-10 | Compte, connexion, synchronisation (< 5 s) | `server.js` + `public/app.js` |

## Limites connues (honnêtes)
- Le partage n'envoie pas d'e-mail : la personne voit la liste en se connectant avec l'adresse invitée.
- Les rappels se déclenchent quand l'application est ouverte dans un onglet.
- Synchronisation par interrogation toutes les 3 s ; en cas de modifications simultanées de la même tâche, la plus récente gagne.
- Stockage serveur dans `data.json` (démo pédagogique, pas de HTTPS, pas de limitation de tentatives).
