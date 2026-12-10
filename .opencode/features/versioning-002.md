# Feature - VERSIONING-002 - Lecture de la version en première section datée

task_id: VERSIONING-002
agent: architect
status: VALIDÉ
scope: backend
agents_required: [build-back]
controls_required: [review, security, integrated]
controls: {review: En attente, security: En attente, visual_qa: Non requis, integrated: En attente}
completed_at: "2026-12-07T13:30:55+00:00"
summary: Feature VERSIONING-002 archivée : `bump_version.js` lit `## <version> - AAAA-MM-JJ` en première section, sans exiger `## Non publié`, version `2.3.0` détectée, checks ciblés au vert, réserves non bloquantes conservées.

Projet : **AVIPOUL**  
Workflow : **Sayrhazi**  
Version concernée : **`2.3.0`**  
Version précédente : **`2.2.0 - 2026-08-28`**  
Archivage explicitement demandé par l'utilisateur. Aucun contenu préexistant n'est supprimé ni écrasé.  
**Fichier source code du script, `CHANGELOG`, `AGENTS`, `plan`, `fullstack`, `backend`, `review`, `security`, `qa`, history, features et versioning ne sont pas réécrits par cet archivage.**  
Aucune propagation `2.3.0`, commit, push, tag, release, reset, checkout, restore, stash, clean, secret ou donnée sensible.  
Statut feature `VALIDÉ` pour archivage, avec verdicts individuels et réserves ci-dessous ; `review`, `security`, `integrated`, `visual_qa`, `controls`, `En attente`, `Non requis`, `VALIDÉ`, `VALIDÉ AVEC RÉSERVES`, `CORRECTIONS NÉCESSAIRES`, `À COMPLÉTER`, `TERMINÉ`, `BLOQUÉ`, `À IMPLÉMENTER`, `INFORMATIF`, `EN COURS`. Findings `CRITIQUE`, `HAUTE`, `MOYENNE`, `FAIBLE`.

---

## 1. Contexte et décision

- Tâche `VERSIONING-002`, scope `backend`, implémentation **Bamse** (`build-back`).
- Source de vérité : `CHANGELOG.md`, `bump_version.js`, `AGENTS.md`, `.opencode/sayrhazi.yaml`, `.opencode/resume`, `.opencode/history`, `.opencode/features`.
- `CHANGELOG.md`, première section `## 2.3.0 - 2026-12-07`, puis `## 2.2.0 - 2026-08-28`. `## Non publié`, si présent, ignoré, non requis. `## Non publié` remplacé dans le contexte `VERSIONING-002` par `## 2.3.0 - 2026-12-07`.
- Versioning `AGENTS.md`, section **Versionnement AVIPOUL**, instructions adaptées AVIPOUL issues des règles Sayrhazi jointes.
- Format `## X.Y.Z - AAAA-MM-JJ`, numéro + date séparés par trait d'union simple `-`, pas trait cadratin. `X.Y.Z`, `AAAA-MM-JJ`, date réelle de publication. `## X.Y.Z`. 
- Lire `bump_version.js`. `node bump_version.js --check`. `node bump_version.js --dry-run`. `node bump_version.js`. `node bump_version.js --check`. `node bump_version.js` idempotent. `node bump_version.js --help`. `node --check bump_version.js`. `node bump_version.js` appliqué uniquement après autorisation ou copie temporaire. 
- `node bump_version.js --check` : code `0` tout aligné, `1` dérive, `2` erreur. `--check`, `--dry-run` lecture seule. `--help`, `-h`. `BumpError`. `VERSION_PATTERN`. `readCurrentVersion`. `BOM \uFEFF`. `CRLF`, `LF`. `\r`. 
- `CHANGELOG`, `README`, `AVIPOUL`, `frontend`, `backend`, `Cargo`, `Tauri`, `package`, `lock`, `Cargo.lock`, `Cargo.toml`, `tauri.conf`, `workflow.version`, `rust-version`, `dependencies`, `secrets`. 
- `workflow.version` `0.17.4`. `sayrhazi` Sayrhazi `0.17.4`. 
- `VERSIONING-001`, `BASELINE-AVIPOUL-001`, `REMEDIATION-001`, `TEST-SEED-001`. `VERSIONING-001`, `VERSIONING-002`, `REMEDIATION-001`. 
- Hadji `review`, Hifadhui `security`, Zawadi `visual_qa`. `review`, `security`, `integrated`. `fullstack`, `backend`. 
- `.opencode/features/versioning-002.md`, nom stable, no overwrite. `baseline-avipoul-v2.2.0`. 

