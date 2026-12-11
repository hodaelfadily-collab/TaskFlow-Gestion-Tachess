#!/usr/bin/env bash
# Crée labels, milestone, issues et Project GitHub pour TaskFlow.
# Prérequis : gh CLI installé, `gh auth login` fait, puis `gh auth refresh -s project`.
# Usage : depuis la racine du dépôt cloné :  bash setup_github.sh
set -euo pipefail
REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner)
echo "Dépôt : $REPO"

echo "-> Labels"
mk() { gh label create "$1" --color "$2" --description "$3" --force >/dev/null; }
mk user-story 14213D "User Story"
mk must FF6B4A "MoSCoW : Must have"
mk should F5A623 "MoSCoW : Should have"
mk could 2EC4A0 "MoSCoW : Could have"
mk wont 8D99AE "MoSCoW : Won't have (hors MVP)"
for s in XS S M L XL; do mk "size:$s" C9D3EA "Estimation T-shirt $s"; done

echo "-> Milestone Sprint 1"
gh api "repos/$REPO/milestones" -f title="Sprint 1" -f description="À la fin du Sprint, l'utilisateur peut ajouter, consulter, cocher, modifier et supprimer ses tâches, et les retrouver après avoir rouvert l'application." >/dev/null || echo "(milestone déjà existant)"

echo "-> Project"
PNUM=$(gh project create --owner "@me" --title "TaskFlow - Product Backlog" --format json -q .number)
echo "Project n°$PNUM"

echo "-> Issues (US-01 = #1 si le dépôt est neuf)"
add() { # titre labels milestone fichier
  if [ -n "$3" ]; then URL=$(gh issue create --title "$1" --label "$2" --milestone "$3" --body-file "$4");
  else URL=$(gh issue create --title "$1" --label "$2" --body-file "$4"); fi
  gh project item-add "$PNUM" --owner "@me" --url "$URL" >/dev/null; echo "  $URL"; }

add "US-01 - Ajouter une tâche" "user-story,must,size:S" "Sprint 1" issues/US-01.md
add "US-02 - Afficher la liste des tâches" "user-story,must,size:S" "Sprint 1" issues/US-02.md
add "US-03 - Marquer une tâche comme terminée" "user-story,must,size:XS" "Sprint 1" issues/US-03.md
add "US-04 - Modifier et supprimer une tâche" "user-story,must,size:S" "Sprint 1" issues/US-04.md
add "US-05 - Définir une date d'échéance" "user-story,should,size:M" "" issues/US-05.md
add "US-06 - Organiser par catégories" "user-story,should,size:M" "" issues/US-06.md
add "US-07 - Filtrer et rechercher" "user-story,should,size:M" "" issues/US-07.md
add "US-08 - Recevoir un rappel" "user-story,could,size:L" "" issues/US-08.md
add "US-09 - Partager une liste avec d'autres personnes" "user-story,wont,size:XL" "" issues/US-09.md
add "US-10 - Compte utilisateur et synchronisation cloud" "user-story,wont,size:XL" "" issues/US-10.md

echo "Terminé. Ouvre le Project : gh project view $PNUM --owner @me --web"
