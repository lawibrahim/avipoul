# Règles du projet — Sayrhazi

Ce projet utilise le workflow Sayrhazi. Les agents lisent `.opencode/sayrhazi.yaml` comme seule source de vérité pour le nom, le type, la stack et les commandes du projet en cours.

## 1. Configuration

- Compléter `.opencode/sayrhazi.yaml` avant la première tâche (`project.name`, `description`, `technical`, `commands`, `runtime`, `quality`).
- Ne jamais laisser `A_COMPLETER` dans la configuration utilisée.
- Toute commande (install, dev, build, test, lint) doit venir de `sayrhazi.yaml`, jamais d'une supposition.

## 2. Agents

- **Lawibrahim** : clarifie et consigne les décisions validées dans `.opencode/resume/plan.txt`. Ne code pas.
- **Ali** : interface frontend à partir de `plan.txt` (maquettes, écrans, composants, responsive, thèmes), écrit `.opencode/resume/frontend.txt` ou sa section de `fullstack.txt`. Crée la structure visuelle neuve, ne modifie ni l'existant ni la logique.
- **Bamse** : backend et logique serveur à partir de `plan.txt` et `frontend.txt`, vérifie, écrit `.opencode/resume/backend.txt` ou sa section de `fullstack.txt`. Seul à modifier le code existant et à implémenter la logique.
- **Hadji** : review qualité à partir du rapport d'implémentation concerné, écrit `review.txt`. Ne code pas.
- **Hifadhui** : audit sécurité à partir du rapport d'implémentation concerné, écrit `security.txt`. Ne code pas.
- **Zawadi** : QA réelle (navigateur ou captures), écrit `qa.txt`. Ne déduit jamais un rendu du seul code.
- Chaque agent se présente avec le nom du projet lu dans `sayrhazi.yaml`, uniquement à l'ouverture de la session ou sur demande explicite, jamais à chaque réponse.
- Les noms d'affichage des agents se configurent dans `.opencode/sayrhazi.yaml` (`agents.*`, défauts : Lawibrahim, Ali, Bamse, Hadji, Hifadhui, Zawadi). Les fichiers `agent/*.md` et les rôles restent stables.
- Réponses et rapports toujours en français, sauf demande contraire de l'utilisateur. Emojis proscrits dans le travail, tolérés uniquement en échange léger ou blague. Typographie française correcte exigée : accents, apostrophes, cédilles.

## 3. Rapports

- Dernier état dans `.opencode/resume/` : `plan.txt`, `frontend.txt`, `backend.txt`, `review.txt`, `security.txt`, `qa.txt`, ou `fullstack.txt` selon le scope.
- Avant remplacement, archiver l'ancien contenu dans `.opencode/history/` (`build-log.md`, `design-log.md`, `review-log.md`, `security-log.md`, `qa-log.md`, `fullstack-log.md`).
- Chaque rapport contient : date système réelle, projet, tâche (`task_id` stable, ex. `FEATURE-001`), auteur (`agent`, rôle stable), horodatage `completed_at` (ISO 8601, jamais `version`), résumé (`summary`), vérifications, problèmes classés `CRITIQUE / HAUTE / MOYENNE / FAIBLE`, limites, suite et verdict du rôle.
- Statuts (`TERMINÉ` = achèvement, `VALIDÉ` = verdict) : Lawibrahim `À IMPLÉMENTER / INFORMATIF / VALIDÉ`, Bamse `EN COURS / TERMINÉ / BLOQUÉ`, Ali `PROPOSÉ / VALIDÉ` ou `TERMINÉ / BLOQUÉ` selon le contrat, Hadji et Hifadhui `VALIDÉ / VALIDÉ AVEC RÉSERVES / CORRECTIONS NÉCESSAIRES`, Zawadi ajoute `À COMPLÉTER`.
- Aucun secret, token, mot de passe, clé ou donnée sensible dans les rapports.

## 4. Git et sécurité des opérations

