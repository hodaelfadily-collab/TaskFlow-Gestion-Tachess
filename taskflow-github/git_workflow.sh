#!/usr/bin/env bash
# Pousse le MVP User Story par User Story : branche + commit + Pull Request.
# À lancer DEPUIS LA RACINE DU DÉPÔT cloné (ce script peut rester dans le dossier du kit).
# Usage :  bash /chemin/vers/kit/git_workflow.sh init     (une seule fois, squelette de l'interface)
#          bash /chemin/vers/kit/git_workflow.sh US-01    (puis US-02, US-03, US-04 dans l'ordre)
#          bash /chemin/vers/kit/git_workflow.sh complet  (après le Sprint 1 : US-05 à US-10, version complète)
set -euo pipefail
KIT="$(cd "$(dirname "$0")" && pwd)"
STORY="${1:?Usage : git_workflow.sh init|US-01|US-02|US-03|US-04|complet}"

git switch main >/dev/null 2>&1 && git pull --ff-only

if [ "$STORY" = "init" ]; then
  mkdir -p app
  cp "$KIT/mvp-etapes/index.html" "$KIT/mvp-etapes/style.css" app/
  echo "// TaskFlow : logique de l'application, ajoutée User Story par User Story." > app/app.js
  git add app
  git commit -m "chore: squelette de l'interface TaskFlow (HTML/CSS)"
  git push
  echo "OK : squelette poussé. Lance maintenant : bash $0 US-01"
  exit 0
fi

if [ "$STORY" = "complet" ]; then
  BRANCH="feature/US-05-a-US-10-fonctionnalites-avancees"
  git switch -c "$BRANCH"
  mkdir -p app-complete
  cp -r "$KIT/app-complete/." app-complete/
  rm -f app-complete/data.json
  git add app-complete
  git commit -m "feat(US-05..US-10): échéances, catégories, filtres, rappels, partage, comptes et synchronisation"
  git push -u origin "$BRANCH"
  gh pr create --base main --title "feat(US-05..US-10): fonctionnalités avancées" \
    --body "Closes #5
Closes #6
Closes #7
Closes #8
Closes #9
Closes #10

Lancer : cd app-complete && node server.js
- [ ] Testé manuellement
- [ ] Relu par un autre membre"
  echo "Pull Request créée. Après relecture : gh pr merge --merge --delete-branch"
  exit 0
fi

case "$STORY" in
  US-01) SLUG="ajouter-tache";            MSG="ajout d'une tâche avec validation et sauvegarde locale" ;;
  US-02) SLUG="afficher-liste";           MSG="affichage de la liste, statut, compteur et message liste vide" ;;
  US-03) SLUG="terminer-tache";           MSG="case à cocher pour marquer une tâche comme terminée" ;;
  US-04) SLUG="modifier-supprimer";       MSG="modification et suppression avec confirmation" ;;
  *) echo "User Story inconnue : $STORY"; exit 1 ;;
esac
N=$((10#${STORY#US-}))     # US-01 -> issue #1 (si le dépôt était neuf au moment de setup_github.sh)
BRANCH="feature/$STORY-$SLUG"
FILE="$KIT/mvp-etapes/app.$(echo "$STORY" | tr 'A-Z' 'a-z' | tr -d '-').js"

git switch -c "$BRANCH"
cp "$FILE" app/app.js
git add app
git commit -m "feat($STORY): $MSG"
git push -u origin "$BRANCH"
gh pr create --base main --title "feat($STORY): $MSG" \
  --body "Closes #$N

Critères d'acceptation : voir l'issue #$N.
- [ ] Testé manuellement
- [ ] Relu par un autre membre"
echo
echo "Pull Request créée. Demande à un autre membre de la relire et de l'approuver,"
echo "puis fusionne-la :  gh pr merge --merge --delete-branch   (ou bouton Merge sur GitHub)"
echo "Ensuite, lance l'étape suivante."
