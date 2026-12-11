# Guide : Scrum avec Git, GitHub et VS Code

## 0. Installer
- Git : https://git-scm.com  |  VS Code : https://code.visualstudio.com  |  GitHub CLI : https://cli.github.com
- Dans VS Code : accepter les extensions recommandées (GitHub Pull Requests, GitLens, Markdown All in One, Live Share).
- Configurer Git (une fois) :
```bash
git config --global user.name "Ton Nom"
git config --global user.email "ton@email.com"
```

## 1. Créer le dépôt (fait par le Scrum Master ou le PO)
1. Sur github.com : **New repository** > nom `taskflow` > **Public** (ou Private + collaborateurs) > cocher *Add a README*.
2. **Settings > Collaborators** : inviter les 2 autres membres (et le prof si demandé).
3. Cloner et ouvrir dans VS Code :
```bash
git clone https://github.com/TON-USER/taskflow.git
cd taskflow
code .
```
4. Copier dans le dossier cloné le contenu de ce kit (`issues/`, `docs/`, `.github/`, `.vscode/`, `setup_github.sh`, `.gitignore`, `README.md`), puis :
```bash
git add .
git commit -m "chore: initialisation du projet Scrum"
git push
```

## 2. Générer le Product Backlog automatiquement
```bash
gh auth login                 # une seule fois
gh auth refresh -s project    # autorise les GitHub Projects
bash setup_github.sh
```
Le script crée : les labels (MoSCoW + T-shirt), le milestone **Sprint 1**, les **10 issues** (US-01 à US-10, avec critères d'acceptation en cases à cocher) et un **Project** qui les contient.
Sous Windows, lancer le script dans **Git Bash** (installé avec Git).

## 3. Configurer le Project (2 min, dans le navigateur)
1. Ouvrir le Project (onglet *Projects* du dépôt).
2. Vue **Board** : grouper par *Status* (Todo / In Progress / Done).
3. Vue **Table** : afficher les colonnes *Labels*, *Milestone* (= équivalent des colonnes Priorité et Estimation de Notion).
4. Optionnel : ajouter des champs *MoSCoW* et *T-shirt* de type Single select.
5. **Share** : rendre le Project accessible (ou garder le dépôt public) pour le lien du livrable.

C'est ce lien + une capture de la vue Table/Board qui remplacent le lien et la capture Notion dans le PDF.

## 4. Workflow Git pendant le Sprint 1
Une branche par User Story, une Pull Request par branche.
```bash
git switch main && git pull
git switch -c feature/US-01-ajouter-tache

# ... coder dans VS Code ...

git add .
git commit -m "feat(US-01): ajout du formulaire de création de tâche"
git push -u origin feature/US-01-ajouter-tache
```
Puis sur GitHub (ou via l'extension *GitHub Pull Requests* de VS Code) :
1. **Open Pull Request** avec `Closes #1` dans la description (ferme l'issue à la fusion).
2. Un autre membre relit et approuve (c'est la Definition of Done).
3. **Merge**, puis supprimer la branche.

Branches : `feature/US-02-afficher-liste`, `feature/US-03-terminer-tache`, `feature/US-04-modifier-supprimer`.
Messages de commit : `feat(...)`, `fix(...)`, `docs(...)`, `chore(...)`.

## 5. Rituels Scrum dans GitHub
| Rituel | Où |
|---|---|
| Sprint Planning | Milestone *Sprint 1* + Project |
| Daily (15 min) | Mettre à jour le statut des issues (Todo / In Progress / Done) |
| Sprint Review | Démo de `main`, le PO coche les critères d'acceptation |
| Rétrospective | Issue ou fichier `docs/retro-sprint-1.md` |

## 6. Ce qu'on rend
PDF `TP_Scrum_GestionTaches_BENTABET.pdf` avec : le lien du dépôt/Project GitHub, la capture du backlog, et le reste déjà rédigé.

---

# APRÈS NOTION : MVP + GitHub (pas à pas)

Le MVP est déjà codé : une page web (HTML/CSS/JS, sans installation) qui couvre US-01 à US-04.
- `app-final/` : version complète, ouvre `app-final/index.html` dans le navigateur pour la tester tout de suite.
- `mvp-etapes/` : le même code découpé en 4 étapes (une par User Story) pour avoir un vrai historique Git.

## A. Tester le MVP (2 min)
1. Double-clique sur `app-final/index.html`.
2. Vérifie les critères : ajouter, titre vide refusé, cocher, modifier, supprimer avec confirmation, recharger la page (les tâches restent).

## B. Mettre le projet sur GitHub (reprendre les étapes 0 à 3 plus haut)
1. Créer le dépôt `taskflow`, inviter les 2 coéquipières, cloner, ouvrir dans VS Code.
2. Copier dans le dépôt : `.github/`, `.vscode/`, `docs/`, `issues/`, `setup_github.sh`, `.gitignore`, `README.md`. Laisser `mvp-etapes/`, `app-final/` et `git_workflow.sh` dans le dossier du kit.
3. `git add .`, `git commit -m "chore: initialisation du projet Scrum"`, `git push`.
4. `gh auth login`, `gh auth refresh -s project`, `bash setup_github.sh` : crée labels, milestone Sprint 1, les 10 issues (US-01 = #1 ... US-04 = #4) et le Project.

## C. Pousser le MVP avec le workflow Git (une User Story = une branche = une PR)
Depuis la racine du dépôt cloné :
```bash
bash /chemin/vers/le/kit/git_workflow.sh init     # squelette HTML/CSS sur main (une fois)
bash /chemin/vers/le/kit/git_workflow.sh US-01    # branche + commit + Pull Request "Closes #1"
```
1. Sur GitHub, une AUTRE personne ouvre la PR, relit le code (onglet *Files changed*), clique **Review changes > Approve**.
2. Fusionner : bouton **Merge pull request** (l'issue #1 se ferme toute seule et passe en Done dans le Project).
3. Recommencer pour `US-02`, `US-03`, `US-04`.

Répartition conseillée (3 membres) : Hoda (développeuse) lance US-01 et US-02, Oumama (SM) lance US-03, Nihal (PO) lance US-04. Chacune relit la PR d'une autre. Le script se lance avec le compte GitHub de la personne connectée (`gh auth login`), donc chacune l'exécute de son côté après avoir fait `git pull`.

## D. Sprint Review et fin de Sprint
1. Le PO ouvre `app-final/index.html` (ou la version de `main`) et coche les critères d'acceptation de chaque issue.
2. Les 4 issues sont fermées, le Project montre tout en Done : capture d'écran du Board.
3. Optionnel : activer **GitHub Pages** (Settings > Pages > Branch main, dossier /app) pour avoir un lien de démo public.

## E. Compléter le PDF
Ajouter dans la section 3 le lien du dépôt GitHub et du Project, et une phrase « MVP livré : voir le dépôt, 4 Pull Requests (US-01 à US-04) ». Envoie-moi ces liens et je régénère le PDF.

---

# VERSION COMPLÈTE : toutes les User Stories dans le code (US-01 à US-10)

Le dossier `app-complete/` contient l'application avec les 10 User Stories (voir `app-complete/README.md`).

## Lancer
```bash
cd app-complete
node server.js          # Node.js 18+ suffit, aucune installation de paquets
```
Ouvrir http://localhost:3000. Sans serveur, `public/index.html` fonctionne en mode local (US-01 à US-08).

## Tester le partage et la synchronisation (US-09, US-10)
1. Fenêtre 1 : créer un compte `alice@test.com`. Fenêtre 2 (navigation privée) : créer `bob@test.com`.
2. Alice : panneau **Partager ma liste**, inviter bob en « Modification ». Bob voit la liste dans le menu en haut en quelques secondes.
3. Bob ajoute une tâche : elle apparaît chez Alice en moins de 5 secondes.

## Pousser sur GitHub
Après le Sprint 1 (US-01 à US-04 fusionnées) :
```bash
bash /chemin/vers/le/kit/git_workflow.sh complet
```
Crée une branche et une Pull Request qui ferme les issues #5 à #10. Une autre personne la relit, puis **Merge**.

## À savoir pour le rapport
Le Sprint 1 et le MVP restent US-01 à US-04 (comme dans le PDF). US-05 à US-08 (Should / Could) et US-09, US-10 (Won't) sont des livraisons ultérieures : les coder montre la suite du Product Backlog, sans changer le périmètre du Sprint 1.
