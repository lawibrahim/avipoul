task_id: BASELINE-AVIPOUL-001
agent: architect
status: INFORMATIF
title: Baseline documentaire AVIPOUL v2.2.0
scope: backend
agents_required: [build-back]
controls_required: []
controls: {}
completed_at: "2026-12-01T12:56:04+00:00"
summary: Baseline documentaire AVIPOUL v2.2.0 consignée pour aligner Sayrhazi avant toute évolution.

## BASELINE-AVIPOUL-001 - Alignement Sayrhazi sur l'état AVIPOUL existant

- Date : 2026-12-01T12:56:04+00:00
- Statut : INFORMATIF
- Scope : backend (consignation documentaire, aucune implémentation)

### Décision

Consigner l'état actuel d'AVIPOUL comme baseline de référence avant toute nouvelle évolution. Aucune implémentation de fonctionnalité n'est autorisée par cette décision.

### Contexte vérifié

- 62 commits git ; versions applicatives à 2.2.0 (`backend/package.json`, `frontend/package.json`, `frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml`).
- `README.md` affiche encore 2.0.1 (dette documentaire).
- Fonctionnalités observées par code/historique : cycles, stocks/produits vétérinaires, santé/mortalité/vaccinations/pesées, finances/dépenses, ventes/clients/remises/factures, alertes/risques, rapports PDF, exports CSV, rôles/utilisateurs, Tauri, offline/cache IndexedDB/sync/conflits/multi-appareils, téléchargements, page Rapports.
- Points incertains à valider avant annonce complète : couverture réelle offline/sync, automatisation/restauration backup, validation montée en charge, absence de suite de tests automatisés déclarée.

### Règles pour les prochaines tâches

- Toute évolution part d'un nouveau `task_id` stable et d'une décision validée dans `plan.txt`.
- Le plan doit préciser scope, agents requis, contrôles requis, critères d'acceptation et modules impactés.
- Ne pas régresser les fonctionnalités livrées ; vérifier de façon proportionnée à l'ampleur du changement.
- Les contrôles sécurité et QA visuelle restent requis par défaut selon la nature de la tâche (`sayrhazi.yaml`).

### Point 3 - Dette documentaire/versioning (à planifier séparément)

- Créer `CHANGELOG.md` comme source de vérité des versions et changements.
- Créer `bump_version.js` qui lit la version depuis `CHANGELOG.md` et met à jour les fichiers de version : `backend/package.json`, `frontend/package.json`, `frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml`, `README.md`, et autres cibles validées.
- Aligner `README.md` et `AVIPOUL.md` avec l'état réel livré/partiel/incertain.
- Cette action nécessite une décision `À IMPLÉMENTER` distincte après confirmation explicite.

### Référence

- Archive baseline : `.opencode/features/baseline-avipoul-v2.2.0.md`

---

## Archivage - VERSIONING-001 - Centralisation du versioning et script de bump

- Date d'archivage : 2026-12-07T08:26:46+00:00
- Motif : remplacement de `.opencode/resume/plan.txt` par la tâche `VERSIONING-002`, après confirmation explicite de l'utilisateur.
- Contenu archivé sans modification ci-dessous.

task_id: VERSIONING-001
agent: architect
status: À IMPLÉMENTER
title: Centralisation du versioning AVIPOUL
scope: backend
agents_required: [build-back]
controls_required: []
controls: {}
completed_at: "2026-12-01T16:24:29+00:00"
summary: Créer bump_version.js pour propager la version depuis CHANGELOG.md vers tous les fichiers qui mentionnent la version applicative.

## VERSIONING-001 - Centralisation du versioning et script de bump