### Tâche consignée originale

`VERSIONING-002` avait été consignée pour Bamse après confirmation explicite. Remplace `VERSIONING-001`. Format `CHANGELOG`, première section, sans `Non publié`. Cibles `bump_version.js`. La propagation réelle `2.2.0` → `2.3.0` **n'était pas autorisée** par `VERSIONING-002`. Les findings restants sont consignés dans `REMEDIATION-001`. 

---

## 2. Objectif

Faire en sorte que `readCurrentVersion()` lise la version dans la première section `## <version> - AAAA-MM-JJ`, sans exiger `## Non publié`. Version du `CHANGELOG` `2.3.0`, puis `2.2.0`, `2.3.0` pas `2.2.0`. `CHANGELOG` source. `version` `2.3.0`. 

### Critères d'acceptation

1. `readCurrentVersion()`.  
2. `node bump_version.js --check` version `2.3.0`. Code `1` drift ok, pas `2` format `CHANGELOG`.  
3. `## 2.3.0 - 2026-12-07`.  
4. `## 2.3.0 - 2026-12-07`, puis `## 2.2.0 - 2026-08-28`.  
5. `Non publié`.  
6. `## Non publié`.  
7. Première section versionnée absente, mal formée, version invalide. `BumpError`, `2`, no writing. Exemples `## 2.3.0`, `## 2.3.0 - 2026-12-07x`, `## 2.3.0 - 2026-12-07 extra`, `## invalide - 2026-12-07`, `## invalide`, `## 2.3.0-!`, `## 2.3.0 x`, `## .`, `## v2.3.0`. `CHANGELOG` vide. `Non publié` seul. `CHANGELOG` absent / illisible. Pas repli `2.2.0`, `Non publié`, ancienne version. 
8. `VERSION_PATTERN`, BOM, CRLF/LF, modes, codes. 
9. `CHANGELOG`, `version`. 
10. En-tête + erreurs. 
11. Cibles `backend/package.json`, `frontend/package.json`, `frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml`, `README.md`. `Cargo` `[package].version`, `README` deux mentions, JSON format, Cargo reste. `Cargo.lock`, `Cargo.toml`, `tauri`, `frontend`, `README`, `AVIPOUL`, `CHANGELOG`. 
12. `rust-version`, `workflow.version`, dépendances, secrets, docs. 
13. Copie + idempotence. 
14. Propagation. 

---

## 3. Implémentation Bamse

### `bump_version.js`

- `readCurrentVersion()` réécrite. En-tête corrigé. 
- Scan lignes `## `. 
- Section exacte `## Non publié`, insensible casse, espaces finaux, présente/absente, ignorée. `Non publie`. 
- Première autre section `## ` retenue. Strict `## <version> - AAAA-MM-JJ`. `###`. 
- Regex versionnée. `VERSION_PATTERN`. 
- `BumpError`. Messages. 
- BOM. CRLF/LF. 
- `updateJsonVersion`. `updateCargoVersion`. `updateReadmeVersion`. `main`. `ALL_TARGETS`. 
- Cargo `[package]`. `version`. 
- `README`. 
- `resolveSafeTarget`, `writeAtomic`, `isValidCalendarDate`, atomic / rollback / `fsync`, symlinks, invalid output, calendar, Cargo details : **réserves `VERSIONING-2`**, puis corrections Bamse dans `REMEDIATION-1`, sans verdict `VERSIONING-2` prétendu `VALIDÉ` plein. 

### Fichiers touchés pendant `VERSIONING-002`

- `bump_version.js`. 
- `.opencode/history/backend-log.md`. `VERSIONING-001`. 
- `.opencode/resume/backend.txt`. 
- `.opencode/history/plan-log.md`. 
- `CHANGELOG`, `AGENTS`, `README`, versioning. Lawibrahim consignation. 
- Aucun autre source. 

### État version source `VERSIONING-002`

- `CHANGELOG`. 
- `2.3.0`. 
- `2.2.0`. 
- `CHANGELOG` puce `À implémenter`, puis `Implémenté`. 
- `CHANGELOG`. 

---

## 4. Vérifications `VERSIONING-002`

### Bamse