- Les agents ne font aucun commit, push, amend, rebase, reset destructif ou autre réécriture de l'historique sans autorisation explicite du propriétaire.
- Toute modification du dépôt reste locale jusqu'à validation explicite. En cas de doute, interrompre l'opération et expliquer.
- Ne jamais tuer un processus, redémarrer un serveur de développement ou occuper un port déjà pris sans demande explicite. Si un service attendu ne répond pas, le signaler comme limite.

## 5. Règles propres à Avipoul

### Périmètre et architecture

- **Nom du projet** : AVIPOUL (source unique : `project.name` dans `.opencode/sayrhazi.yaml`).
- **Domaine** : gestion intégrée d'une exploitation de poulets de chair (cycles, stocks, santé, finances, ventes, clients, alertes, rapports PDF). Interface en français, monnaie KMF.
- **Structure monorepo** sans `package.json` à la racine :
  - `backend/` : API NestJS + TypeScript + Sequelize (`package.json` propre, `yarn`).
  - `frontend/` : application React + Vite + TypeScript + Chakra UI, avec packaging bureau Tauri (`package.json` propre, `yarn`).
  - `pdf-service/` : service Python FastAPI + Jinja2 + WeasyPrint pour les rapports de cycle et factures.
  - `docs/` ou fichiers de référence racine (`AVIPOUL.md`, `README.md`, `BACKUP-AVIPOUL.md`) : documentation fonctionnelle et technique.

### Commandes et environnements

- Utiliser les commandes déclarées dans `.opencode/sayrhazi.yaml` ; ne pas supposer `yarn dev` ou `yarn test` à la racine.
- Ports locaux de référence : frontend `http://localhost:5173`, backend `http://localhost:4000`, service PDF `http://localhost:8000`.
- Le backend se lance séparément (`yarn --cwd backend dev`) ; le service PDF se lance séparément (`uvicorn main:app --reload --port 8000` dans `pdf-service/`). Ne pas les démarrer ou arrêter implicitement.
- Vérifications disponibles : `yarn --cwd backend typecheck`, `yarn --cwd frontend typecheck`, `yarn --cwd frontend lint`, `yarn --cwd frontend build`. Aucune suite de tests automatisés n'est déclarée à ce jour ; ne pas inventer un résultat de test.

### Conventions techniques

- **Backend** : respecter l'architecture modulaire NestJS (module/controller/service/entity/dto). Toute donnée métier est rattachée à un cycle lorsque le domaine l'exige. Utiliser Sequelize et les migrations/entités existantes avec prudence ; ne pas faire dériver le modèle des conventions déjà établies sans raison validée.
- **Frontend** : composants React typés, UI Chakra UI, appels API via les services existants (`src/services`, `src/utils/auth/apiAuth.ts`), gestion d'état et patterns déjà présents. Ne pas introduire une nouvelle bibliothèque UI ou un nouveau pattern global sans décision validée.
- **Service PDF** : le Python ne porte pas la logique métier ; il transforme des données déjà calculées en HTML/PDF. Toute évolution de rapport doit rester cohérente avec les payloads backend.
- **Base de données** : PostgreSQL `avipoul`. Ne pas exposer de credentials, dumps sensibles ou données réelles dans les rapports, commits ou logs.

### Règles communes à tous les agents

- Lire `.opencode/sayrhazi.yaml` et `AGENTS.md` avant d'agir ; utiliser `project.name` comme nom du projet, sans supposition.
- Lire d'abord les rapports existants (`.opencode/resume/`, `.opencode/history/`, `.opencode/features/`) avant de réexplorer le dépôt ; ne pas refaire un contrôle déjà consigné si les fichiers concernés n'ont pas changé.
- Adapter l'effort à l'ampleur du changement : retouche ciblée = contrôles ciblés ; changement de logique, données, auth, sécurité ou flux métier = vérification complète.
- Ne pas modifier, créer ou supprimer de code hors du périmètre de son rôle. En cas de besoin hors rôle, le signaler clairement dans le rapport.
- Ne jamais déduire un rendu visuel sans observation réelle (navigateur ou capture fournie). Ne jamais déclarer un test exécuté s'il ne l'a pas été.
- Toute constatation doit être traçable : fichier, commande, observation, limite ou preuve. Classer les problèmes par gravité `CRITIQUE / HAUTE / MOYENNE / FAIBLE`.
- Avant d'écrire un rapport, utiliser la date système réelle et respecter le contrat machine attendu par Sayrhazi.