- Date : 2026-12-01T16:24:29+00:00
- Statut : À IMPLÉMENTER
- Scope : backend (script d'outillage et fichiers de configuration/version, sans interface)

### Objectif

Créer un script `bump_version.js` à la racine du dépôt qui utilise `CHANGELOG.md` comme source de vérité de la version applicative et met à jour tous les fichiers du dépôt qui mentionnent cette version.

`CHANGELOG.md` a été créé dans cette même décision. Sa version courante est `2.2.0`, conforme aux versions déjà présentes dans les dépôts Node et Tauri. La section `Non publié` reçoit désormais les changements en attente de publication.

### Critères d'acceptation vérifiables

1. `bump_version.js` lit la version courante depuis `CHANGELOG.md`, c'est-à-dire la première section `## <version> - AAAA-MM-JJ` placée après `Non publié` (versions possibles : `2.2.0`, `0.2`, etc.).
2. Le script met à jour, depuis cette seule source :
   - `backend/package.json` : champ `version` ;
   - `frontend/package.json` : champ `version` ;
   - `frontend/src-tauri/tauri.conf.json` : champ `version` ;
   - `frontend/src-tauri/Cargo.toml` : `version` du paquet Tauri uniquement ;
   - `README.md` : les deux mentions actuelles de la version applicative.
3. Le script ne modifie pas :
   - la version du workflow Sayrhazi (`workflow.version` dans `.opencode/sayrhazi.yaml`) ;
   - `rust-version` ;
   - les versions de dépendances ;
   - les numéros de versions dans les scripts de scan ou documentation de sécurité sans rapport avec AVIPOUL.
4. Le script fournit un mode de vérification ou de simulation, par exemple `--check` ou `--dry-run`, qui indique les fichiers à mettre à jour sans les modifier.
5. Après implémentation, Bamse exécute le script avec la version courante `2.2.0` afin d'aligner `README.md`, qui affiche encore `2.0.1`.
6. Aucun commit, push ou tag n'est créé sans autorisation explicite.

### Contraintes techniques

- JavaScript Node.js, fichier unique `bump_version.js` à la racine si aucun emplacement plus approprié n'est justifié dans le rapport.
- Aucune dépendance npm supplémentaire sans décision explicite.
- Préserver le format JSON existant et les commentaires lignes des fichiers non JSON.
- Traiter les fichiers de façon idempotente : une seconde exécution ne doit rien changer si les versions sont déjà alignées.
- Utiliser une gestion d'erreurs explicite si `CHANGELOG.md` ou une cible est absente ou mal formatée.

### Vérifications attendues

- Revue qualité du script et des fichiers de version modifiés.
- Vérifier qu'aucun secret ni donnée sensible n'est introduit et que le script ne modifie que les cibles déclarées.
- Vérifier que la version `2.2.0` est cohérente dans `CHANGELOG.md`, les deux `package.json`, la configuration Tauri, `Cargo.toml` et `README.md`.

### Vérifications à réaliser par Bamse

- Exécuter le mode simulation du script.
- Exécuter le script d'alignement avec la version courante.
- Relire les fichiers modifiés pour confirmer que seules les versions applicatives ont changé.
- Ne pas lancer `sayrhazi tunda` : cette commande est réservée au contrôle de configuration initiale du workflow, pas à l'évolution du projet.

### Historique

- Ancien `plan.txt` archivé dans `.opencode/history/plan-log.md`.
- Baseline de référence conservée dans `.opencode/features/baseline-avipoul-v2.2.0.md`.

---

## Archivage - VERSIONING-002 - Lecture de la version en première section datée

- Date d'archivage : 2026-12-07T10:12:27+00:00
- Motif : remplacement de `.opencode/resume/plan.txt` par la tâche `REMEDIATION-001`, après confirmation explicite de l'utilisateur.
- Contenu archivé sans perte ci-dessous.
- État au remplacement : Bamse `TERMINÉ` pour `VERSIONING-002`, Hadji `VALIDÉ AVEC RÉSERVES`, Hifadhui `VALIDÉ AVEC RÉSERVES`, Zawadi `VALIDÉ`; propagation `2.3.0` non appliquée.

task_id: VERSIONING-002
agent: architect
status: À IMPLÉMENTER
title: Adapter bump_version.js à un CHANGELOG sans section Non publié
scope: backend
agents_required: [build-back]
controls_required: [review, security, integrated]
controls: {review: En attente, security: En attente, visual_qa: Non requis, integrated: En attente}
completed_at: "2026-12-07T08:26:46+00:00"
summary: Adapter bump_version.js pour lire la version dans une première section datée sans exiger une section Non publié.

## VERSIONING-002 - Lecture de la version en première section datée

- Date : 2026-12-07T08:26:46+00:00
- Projet : AVIPOUL
- Sujet : Adapter `bump_version.js` au format actuel de `CHANGELOG.md`.
- Décision : Bamse ajustera `readCurrentVersion()` pour lire `## <version> - AAAA-MM-JJ` en première section, sans exiger une section `## Non publié`, en conservant `CHANGELOG.md` comme source de vérité et les cibles déclarées inchangées.
- Raisonnement : `CHANGELOG.md` commence désormais par `## 2.3.0 - 2026-12-07`, puis contient `## 2.2.0 - 2026-08-28`. Or `readCurrentVersion()` ne renvoie une version qu'après avoir rencontré `## Non publié`. La commande `node bump_version.js --check` échoue donc actuellement avec une erreur indiquant qu'aucune section versionnée n'a été trouvée après `Non publié`.
- Statut : À IMPLÉMENTER

### Objectif

Faire en sorte que `bump_version.js` reconnaisse la nouvelle version `2.3.0` en première section de `CHANGELOG.md`, par exemple `## 2.3.0 - 2026-12-07`, et renvoie `2.3.0` sans rechercher `## Non publié`.

### Périmètre

Fichier à implémenter par Bamse : `bump_version.js`, racine du dépôt.

Fichiers à lire pour vérification : `CHANGELOG.md`, `backend/package.json`, `frontend/package.json`, `frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml`, `README.md`.

Cibles de propagation existantes, inchangées : `backend/package.json`, `frontend/package.json`, `frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml`, `README.md`. Aucune nouvelle cible, aucune dépendance, aucun autre fichier de version.

Aucune modification de code source par Lawibrahim. Aucun commit, push, tag ou publication sans autorisation explicite.

### Critères d'acceptation vérifiables

1. `readCurrentVersion()` lit la version dans la première section `## <version> - AAAA-MM-JJ` de `CHANGELOG.md`, au lieu d'exiger une section `## Non publié`.
2. Sur le `CHANGELOG.md` actuel, `node bump_version.js --check` retourne `Version courante : 2.3.0`, sans erreur indiquant l'absence de `Non publié`. Si les cibles restent en `2.2.0`, le mode `--check` peut retourner le code `1` pour signaler une dérive, mais pas le code `2` pour format du `CHANGELOG` invalide.
3. L'exemple `## 2.3.0 - 2026-12-07` produit la version `2.3.0` ; la version précédente `## 2.2.0 - 2026-08-28`, située ensuite, n'est pas choisie par erreur.
4. Une première section versionnée absente, mal formée, ou une version invalide produit une erreur explicite `BumpError`, un code de sortie `2`, et aucune écriture. Aucun repli silencieux vers `## 2.2.0`, `## Non publié` ou une version antérieure.
5. `VERSION_PATTERN`, la validation de la version, la suppression du BOM `\uFEFF`, les fins de ligne `\r\n` et `\n`, le mode `--check` / `--dry-run`, le mode `--help`, la gestion d'erreurs et les codes `0` / `1` / `2` restent cohérents avec le script existant.
6. Si `## Non publié` n'est pas requise, son absence ne bloque pas ; son éventuelle présence ne fait pas sélectionner une version antérieure. La première section versionnée `## <version> - AAAA-MM-JJ` reste la seule source de version.
7. Les commentaires d'en-tête, notamment `Version courante`, sont corrigés pour ne plus décrire `## Non publié`. L'ancienne erreur `aucune section ... trouvee apres « Non publié »` est remplacée par un message cohérent avec la première section versionnée.
8. `node bump_version.js --check` ne modifie aucun fichier. Sur une copie temporaire, ou uniquement après autorisation explicite sur le dépôt réel, `node bump_version.js` modifie uniquement les cibles déclarées, de façon idempotente ; un second `node bump_version.js --check` retourne le code `0`. `rust-version`, les versions de dépendances, `workflow.version`, les documentations sans rapport et les secrets ne sont pas touchés.
9. La propagation réelle de `2.2.0` vers `2.3.0` n'est pas implicitement autorisée par cette tâche ; elle requiert une instruction explicite ou un contrôle intégré séparé.

### Vérifications attendues

- Relecture du diff limité à `bump_version.js`, sans aucune autre modification source.
- `node bump_version.js --check`
- `node bump_version.js --dry-run`
- `node bump_version.js --help`
- Test du `CHANGELOG.md` actuel commençant par `## 2.3.0 - 2026-12-07`.
- Test d'un `CHANGELOG.md` sans `## Non publié`.
- Test d'un `CHANGELOG.md` avec `## Non publié`, pour confirmer qu'il n'est plus requis et qu'il ne détourne pas la sélection.
- Test d'une première section versionnée absente ou mal formée.
- Test CRLF / LF et BOM si présents.
- Test sur copie temporaire : application, relecture des cibles, second `node bump_version.js --check`, idempotence ; aucun test d'application sur le dépôt réel sans autorisation.
- Vérifications Sayrhazi déclarées si vérification complète requise : `yarn --cwd backend typecheck`, `yarn --cwd frontend typecheck`, `yarn --cwd frontend lint`, `yarn --cwd frontend build`, sans inventer de suite de tests automatisés.

### Contraintes techniques

- JavaScript Node.js, fichier existant `bump_version.js`, aucune dépendance npm.
- Préserver les comportements déjà livrés hors correction demandée.
- Préserver le format JSON existant et les commentaires lignes des fichiers non JSON.
- Ne pas modifier `CHANGELOG.md` pour cette tâche : la première section `## 2.3.0 - 2026-12-07` a déjà été consignée.
- Ne pas modifier les versions applicatives ni les cibles de version dans cette tâche, sauf instruction explicite distincte.
- Ne jamais toucher `workflow.version`, `rust-version`, les versions de dépendances, `.opencode/sayrhazi.yaml`, les scripts de scan ni la documentation de sécurité sans rapport.
- Aucun secret, token, mot de passe, clé, donnée sensible ni donnée réelle dans le rapport.

### Historique

- Tâche précédente `VERSIONING-001` archivée dans `.opencode/history/plan-log.md`.
- `CHANGELOG.md` corrigé : `## Non publié` remplacé par `## 2.3.0 - 2026-12-07` ; `2.2.0` passe en version précédente.
- Baseline `.opencode/features/baseline-avipoul-v2.2.0.md` conservée.
- Avant remplacement de ce `plan.txt`, son ancien contenu a été archivé dans `.opencode/history/plan-log.md`.

---

## Archivage - REMEDIATION-001 - Résolution des problèmes restants

- Date d'archivage : 2026-12-07T13:10:02+00:00
- Motif : remplacement par `TEST-SEED-001`, après confirmation explicite de l'utilisateur.
- Contenu archivé sans perte ci-dessous.

task_id: REMEDIATION-001
agent: architect
status: À IMPLÉMENTER
title: Résoudre les problèmes restants AVIPOUL - Bamse backend, Ali frontend, versioning
scope: fullstack
agents_required: [build-back, build-front]
controls_required: [review, security, visual_qa, integrated]
controls: {review: En attente, security: En attente, visual_qa: En attente, integrated: En attente}
completed_at: "2026-12-07T10:12:27+00:00"
summary: Consigner et corriger les problèmes restants : backend Bamse, frontend Ali, versioning 2.3.0, lint, sécurité, données, documents et contrôles.

## REMEDIATION-001 - Résolution des problèmes restants

- Date : 2026-12-07T10:12:27+00:00
- Projet : AVIPOUL
- Sujet : Résoudre les problèmes restants, un par un, sans perdre les modifications préexistantes.
- Décision : Consigner une tâche `fullstack` pour **Bamse** (`build-back`, backend uniquement) et **Ali** (`build-front`, frontend uniquement), avec versioning `2.3.0`, corrections sécurité, corrections qualité, propagation de version, vérification complète et contrôles `review`, `security`, `visual_qa`, `integrated`.
- Raisonnement : `VERSIONING-002` est `TERMINÉ` pour Bamse ; Hadji et Hifadhui disent `VALIDÉ AVEC RÉSERVES` ; Zawadi disent `VALIDÉ`. Les findings restants concernent des problèmes `CRITIQUE`, `HAUTE`, `MOYENNE`, `FAIBLE`, hors périmètre `VERSIONING-002`, préexistants `BASELINE-AVIPOUL-001`, ou réserves non bloquantes. `CHANGELOG.md` annonce `## 2.3.0 - 2026-12-07`, mais les cibles de version sont encore en `2.2.0`. `AGENTS.md`, section `Versionnement AVIPOUL`, a reçu les instructions adaptées au projet.
- Statut : À IMPLÉMENTER

### Sources relues

- `.opencode/resume/backend.txt` - Bamse `VERSIONING-002`.
- `.opencode/resume/review.txt` - Hadji `VERSIONING-002`.
- `.opencode/resume/security.txt` - Hifadhui `VERSIONING-002`.
- `.opencode/resume/qa.txt` - Zawadi `VERSIONING-002`.
- `.opencode/history/security-log.md` - baseline `BASELINE-AVIPOUL-001`, `VERSIONING-001`, `VERSIONING-002`.
- `.opencode/history/review-log.md` - baseline et versions antérieures.
- `.opencode/history/backend-log.md`, `.opencode/history/plan-log.md`, `.opencode/features/baseline-avipoul-v2.2.0.md`.
- `.opencode/sayrhazi.yaml`, `AGENTS.md`, `CHANGELOG.md`, `bump_version.js`.
- Source `CRITIQUE` vérifiée : `backend/src/auth/auth.controller.ts`, `backend/src/auth/dto/register.dto.ts`, `backend/src/auth/auth.service.ts`.
- Source version Swagger vérifiée : `backend/src/main.ts:77`, `.setVersion('2.2.0')`.
- Source version `Cargo.lock`, `Cargo.toml`, `tauri.conf`, `package.json`, `README`, `AVIPOUL` à vérifier pour chaque occurrence sans supposer l'alignement.

### Règles strictes

- **Bamse reste backend.** Ne pas toucher `frontend/`, `Cargo`, `Tauri`, composants, styles, rendu, README frontend, version frontend, lint frontend. Les fichiers frontend cités ici sont pour **Ali**.
- **Ali reste frontend.** Ne pas toucher backend, auth, API serveur, base, PDF, scripts backend. Ne pas implémenter logique métier ; respecter contrat et prescriptions Bamse.
- Ne pas modifier ni supprimer les modifications préexistantes du propriétaire ni celles faites pendant la tâche. Pas `git stash`, `git reset`, `git checkout`, `git restore`, `git clean`, reset destructif, rewrite history.
- Avant toute opération Git pouvant changer l'état, exécuter `git status --short`, identifier les changements existants et préserver la séparation par périmètre. Après modification, re-vérifier `git status`.
- Aucun commit, push, tag, release, amend, rebase, publication sans autorisation explicite du propriétaire.
- Aucun secret, token, mot de passe, clé, donnée sensible, dump ou donnée réelle dans code, logs, rapports, tests, `CHANGELOG`, commits. `.env`, `scripts/.env.security`, `scripts/automation.yaml`, fichiers sensibles ne sont pas à ouvrir ni exposer.
- Ne pas inventer tests exécutés, rendus observés, versions, résultats de sécurité ou alignements. Observation réelle navigateur obligatoire pour QA visuelle.
- Aucune suite automatisée projet n'est déclarée ; exécuter les contrôles ciblés + contrôles Sayrhazi, sans inventer `test` à la racine.

### Contrat d'échange frontend/backend - scope `fullstack`

Objectif commun : corriger les findings sans changer la surface métier ni casser les contrats existants. Aucune route ni donnée publique nouvelle sans décision Lawibrahim. Aucun changement de route, payload valide, réponse, code erreur existant sans contrat mis à jour et accord explicite.

Routes concernées, contrat existant à préserver sauf correction de sécurité explicitement listée :

- `POST /auth/inscription`
  - Données entrantes actuelles : `nom`, `email`, `mot_de_passe`, `prenom`, `telephone`, `adresse`, `role`. Si `role` arbitraire est retiré pour corriger `CRITIQUE`, le client ne doit plus envoyer `role`; champ retiré de `RegisterDto`. Si inscription est réservée aux admins, la route n'est plus publique.
  - Serveur : forcer rôle sûr (`employe` ou équivalent validé), jamais `dto.role`, jamais `dto.role || 'admin'`. Valider champs, erreurs 400, conflit 409, accès 403, rate limit 429 si throttling activé ; pas de détail interne.
  - Réponse : contrat existant `token` + `utilisateur` sûr, sans `password_hash`, sans secrets ; champs utilisateur non-secrets inchangés.
- `POST /auth/connexion`
  - Payload `email`, `mot_de_passe`. Réponse `token` + `utilisateur`. Erreurs 400/401/429 ; logs sans `hashLength`, `hashPrefix`, `dtoPasswordLength`, mot de passe, hash. Rate limiting strict si implémenté. JWT revocation sans changer forme du token si possible.
- `PATCH /auth/profil/mot-de-passe`
  - Payload `mot_de_passe_actuel`, `nouveau_mot_de_passe`. Réponse inchangée. Changement mot de passe invalide anciens tokens si implémentation JWT revocation. Erreurs 400/401/403 inchangées sauf correction sécurité. Logs sans mots de passe.
- `PATCH` utilisateur / rôle + inscription admin concernés par `UpdateUtilisateurDto.role`
  - `role`, si accepté, strictement enum rôles existants ; serveur valide ; accès admin requis. Pas de rôle arbitraire. Payload/réponse inchangés sinon. Erreurs 400/401/403 inchangées.
- Rapports / exports / données backend : `rapports`, `export`, `donnees-brutes`, `sante`, `stocks`, `produits-veterinaires`, `vaccinations`, `notifications`, `recherche`, `conflits`, `jobs`, `sync`, cycles, ventes, clients, finances, remises, risques, vaccins, etc. listés dans findings `IDOR`
  - Aucune route nouvelle. Appliquer `@Roles` appropriés et/ou `ownership/cycle`, `@UseGuards(JwtAuthGuard)`, rôles `admin`, `comptable`, `employe`, restrictions métier validées. Confirmer chaque route réelle avant modification.
  - Erreurs : 401 non authentifié, 403 accès interdit, 404 introuvable si déjà utilisé, 400 invalide ; pas de détail interne. Réponses de données autorisées inchangées.
- `GET /remises/calculate`
  - Si correction retenue, passer params en `@Query` ou changer POST ; **contrat frontend Ali à adapter**, pas correction Bamse backend seule. Sinon conserver et documenter limitation.
- `POST /...`, `PATCH /...`, `PUT /...`, `GET /...` sensibles additionnels détectés par Bamse : contrat mis à jour avant changement si payload/réponse/erreur change.

Contrat versioning `fullstack` :

- `CHANGELOG.md` source `## 2.3.0 - AAAA-MM-JJ`, hyphen simple, date réelle de poussée ; `2.3.0` nouvelle version ; `2.2.0` version précédente. Trait cadratin interdit.
- `node bump_version.js --check`, `node bump_version.js --dry-run`, `node bump_version.js`, `node bump_version.js --check`.
- Cibles `bump_version.js` : `backend/package.json`, `frontend/package.json`, `frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml`, `README.md`. **Bamse** backend + **Ali** frontend selon répartition `AGENTS`.
- Cibles complémentaires fullstack : `CHANGELOG.md`, `AVIPOUL.md`, `backend/src/main.ts`, `frontend/src-tauri/Cargo.lock`, `backend/yarn.lock`, `frontend/yarn.lock`, `package-lock` éventuels, `Cargo.lock`, `Cargo.toml`, `tauri.conf.json`, `frontend/package.json`, `README`, tags seulement si inclus.
- Routes/version API Swagger `backend/src/main.ts` conservées ; version `.setVersion('2.2.0')` corrigée en version applicative dérivée de `backend/package.json` ou ajoutée au mécanisme existant, sans changer API.
- Contrat réponses/erreurs inchangé sauf corrections sécurité listées. Aucune donnée sensible ajoutée. Aucun secret dans commit/message. Si commits autorisés plus tard : Conventional Commits `type(portée): objet`, minuscules, sans numéro de version ; portées `backend`, `frontend`, `pdf`, `docs`, `scripts`, `release`.

### Ordre de travail

1. Lawibrahim consigne. Aucune implémentation par Lawibrahim.
2. **Bamse démarre les findings backend-only** qui ne changent ni payload ni rendu, sans attendre Ali. Bamse traite auth, permissions, validation, logs, JWT, exceptions, CORS backend, dépendances backend, version backend, `bump_version.js`, tests backend, Swagger backend.
3. Pour tout changement `fullstack`, contrat ci-dessus figé ; **Ali travaille frontend**, **Bamse travaille backend**, avec ordre Sayrhazi `Ali puis Bamse` si Ali doit adapter un payload/route ; sinon Bamse backend et Ali frontend séparés.
4. **Ali** corrige frontend lint, build, version, Tauri/Cargo, rendu, accessibilité, chunks, CSP frontend vérifiée ; vérification visuelle réelle.
5. Fullstack versioning après corrections ; pas propagation `2.3.0` avant contrôle `git status`, inspection diffs, version réelle de poussée, `Cargo.lock`, Swagger, `CHANGELOG`, `AVIPOUL`, README.
6. Hadji `review`, Hifadhui `security`, Zawadi `visual_qa`, contrôle `integrated`. Ne pas marquer `OK` sans vérification réelle. Corriger selon gravité `CRITIQUE`, `HAUTE`, `MOYENNE`, `FAIBLE` ou consigner limitation explicitement acceptée par propriétaire.

---

## Findings à corriger

### BAMSE - Backend et logique serveur

#### `CRITIQUE`

1. **Escalade de privilèges sur inscription publique.**  
   Source `BASELINE-AVIPOUL-001`, `.opencode/history/security-log.md`, `auth.controller.ts`, `register.dto.ts`, `auth.service.ts`.  
   - `POST /auth/inscription` public.  
   - `RegisterDto.role?: string`.  
   - `role: dto.role || 'admin'`.  
   - Un visiteur peut créer un compte `admin`; `role` arbitraire peut être persisté. **Vérifié dans sources actuelles.**  
   Correction : choisir et implémenter une protection valide. Minimum recommandé : retirer `role`, forcer rôle sûr `employe`, réserver inscription aux administrateurs authentifiés ou supprimer endpoint public ; `@IsEnum` rôles valides si `role` reste. Tests : visiteur ne peut pas créer `admin`, rôle arbitraire rejeté, inscription légitime fonctionne, accès refusé si inscription admin-only, inscription publique ne peut pas fournir `role`.  
   Gravité `CRITIQUE`, non réglée.

#### `HAUTE`

2. **Absence de limitation de débit authentification.**  
   `POST /auth/connexion`, `POST /auth/inscription`, `@nestjs/throttler` absent. Risque force brute.  
   Correction : `ThrottlerModule`, limites strictes login/register, tests rate limiting, pas secret.  

3. **`JWT_SECRET` sans valeur par défaut ni validation au démarrage.**  
   `auth.module.ts`, `jwt.strategy.ts`, `main.ts`. Si absente, JWT échoue ; app peut démarrer partiellement.  
   Correction : fail-fast explicite `JWT_SECRET` présent ; ne pas restaurer fallback ; documenter variable requise sans valeur ; tests absence + présente ; ne jamais afficher la valeur.  

4. **Données sensibles dans logs authentification.**  
   `auth.service.ts` logue `hashLength`, `hashPrefix`, `dtoPasswordLength`, email perhaps à minimiser.  
   Correction : supprimer `hashLength`, `hashPrefix`, `dtoPasswordLength`, aucun hash/mot de passe/token ; logs résultat non sensible, identifiant non sensible ou email masqué ; tests logs.  

5. **Vulnérabilités npm backend.**  
   Audit `BASELINE-AVIPOUL-001` : 27 vulnérabilités production+dev sur 293 paquets, production `yarn audit --omit=dev` : vulnérabilités `proxy-addr`, `multer`, `body-parser`, `@nestjs/core`, `sequelize`, `moment`, `qs`, etc. `VERSIONING-002` n'a change aucune dépendance.  
   Correction : inventaire versions, mises à jour NestJS/Express/Sequelize/Moment/proxy-addr/qs etc. vers versions corrigées, `resolutions` ciblées si nécessaire, vérifier `multer` direct/transitif, `yarn.lock`, typecheck, build backend, tests auth/rapports/stocks/uploads. Ne pas `npm audit fix` destructif ni perdre modifications. `backend/package.json`, `backend/yarn.lock`.  

6. **Contrôle d'accès insuffisant / IDOR.**  
   Source `BASELINE-AVIPOUL-001`. Rapports, exports, données sensibles accessibles à tout utilisateur authentifié ; certains endpoints sans `@Roles`, sans `ownership/cycle`. Exemples `rapports`, `export`, `donnees-brutes`, `sante`, `stocks`, `produits-veterinaires`, `vaccinations`, `notifications`, `recherche`, `conflits`, `jobs`, `sync`, `cycles`, `ventes`, `clients`, `finances`, `remises`, `risques`, `vaccins`.  
   Correction : matrice rôles ; `@Roles('admin'|'comptable'|'employe')` approprié ; `JwtAuthGuard` ; filtrage `user`, `cycle`, `ownership`, `cycle_id`, `user_id`, `client`, `stock`, `rapport`, `vente`, `finance`, `sante`, `validation` ; tests user A ne lit/exporte/modifie pas données user B/cycle B ; rôles autorisés fonctionnent ; `donnees-brutes` admin.  

7. **CORS / exposition Swagger / configuration sécurité backend - sous contrôle intégré.**  
   `CORS` origines codées en dur `localhost:5173`, `192.168.1.15:5173`. `Swagger` exposé si `NODE_ENV !== 'production'`. `CSP` permissif `unsafe-inline`, `unsafe-eval`, `script-src` concerne frontend servi mais configuration backend.  
   Correction : CORS origines production par env ; Swagger désactivé par défaut, activation explicite ; CSP après inventaire Ali `unsafe-inline`/`unsafe-eval`, nonces/hashes si nécessaire ; tests. Gravité `MOYENNE`, non bloquante `VERSIONING-002`.  

#### `MOYENNE`

8. **`UpdateUtilisateurDto.role` non contraint par enum.**  
   `@IsString`, rôle arbitraire. Correction `@IsEnum(['admin','comptable','employe'])`, synchroniser Swagger, tests rôle invalide rejeté, rôles valides.  

9. **JWT non révoqués après changement de mot de passe.**  
   Anciens tokens valides jusqu'à expiration 24 h. Correction `password_changed_at`, liste de révocation, version de session, vérification JWT ; invalider anciens tokens ; tests.  

10. **`AllExceptionsFilter` divulgation d'informations + `errorId` prévisible.**  
    Renvoie messages détaillés HTTP ; `errorId = Date.now().toString(36)`. Correction normaliser messages production ; message public générique internes ; pas stack/secret ; `errorId` non prévisible ; logs serveur sanitizés ; tests.  

11. **Tests automatisés backend absents.**  
    Aucune suite déclarée. Ajouter tests `AuthService`, `register/login/changePassword`, DTO, JWT revocation, `AllExceptionsFilter`, accès IDOR, CORS/throttling, version Swagger, `bump_version.js` si concerné, régressions. Ne pas inventer commande projet : utiliser commandes `sayrhazi.yaml` si test non déclaré, proposer ajout explicite.  

12. **Versioning backend / `CHANGELOG` `VERSIONING-002`.**  
    - `CHANGELOG.md` puce `À implémenter (VERSIONING-002, Bamse)` obsolète ; `VERSIONING-002` `TERMINÉ`.  
    - `CHANGELOG.md`, `README`, `AVIPOUL`, `backend/package.json`, `backend/src/main.ts`.  
    - `CHANGELOG.md` `## 2.3.0 - AAAA-MM-JJ`, hyphen simple, pas cadratin ; date réelle poussée.  
    - `backend/package.json` version `2.3.0`.  
    - `backend/src/main.ts` `.setVersion('2.2.0')`, version Swagger codée en dur ; dériver depuis `backend/package.json`, ajouter cible ou aligner `2.3.0`.  
    - `backend/yarn.lock` vérifier mentions propres du paquet applicatif si présentes, pas dépendances.  

#### `FAIBLE` - Versioning script `VERSIONING-002`, non bloquantes mais à résoudre

13. **Liens symboliques / confinement d'écriture.**  
    Node suit symlinks ; pas `fs.lstatSync(...).isSymbolicLink()`, `fs.realpathSync`, confinement sous `ROOT`, TOCTOU. Cibles `CHANGELOG.md`, cinq cibles, composants de chemin.  
    Correction : rejeter symlinks, `realpathSync`, `realpathSync(ROOT) + sep`, inclure `CHANGELOG`, vérifier composants en chemin ; tests symlink + TOCTOU.  

14. **Écritures séquentielles non atomiques.**  
    Cinq `writeFileSync` séquentiels ; erreur d'E/S peut laisser application partielle ; pas rollback/sauvegarde/`fsync`.  
    Correction : temp + `renameSync`, sauvegarde/rollback, `fsync`, ordre déterministe, tests injection erreur au nième fichier, `--check` CI.  

15. **Fidélité Cargo `[package].version`.**  
    Lorsqu'un changement survient, ligne `version` reconstruite ; perte possible commentaire inline, contenu après quote, construction non simple, `version = """..."""`, EOL mixtes normalisés. Cible `frontend/src-tauri/Cargo.toml`, vérification **Ali**.  
    Correction Bamse script + Ali vérification : remplacer uniquement valeur `version`, préserver reste de ligne + EOL, tester commentaires, suffixes, triple quotes, EOL mixtes, TOML ; `rust-version`, dépendances, autres sections intacts.  

16. **Réflexion brute d'une valeur invalide + injection de contrôle / secrets dans logs.**  
    `match[1]` accepte `\S+`, invalide inséré brut dans erreur. ANSI `ESC[31m`, `ESC[0m`, OSC, CR/LF, BOM, Unicode, long, secret accidentel possible.  
    Correction : message générique `Version invalide dans CHANGELOG.md`, ou assainissement ANSI/contrôle/longueur/secrets ; tests faux secret, injection, logs ; pas injection shell revendiqué.  

17. **Date `AAAA-MM-JJ` syntaxique, pas calendaire.**  
    `\d{4}-\d{2}-\d{2}` accepte `2026-99-99`, `2026-02-30`, `2026-13-01`, etc.  
    Correction si requis : validation calendaire UTC, recomposition `YYYY-MM-DD`, rejet dates invalides, années bissextiles ; sinon documenter contrat.  

18. **Format scan `CHANGELOG` - `FAIBLE`.**  
    - `## Non publie` ASCII sans accent non reconnu ; `## Non publié` accentué reconnu.  
    - Toute ligne `## ` autre que `## Non publié` avant version provoque `BumpError`.  
    - Un `## ` dans bloc de code changelog serait scanné comme section.  
    - `## Non publié`, insensible casse + espaces finaux, présent ou absent + ignoré.  
    - `###` non confondu. BOM début seulement. CRLF/LF. `\r` seul hors contrat.  
    Correction si requis : documenter convention `CHANGELOG`, reconnaître `Non publie`, scanner hors blocs code ; pas nécessaire pour `VERSIONING-002`, possible tâche renforcement.  

#### `FAIBLE`

19. **Qualité documentation `CHANGELOG`.**  
    - `CHANGELOG.md`, ligne `À implémenter (VERSIONING-002, Bamse)`, obsolète.  
    - `VERSIONING-002` `Raisonnement` antérieur remplacé par `REMEDIATION-001`; historique `plan-log.md` conservé.  
    - `CHANGELOG`, `README`, `AVIPOUL`, `CHANGELOG` version.  
20. **Rapports Sayrhazi / traçabilité.**  
    - Bloc contrat machine dupliqué `.opencode/resume/backend.txt` : `agent: build-back`, puis `agent: backend`. Garder un seul `agent: build-back`.  
    - Conserver `title`, `completed_at`, `summary`, `status`, `task_id`, champs requis.  
    - Findings hors périmètre ne pas effacer. Rapports `.opencode/resume`, `.opencode/history`, `.opencode/features`.  
21. **Hygiène / scope.**  
    - Changements Git préexistants hors périmètre préservés.  
    - `frontend/dist`, `Cargo.lock`, `Cargo.toml`, `tauri.conf`, `frontend/package`, `README`, `CHANGELOG`, `AVIPOUL`, `workflow.version`, `rust-version`, dépendances, secrets ne sont pas à nettoyer.  
    - `.opencode/sayrhazi.yaml` `workflow.version` `0.17.4` reste intact.  
    - `package.json`, `Cargo`, `Tauri`, `README`, `CHANGELOG`, `AVIPOUL`, version partagée nécessitent `fullstack`.  

---

### ALI - Frontend uniquement

#### `CRITIQUE`

- Aucun `CRITIQUE` frontend laissé par agents pour `VERSIONING-002`.  
- Participation `CRITIQUE` auth si backend change `RegisterDto`, rôles, routes ou réponses : adapter appels inscription, retrait `role`, accès admin, messages erreur, types. Pas implémentation serveur.  
- Participation `CRITIQUE` versioning si cibles `frontend` en `2.2.0`.  

#### `HAUTE`

1. **Lint frontend global.**  
   `yarn --cwd frontend lint` KO : **56 erreurs + 78 avertissements**. Bamse confirme aucun message ne pointe `bump_version.js`. Liste complète output + règles + fichiers à récupérer ; corriger erreurs, puis avertissements si objectif zéro ; pas supprimer règles, `eslint-disable`, checks, logs, tests, rendus. `frontend/eslint.config.js`, sources `frontend/src`, config. `yarn --cwd frontend lint` code `0`.  

2. **Version frontend `2.3.0`.**  
   `frontend/package.json`. `CHANGELOG` source `2.3.0`. `node bump_version.js` ou correction consignée. `frontend/package-lock`, `package-lock`, lockfiles si présents.  

3. **Tauri / Cargo / frontend packaging `2.3.0`.**  
   `frontend/src-tauri/tauri.conf.json`. `frontend/src-tauri/Cargo.toml`. `frontend/src-tauri/Cargo.lock`. `Cargo.toml`, `Cargo.lock`.  
   - `[package].version`.  
   - Paquet `avipoul` `Cargo.lock`.  
   - `tauri.conf.json`.  
   - `rust-version`, `workflow.version`, dépendances, autres paquets `Cargo.lock`, `frontend`, `node_modules`, `dist`.  
   - `Cargo.lock`, `Cargo.toml`, `tauri.conf`, `frontend/package`, `README`.  
   - `Cargo.lock` regenerate `cargo build` / `cargo check` dans `frontend/src-tauri`, ou correction consignée ; pas `git checkout`.  
   - `frontend/src-tauri/Cargo.toml` `rust-version = "1.77.2"`, deps intacts.  

4. **Frontend shared version `README`, `AVIPOUL`, `CHANGELOG`.**  
   - `README.md` deux mentions `**Version X**`, `**Version** : X`, `2.3.0`.  
   - `AVIPOUL.md` version applicative si présent ; ne pas toucher `workflow.version`.  
   - `CHANGELOG.md`.  
   - `backend/package.json`, `frontend/package.json`, `Cargo`, `Tauri`.  
   Scope `fullstack`, Bamse + Ali.  

5. **Build + rendu.**  
   `yarn --cwd frontend build`. Build `VERSIONING-002` passe avec avertissements ; leftovers possibles `No license field`, chunks > 500 kB, Vite notices.  
   - Corriger chunks si objectif ; code splitting, dynamic import, lazy routes, vendor chunks, assets ; pas augmenter silencieusement `chunkSizeWarningLimit`.  
   - `No license field` : ajouter `license` approprié uniquement après choix propriétaire ; pas inventer licence.  
   - Build output `frontend/dist`.  
   - `yarn --cwd frontend typecheck`.  

#### `MOYENNE`

6. **CSP permissive.**  
   `unsafe-inline`, `unsafe-eval`, `script-src`. Inventaire scripts inline, styles inline, eval, workers, CDNs, Tauri besoins, Vite. Contrat Bamse `main.ts`. Tests réels.  

7. **Rendu / accessibilité / UX existante.**  
   Ne pas casser composants, styles, responsive, thèmes. Ali vérifie rendu réel navigateur. Si findings précis lint/CSP sont les seuls connus, ne pas inventer.  

#### `FAIBLE`

8. **Cargo `[package].version` preservation.**  
   Voir finding 15.  

9. **Version displayed.**  
   Vérifier app/version UI si version `2.2.0`, `2.0.1`, `2.3.0`, `VERSION`, `package.json`, `tauri`, Swagger non pertinent. Ne pas modifier docs internes `V0.x`/`V1.x` sans tâche.  

10. **Ali scaffolding / restrictions.**  
    Créer structure neuve autorisée ; ne pas modifier fichier existant si instruction Ali stricte empêche, mais pour `REMEDIATION-001` propriétaire demande correction ; conserver logique backend Bamse.  

---

### Versioning Fullstack

1. **Source `CHANGELOG`.**  
   - Format `## X.Y.Z - AAAA-MM-JJ`.  
   - `## 2.3.0 - 2026-12-07`, hyphen simple, pas `–`.  
   - Date `AAAA-MM-JJ`, réelle de poussée. Si pushed another day, ajuster.  
   - Première section versionnée, `## Non publié` optionnel + ignoré.  
   - `2.2.0 - 2026-08-28` version précédente en section suivante.  
   - `CHANGELOG`, `README`, `AVIPOUL`, etc.  

2. **Ajouter/mettre à jour puce `VERSIONING-002`.**  
   Remplacer `À implémenter` par `Implémenté`, ne pas effacer `REMEDIATION-001`.  

3. **Propagation.**  
   - `node bump_version.js --check`.  
   - `node bump_version.js --dry-run`.  
   - `node bump_version.js`.  
   - `node bump_version.js --check`.  
   - Idempotence second `node bump_version.js`, check `0`.  

4. **Cibles `bump_version.js`.**  
   - `backend/package.json`.  
   - `frontend/package.json`.  
   - `frontend/src-tauri/tauri.conf.json`.  
   - `frontend/src-tauri/Cargo.toml`.  
   - `README.md`.  

5. **Cibles additionnelles.**  
   - `CHANGELOG.md`.  
   - `AVIPOUL.md`.  
   - `backend/src/main.ts`.  
   - `frontend/src-tauri/Cargo.lock`.  
   - `frontend/src-tauri/Cargo.toml`.  
   - `frontend/src-tauri/tauri.conf.json`.  
   - `frontend/package.json`.  
   - `backend/package.json`.  
   - `backend/yarn.lock`, `frontend/yarn.lock`, `package-lock`, `frontend/package-lock`, `Cargo.lock`.  
   - Tags seulement si explicitement inclus.  

6. **Interdits.**  
   - `workflow.version`.  
   - `rust-version`.  
   - Dépendances.  
   - Secrets.  
   - `.opencode/sayrhazi.yaml`.  
   - Scripts scan.  
   - Docs sans rapport.  
   - Commit/push/tag/release sans accord.  

---

### Contrôles et vérifications requis

Commandes projet uniquement depuis `.opencode/sayrhazi.yaml` :

- `yarn --cwd backend typecheck`
- `yarn --cwd frontend typecheck`
- `yarn --cwd frontend lint`
- `yarn --cwd frontend build`
- `yarn --cwd backend typecheck && yarn --cwd frontend typecheck`
- `yarn --cwd backend typecheck`
- `yarn --cwd frontend typecheck`
- `yarn --cwd frontend lint`
- `yarn --cwd frontend build`

Contrôles ciblés `bump_version.js`, sans faux test :

- `node --check bump_version.js`
- `node bump_version.js --check`
- `node bump_version.js --dry-run`
- `node bump_version.js --help`
- `node bump_version.js` **uniquement après autorisation explicite ou sur copie temporaire**
- `node bump_version.js --check`
- Tests `CHANGELOG` `2.3.0`, `Non publié` présent/absent, `2.3.0` + `2.2.0`, malformé, absent, invalide, BOM, CRLF, LF, idempotence.
- `git diff --check`, `git status --short`, `git diff` ciblé, vérifier `rust-version`, dépendances, `workflow.version`, secrets, modifications préexistantes.  

Sayrhazi :

- `sayrhazi check`
- Lawibrahim ne modifie pas source ; Bamse backend ; Ali frontend.  
- `review`, `security`, `visual_qa`, `integrated`.  
- `review` : findings `CRITIQUE`, `HAUTE`, `MOYENNE`, `FAIBLE` reclassés ; tests ; diff.  
- `security` : auth, permissions, données, fichiers, dépendances, secrets, injection, versioning, logs, accès.  
- `visual_qa` : navigateur réel, rendu, pages concernées, responsive si changements, version affichée, pas déduction du code.  
- `integrated` : checks complets, version check `0`, `Cargo.lock`, Swagger, `CHANGELOG`, `AVIPOUL`, README, docs, git diff, pas contrôle `En attente`.  

### Acceptation - CRITIQUE

- Aucun visiteur non admin ne peut créer `admin`.  
- Aucun `role` arbitraire inscription.  
- Aucun accès données autre utilisateur/cycle sans droit.  
- `CRITIQUE` sécurité traités et testés, pas juste documentés.  

### Acceptation - HAUTE

- Throttling auth.  
- `JWT_SECRET`.  
- Logs sans secrets.  
- Vulnérabilités backend traitées ou risque résiduel explicitement accepté par propriétaire avec preuve.  
- Accès rapports/exports/sensitive.  
- Frontend lint.  
- Build.  

### Acceptation - MOYENNE

- `role` enum.  
- JWT revocation.  
- Exceptions.  
- CORS/CSP.  
- Versioning.  
- `Cargo.lock`, Swagger, `CHANGELOG`, `AVIPOUL`, README.  
- Lint `MOYENNE`.  

### Acceptation - FAIBLE

- `VERSIONING-002` `FAIBLE-1` à `FAIBLE-5`.  
- Fidélité Cargo.  
- Format `CHANGELOG`.  
- Date calendaire si requis.  
- Logs.  
- Traçabilité rapports.  
- Chunks.  
- Findings `FAIBLE` sécurité `BASELINE`.  

### Limites

- Ne pas toucher travail préexistant.  
- Aucun test inventé.  
- Lint output complet pas contenu dans `VERSIONING-002`; relevé par Bamse mais pas par fichier/erreur.  
- Findings `BASELINE` sont signalés ; certains non revérifiés dans `VERSIONING-002`; revérifier avant correction.  
- `CRITIQUE` auth vérifié ; autres `HAUTE`/`MOYENNE`/`FAIBLE` sourcés dans archives.  
- `VERSIONING-002` `FAIBLE` restent non bloquants pour cette tâche mais à résoudre ici.  
- Propagation `2.3.0` pas appliquée.  
- `AVIPOUL.md`, `CHANGELOG`, `README`, `AVIPOUL` versioning à vérifier occurrence par occurrence.  
- Aucun commit/push.  

### Corrections exigées par Hadji - `REMEDIATION-001`

- `HAUTE-1`, `MOYENNE-1`, `HAUTE-2`, `MOYENNE-2`, `MOYENNE-3`, `MOYENNE-4`, etc. : références Hadji `.opencode/resume/review.txt`, historique `.opencode/history/review-log.md`, à lire avant correction.
- Bamse rework interrompu / terminé partiellement : `UpdateUtilisateurDto` `prenom`, `telephone`, `adresse`, `AuthService.register` `prenom`, etc. revérifier contre source réelle avant requalifier.
- Hadji revalidation `REMEDIATION-001`, puis Hifadhui, Zawadi, integrated.
- Corrections appliquées après Hadji `CORRECTIONS NÉCESSAIRES` : `UpdateUtilisateurDto` champs `prenom`, `telephone`, `adresse`, `AuthService.update`, `register` `prenom`, contrôles `ValidationPipe`, inscription, permissions ; typechecks backend, `verify:security`, `test-bump-version` / `scripts`, etc. revérifier ; ne pas prétendre verdict Hadji rendu.

---

## Archivage - TEST-SEED-001 - Comptes test agents `agent_user.seed.ts`

- Date d'archivage : 2026-12-07T13:57:34+00:00
- Motif : restauration `REMEDIATION-001`, après livraison Bamse `TEST-SEED-001`, après confirmation explicite utilisateur. Aucune perte.
- `TEST-SEED-001`, `VERSIONING-1`, `VERSIONING-2`, `REMEDIATION`, `BASELINE`, history, resume, features, source Bamse `agent_user.seed.ts`, `backend/scripts/seed-agent-users.ts`, `backend/scripts/verify-agent-user-seed.ts`, `backend/package.json`, `.env.test`, reports conservés.

### Contenu archivé

task_id: TEST-SEED-001
agent: architect
status: À IMPLÉMENTER
title: Script test-only de comptes agents et rôles pour AVIPOUL
scope: backend
agents_required: [build-back]
controls_required: [review, security, integrated]
controls: {review: En attente, security: En attente, visual_qa: Non requis, integrated: En attente}
completed_at: "2026-12-07T13:10:02+00:00"
summary: Créer `backend/src/seed/agent_user.seed.ts`, test-only idempotent, comptes E2E + agents.

- Fichier `agent_user.seed.ts`, `seedAgentUsers`, pas `seed_user_agents`. 
- Script test-only, pas production, pas `main`, pas `seedAdmin`, pas `bootstrap`. 
- Gardes `NODE_ENV=production`, `ALLOW_TEST_SEED=true`, `TEST_DATABASE_URL`, `DATABASE_URL`. Base test + dev clarification utilisateur. 
- Rôles `admin`, `employe`, `comptable`; noms agents non rôles. 
- `E2E_ADMIN`, `E2E_EMPLOYE`, `E2E_COMPTABLE`, `E2E_EMPLOYE_2`, `E2E_INACTIF`. 
- `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, `E2E_EMPLOYE_EMAIL`, `E2E_EMPLOYE_PASSWORD`, `E2E_COMPTABLE_EMAIL`, `E2E_COMPTABLE_PASSWORD`, `E2E_EMPLOYE_2_EMAIL`, `E2E_EMPLOYE_2_PASSWORD`, `E2E_INACTIF_EMAIL`, `E2E_INACTIF_PASSWORD`. 
- `ALI_EMAIL`, `ALI_PASSWORD`, `ZAWADI_EMAIL`, `ZAWADI_PASSWORD`, `HIFADHUI_EMAIL`, `HIFADHUI_PASSWORD`, `BAMSE_EMAIL`, `BAMSE_PASSWORD`, `HADJI_EMAIL`, `HADJI_PASSWORD`, `LAWIBRAHIM_EMAIL`, `LAWIBRAHIM_PASSWORD`. 
- `<AGENT>_ROLE`, `<AGENT>_ACTIF`, `E2E_RESET_PASSWORDS`, `E2E_RESET_ROLES`, `_EMAIL`, `_PASSWORD`. 
- `ZAWADI/ALI/HIFADHUI_EMAIL`, `ZAWADI/ALI/HIFADHUI_PASSWORD`. 
- `E2E_*`, `.env.test`, `.env`, `.env.*`, `.gitignore`. Pas secrets. `.test`. 
- `bcrypt`, `password_hash`, no output secret, no delete/restore, no overwrite. Existing `déjà présent`; `créé`; `mot de passe réinitialisé`; `ignoré`. 
- `findOne`, `create`, `update`, `deleted_at`, invalid role, unique, soft-delete. 
- Vérifications : `yarn backend typecheck`, `typecheck:scripts`, `verify:seed`, `verify:security`, `test-bump-version`, `git diff`. 
- Livraison Bamse : `backend/src/seed/agent_user.seed.ts`, `backend/scripts/seed-agent-users.ts`, `backend/scripts/verify-agent-user-seed.ts`, `backend/package.json`, `.env.test`, `backend.txt`, history. 
- 21 + 40 + 29. 
- Conditions `review`, `security`, `integrated`. `visual_qa` non requis. 
- Corrections utilisateur `TEST-SEED` : pas base test, app development not production, use existing DB, not separate test. 
- Findings `CRITIQUE`, `HAUTE`, `MOYENNE`, `FAIBLE`. 
- Suite `REMEDIATION`.