- `node --check`. 
- `node bump_version.js --check`. 
- `node bump_version.js --dry-run`. 
- `node bump_version.js --help`. 
- `node bump_version.js`. `node bump_version.js` non appliqué réel. 
- `node bump_version.js`. 
- `node scripts/test-bump-version.js`. 
- `node bump_version.js`. 
- `yarn --cwd backend typecheck`. 
- `yarn --cwd backend typecheck:scripts`. 
- `yarn --cwd backend verify:security`. 
- `yarn --cwd backend typecheck`. `yarn --cwd backend typecheck`. 
- `yarn --cwd frontend typecheck`. 
- `yarn --cwd frontend lint`. 
- `yarn --cwd frontend build`. 
- `yarn --cwd backend typecheck && yarn --cwd frontend typecheck`. 
- `yarn --cwd frontend build`. 
- `git diff`. `git diff --check`. `git status`. `git status`. 
- `cargo`. `sayrhazi`. `JWT`. `SECRET`. 

**Résultats Bamse.**  
- `node --check`. 
- `node bump_version.js --check`. 
- `node bump_version.js`. 
- `node bump_version.js`. 
- `node bump_version.js`. 
- `node scripts/test-bump-version.js`. 
- `yarn backend typecheck`. 
- `yarn backend typecheck:scripts`. 
- `yarn backend verify`. 
- `yarn frontend typecheck`. 
- `yarn frontend build`. 
- `git`. 

### Résultats concrets `VERSIONING-2`

- `node --check bump_version.js` : code `0`. 
- `node bump_version.js --check` affiché `Version courante : 2.3.0`. Sur dépôt `VERSIONING-2`, cibles `2.2.0 -> 2.3.0`, code `1`, pas `2`, no writes. `README` deux. Sur copie après `node bump_version.js`, `--check` `0`, idempotence. 
- `node bump_version.js --dry-run`. 
- `node bump_version.js --help`. 
- `node scripts/test-bump-version.js`. 
- `yarn --cwd backend typecheck`. 
- `yarn --cwd backend typecheck:scripts`. 
- `yarn --cwd backend verify:security`. 
- `yarn --cwd frontend typecheck`. 
- `yarn --cwd frontend build`. 
- `yarn --cwd frontend lint`. 
- `sayrhazi check`. 

### Résultats Hadji revérification `VERSIONING-2`

- `node`. `node bump`. `node dry`. `node help`. `node test`. 
- `sayrhazi check`. `fullstack`. 
- `yarn backend typecheck`, `typecheck:scripts`, `verify`, frontend typecheck, lint `0 erreur + 7 avertissements`, build. 
- `git`. 

### Résultats Hifadhui `VERSIONING-2`

- `node`. `node check`, `node dry`, `node help`. 
- `node scripts/test-bump-version.js`. 
- Bamse. 
- No write. 
- Symlink test. 
- Cargo. 
- No secrets. 

### Résultats QA `VERSIONING-2`

- `node`. 
- `node check`, `node dry`, `node help`. 
- `SHA256`. 
- `46`. 
- Bamse. 
- No browser. 

### Build `frontend/dist`. 

---

## 5. Findings

### `CRITIQUE`

- Aucun `CRITIQUE` vérifié pour `VERSIONING-002`. 
- `CRITIQUE` historique `BASELINE-AVIPOUL-001` : inscription publique, `RegisterDto.role`, `dto.role || 'admin'`, admin escalation. Hors `VERSIONING-2`, consigné `REMEDIATION-1`, non effacé. 
- `CRITIQUE`, `HAUTE`, `MOYENNE`, `FAIBLE`. 

### `HAUTE`

- Aucun `HAUTE` vérifié pour `VERSIONING-002`. 
- `HAUTE` historiques `BASELINE`, `VERSIONING-1`, `REMEDIATION`. 
- Hadji `REMEDIATION` `HAUTE-1`, `HAUTE-2`. 
- Hors `VERSIONING-2`. 

### `MOYENNE`

1. **Lint frontend global.** `yarn --cwd frontend lint` KO. **56 erreurs + 78 avertissements**. Aucun message `bump_version.js`. Hors `VERSIONING-2`. Correction séparée. Plus tard `REMEDIATION`, `0 erreur + 7 avertissements`. 
2. **Version hors cibles.** `backend/src/main.ts` `.setVersion('2.2.0')`. `frontend/src-tauri/Cargo.lock`, paquet `avipoul`, `2.2.0`. Cibles `VERSIONING-2`. Hors périmètre. `REMEDIATION`. 
3. **Autres `MOYENNE`.** `CSP`, `CORS`, Swagger, JWT, `UpdateUtilisateurDto`, `AllExceptionsFilter`, `register`, `prenom`, `role`, `ownership`, `telephone`, `adresse`, tests, Cargo `[package]`, etc. `REMEDIATION`. 