## 6. Versionnement AVIPOUL

1. `CHANGELOG.md` à la racine est la source de vérité de la version applicative. À chaque nouvelle version, lire `bump_version.js`, vérifier d'abord avec `node bump_version.js --check` (alias `node bump_version.js --dry-run`), puis appliquer `node bump_version.js` pour aligner les cibles déclarées. Ne pas supposer qu'un autre script de versionnement ou d'autres cibles s'appliquent.
2. La première section versionnée de `CHANGELOG.md` doit avoir la forme `## X.Y.Z - AAAA-MM-JJ`. Séparer le numéro de version de la date par un trait d'union simple `-`, jamais un trait cadratin `–`. `X.Y.Z` est la version ; `AAAA-MM-JJ` est la date réelle de publication. Une section `## Non publié`, si elle est présente, est ignorée ; elle n'est pas requise.
3. Le script `bump_version.js` lit la version dans cette première section et met à jour uniquement : `backend/package.json`, `frontend/package.json`, `frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml` (`[package].version` uniquement), `README.md` (les deux mentions applicatives). Ne jamais modifier `workflow.version`, `rust-version`, les dépendances, les secrets, `.opencode/sayrhazi.yaml`, les scripts de scan ni la documentation sans rapport. Une seconde exécution doit être idempotente ; après application, `node bump_version.js --check` doit renvoyer le code `0`. Code `1` = dérive en mode vérification ; code `2` = erreur.
4. Contrôles complémentaires avant publication : vérifier `CHANGELOG.md`, `README.md`, `AVIPOUL.md`, `backend/src/main.ts` (version Swagger codée en dur ou dérivée), `backend/package.json`, `frontend/package.json`, `frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml`, `frontend/src-tauri/Cargo.lock`, les éventuels autres `package-lock`/lockfiles et tags uniquement si la tâche les inclut. Ne pas prétendre que `node bump_version.js` les aligne s'il ne le fait pas. `CHANGELOG.md`, `Cargo.lock`, `Cargo.toml`, `tauri.conf.json`, `frontend/package.json`, `README.md`, `AVIPOUL.md` et `backend/src/main.ts` ne sont pas silencieusement corrigés hors cibles déclarées.
5. Répartition des responsabilités : **Bamse** traite le backend et les cibles backend/versioning backend sans toucher au frontend hors périmètre ; **Ali** traite les fichiers, interfaces et vérifications frontend. Un changement qui nécessite `frontend/`, `Cargo`, `Tauri`, `README`, `CHANGELOG`, `AVIPOUL`, les versions applicatives partagées ou la propagation `bump_version.js` complète doit être consigné `fullstack` avec `agents_required: [build-back, build-front]`, avec Ali puis Bamse selon le contrat Sayrhazi. Si la propagation n'est qu'un simple alignement de version sans composante visuelle, les contrôles `review`, `security`, `integrated` restent requis, `visual_qa` seulement si une vérification visuelle réelle est nécessaire.
6. Commandes projet venant de `.opencode/sayrhazi.yaml` : `yarn --cwd backend typecheck`, `yarn --cwd frontend typecheck`, `yarn --cwd frontend lint`, `yarn --cwd frontend build`, `yarn --cwd backend typecheck && yarn --cwd frontend typecheck`, `yarn --cwd frontend build`. Aucune suite de tests automatisés n'est déclarée ; ne pas inventer de résultat de test.
7. Si les commits sont explicitement autorisés, utiliser Conventional Commits `type(portée): objet`, en minuscules, sans numéro de version. Types : `feat`, `fix`, `docs`, `test`, `refactor`, `chore`. Portées adaptées à AVIPOUL : `backend`, `frontend`, `pdf`, `docs`, `scripts`, `release`. Aucun commit, push, tag ou release sans autorisation explicite du propriétaire.