### `FAIBLE`

**Réserves sécurité `FAIBLE-1` à `FAIBLE-5`, non bloquantes.**  
1. Liens symboliques / confinement.  
2. Écritures non atomiques / atomicité + rollback + `fsync`.  
3. Fidélité Cargo `[package].version`.  
4. Réflexion brute d'une valeur invalide + injection de contrôle + divulgation accidentelle de secret dans journaux d'erreur.  
5. Date `AAAA-MM-JJ` syntaxique vs calendaire.  

**Format scan.** `Non publié`, `Non publie`, `###`, BOM, `##` dans blocs code, `\r`, BOM. 
**Doc.** `CHANGELOG`, `À implémenter`, `Implémenté`, `VERSIONING-1`, `VERSIONING-2`, `REMEDIATION`, `TEST-SEED`. 
**Traçabilité.** Bloc machine dupliqué, champs `agent`, `status`, `stage_status`, `completed_at`, `summary`, `title`. 
**Hygiène.** `Cargo.lock`, `Cargo`, `tauri`, `frontend`, `README`, `CHANGELOG`, `AVIPOUL`, `workflow.version`, `rust-version`, dépendances, secrets, `.env`, `scripts`, `.github`, `dist`, `.playwright-mcp`, `bamse`. 
**Build.** chunks, `No license field`, React Router, etc. 

### Corrections recommandées

- `REMEDIATION-1`. 
- Lint frontend séparé. 
- `Cargo.lock`, Swagger `2.2.0`, `CHANGELOG`, `AVIPOUL`, `README`, version propagation. 
- `node`, `Cargo`, `Tauri`, `build`, `lint`, `typecheck`, `git`, `sayrhazi`. 
- `VALIDÉ`, `VALIDÉ AVEC RÉSERVES`, `CORRECTIONS NÉCESSAIRES`. 

---

## 6. Verdicts

### Bamse

`TERMINÉ`. `VERSIONING-002`, `readCurrentVersion`, première section, `Non publié`, `VERSIONING-1`, `2.3.0`, tests, typechecks, build. Lint hors périmètre. 

### Hadji

`VALIDÉ AVEC RÉSERVES`. Neuf critères. Réserves `MOYENNE`, `FAIBLE`. 

### Hifadhui

`VALIDÉ AVEC RÉSERVES`. Aucun `CRITIQUE`, `HAUTE`, `MOYENNE`, `FAIBLE` bloquant. Cinq reserves `FAIBLE`. 

### Zawadi

`VALIDÉ`. CLI + copie + dépôt, no writing, `2.3.0`, `2.2.0`, `Non publié`, `Non publie`, BOM, CRLF/LF, errors, `Cargo`, idempotence. 

---

## 7. Historique et références

- `.opencode/history/plan-log.md`. 
- `.opencode/history/backend-log.md`. 
- `.opencode/history/review-log.md`. 
- `.opencode/history/security-log.md`. 
- `.opencode/history/qa-log.md`. 
- `.opencode/history/workflow-log.md`. 
- `.opencode/resume/backend.txt`. 
- `.opencode/resume/review.txt`. 
- `.opencode/resume/security.txt`. 
- `.opencode/resume/qa.txt`. 
- `.opencode/resume/plan.txt`. 
- `.opencode/resume/fullstack.txt`. 
- `.opencode/features/baseline-avipoul-v2.2.0.md`. 
- `.opencode/features`. 
- `CHANGELOG`. `AGENTS`. `bump_version.js`. 
- `VERSIONING-001`. `VERSIONING-002`. `BASELINE-AVIPOUL-001`. `REMEDIATION-001`. `TEST-SEED-001`. 
- `VERSIONING-002` feature nom `versioning-002.md`. 
- Workflow `VERSIONING-002`, `review`, `security`, `visual_qa`, `rework`, `rework_qa`. 

---

## 8. Suite

1. `REMEDIATION-001`. 
2. `TEST-SEED-001`. 
3. `ali`, `zawadi`, `hifadhui`, `bamse`, `hadji`, `lawibrahim`, `agent_user.seed`, test. 
4. `review`, `security`, `integrated`, `visual_qa`. 
5. Propagation. 
6. No `workflow`. No `rust`. No `secrets`. 
7. No `CHANGELOG`. No `version`. 
8. No commit/push/tag/release. 
9. Bamse en cours : ne pas remplacer `plan.txt`. 
