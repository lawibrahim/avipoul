# Archive fullstack - REMEDIATION-001 (remplacé le 2026-12-17 pour MULTI-FERMES-001)

task_id: REMEDIATION-001
scope: fullstack
agent: build-front
status: PROPOSÉ
completed_at: "2026-12-07T10:43:23+00:00"
summary: Étape frontend terminée : lint à zéro erreur, version 2.3.0 alignée côté frontend, build sans alerte de chunk ; seul backend/package.json reste à aligner par Bamse.
agent: frontend
status: TERMINÉ
completed_at: "2026-12-07T10:43:23+00:00"
summary: Étape frontend terminée : lint à zéro erreur, version 2.3.0 alignée côté frontend, build sans alerte de chunk ; seul backend/package.json reste à aligner par Bamse.
stage_status: TERMINÉ

## Étape frontend - Ali

agent: frontend
stage_status: TERMINÉ
completed_at: "2026-12-07T10:43:23+00:00"
summary: Étape frontend terminée : lint à zéro erreur, version 2.3.0 alignée côté frontend, build sans alerte de chunk ; seul backend/package.json reste à aligner par Bamse.

- Projet : AVIPOUL (source : `project.name` dans `.opencode/sayrhazi.yaml`)
- Tâche : `REMEDIATION-001` — résolution des problèmes restants, scope `fullstack`, étape frontend d'Ali avant Bamse
- Date : 2026-12-07T10:43:23+00:00
- Agents : Ali (`build-front` / `frontend`)

### Diagnostic initial

- Lint frontend : `yarn --cwd frontend lint` en échec avec 56 erreurs et 78 avertissements (confirmé par exécution réelle et export JSON par règle et par fichier).
- Versionning : `CHANGELOG.md` annonce `## 2.3.0 - 2026-12-07`, mais `frontend/package.json`, `frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml`, le paquet `avipoul` de `Cargo.lock` et les deux mentions de `README.md` étaient encore en `2.2.0` (« [A METTRE A JOUR] » x5 au premier `node bump_version.js --check`, code 1).
- Build : `yarn --cwd frontend build` passait avec deux chunks au-dessus de 500 kB (`vendor-ui` 537,08 kB, chunk principal 571,20 kB) et l'avertissement « No license field ».
- Typecheck frontend : déjà passant avant correction.

### Findings frontend traités (plan `REMEDIATION-001`, section Ali)

1. **Lint frontend global — corrigé.** Résultat final : 0 erreur, 7 avertissements `react-refresh/only-export-components` résiduels (voir limites). Aucune règle supprimée, aucun `eslint-disable` ajouté (le commentaire existant dans `DrawerCalendar.tsx` a été retiré avec sa cause). Travaux réalisés :
   - 33 `react-hooks/set-state-in-effect` éliminés par refactoring réel : chargeurs convertis en chaînes de promesses (`.then`/`.catch`/`.finally`, aucun `setState` synchrone avant attente), états dérivés au lieu d'effets de synchronisation (`StockFormModal`, page courante dans `Clients`/`Ventes`/`Dashboard`/`Stocks`/`CycleDetail`/`ProduitsVeterinaires`), patron d'ajustement d'état pendant le rendu recommandé par React pour les réinitialisations liées aux props (`Search`, `OfflineBanner`, `DrawerCalendar`, `StockFormModal`), initialisations paresseuses (`AuthContext`, `ConnectivityContext`, `useOfflineData` avec chargeur séparé du `refetch` manuel).
   - `useAppToast` stabilisé (`useCallback` + `useMemo`) dans `AppToast.tsx` : l'objet toast était recréé à chaque rendu, ce qui interdisait d'ajouter `toast` aux dépendances sans boucle de rechargement ; les 9 `react-hooks/exhaustive-deps` restants ont ensuite été complétés.
   - `react-hooks/immutability` (`Utilisateurs.tsx`, `ProduitsVeterinaires.tsx`) : fonctions déclarées avant leur premier usage.
   - `react-hooks/purity` (`ProduitsVeterinaires.tsx`) : horodatage calculé une fois par rendu (`new Date().getTime()`) au lieu de trois `Date.now()` dans la boucle JSX.
   - `react-hooks/refs` (`AuthContext.tsx`) : suppression de l'écriture de ref pendant le rendu (comparaison sur le cache utilisateur chargé du stockage local).
   - `react-hooks/preserve-manual-memoization` (`ConnectivityContext.tsx`) : variable `role` extraite avant `useCallback`.
   - 3 `no-constant-binary-expression` (`Dashboard.tsx`) : `Number(...) ?? 0` ramené à `Number(...)`.
   - 37 variables/imports/constantes inutilisés retirés (dont `logoDark`/`logoLight`, `FiSidebar`, types de recherche, libellés morts, `Center` local de `Cycles.tsx`, `handleDeleteStock` mort).
   - 7 `no-explicit-any` typés (`User | null` dans `ProfilModal`, env typée dans `apiAuth.ts`, erreur Axios typée dans `Ventes`, inférence des éléments de navigation dans `DashboardLayout`/`SidebarMobile`).
   - `frontend/eslint.config.js` : ajout de `src-tauri/target` aux `ignores` (artefacts générés Tauri lintés par erreur, 14 faux positifs — même traitement que `dist` déjà ignoré ; aucune règle touchée).
2. **Version frontend 2.3.0 — corrigé.** `frontend/package.json` : `2.2.0` -> `2.3.0`.
3. **Tauri / Cargo 2.3.0 — corrigé.** `frontend/src-tauri/tauri.conf.json` et `[package].version` de `frontend/src-tauri/Cargo.toml` alignés en `2.3.0` (seule la valeur `version` du paquet `avipoul` modifiée ; `rust-version = "1.77.2"`, dépendances et autres sections intactes, diff vérifié). `Cargo.lock` : seule la ligne `version` du paquet `avipoul` passe à `2.3.0` (diff d'une ligne) ; `cargo metadata --no-deps --format-version 1` dans `frontend/src-tauri` sort en code 0 sans réécriture supplémentaire du lock.
4. **Version partagée README / AVIPOUL / CHANGELOG — corrigé et vérifié.** Les deux mentions applicatives de `README.md` (en-tête et informations complémentaires) sont en `2.3.0`. `AVIPOUL.md` ne contient aucune version applicative chiffrée (vérifié par recherche `2.2.0`/`2.3.0` : aucune occurrence, rien à aligner, `workflow.version` non touché). `CHANGELOG.md` est déjà conforme : première section `## 2.3.0 - 2026-12-07` (hyphen simple) et puce « Implémenté (VERSIONING-002, Bamse) » déjà présente (aucun « À implémenter » restant).
5. **Build, chunks et licence — corrigé (chunks), licence laissée en attente de décision.** `frontend/vite.config.ts` : découpage vendor affiné (`vendor-emotion`, `vendor-motion`, `vendor-ui`, `vendor-icons`, `vendor-react`, `vendor-charts` conservé) sans relever `chunkSizeWarningLimit` ; `frontend/src/App.tsx` : pages en `React.lazy` par route avec `Suspense` et repli `PageLoading` (Login et le shell restent eager). Build final sans alerte de chunk : plus gros chunk `vendor-charts` 380,77 kB, chunk principal (shell+login) 296,80 kB. L'avertissement « No license field » subsiste : aucune licence inventée, choix du propriétaire requis.
6. **CSP — inventaire fait, décision laissée à l'étape intégrée Bamse/Hifadhui.** Constats frontend réels : aucun `eval(` ni `new Function` dans `frontend/src` ; aucun script externe ou CDN dans `frontend/index.html` ; en revanche un bloc `<style>` inline dans `index.html` et l'injection de styles au runtime par Emotion/Chakra imposent `style-src 'unsafe-inline'` en l'état. `tauri.conf.json` a toujours `"csp": null`. Proposition transmise : en production, `script-src 'self'` sans `unsafe-eval` est compatible avec le code frontend actuel ; `style-src 'self' 'unsafe-inline'` doit rester tant qu'Emotion injecte ses styles. La CSP effectivement servie est côté backend (`backend/src/main.ts` lignes 51-52, périmètre Bamse, non modifié par Ali). Aucune CSP Tauri activée à l'aveugle sans test de l'application bureau.
7. **Rendu — vérifié partiellement par observation réelle.** Aucun changement visuel intentionnel (aucun composant, style ou thème modifié structurellement ; seuls les effets et le chargement paresseux des routes ont changé). Observation navigateur réelle via Playwright sur le serveur déjà en cours à `http://localhost:5173` (non démarré ni redémarré par Ali) : la page `/login` se rend correctement (titre « Bienvenue sur Avipoul », formulaire email/mot de passe, bouton « Se connecter »), console à 0 erreur (2 avertissements « future flag » React Router v7, préexistants). Les pages authentifiées n'ont pas pu être observées faute d'identifiants fournis : limite consignée, QA visuelle complète réservée à Zawadi.
8. **Fidélité Cargo `[package].version`** : côté frontend, seule la valeur a changé, le reste de la ligne et du fichier est intact (diff vérifié). Le durcissement du script `bump_version.js` (liens symboliques, écritures atomiques, réflexion de valeur invalide, date calendaire) relève des findings script de Bamse.
9. **Version affichée dans l'interface** : `ProfilModal.tsx` affiche `v{pkg.version}` importé depuis `frontend/package.json` ; elle passera donc à 2.3.0 automatiquement. Aucune autre version codée en dur dans `frontend/src` (vérifié par recherche).
10. **Contrat auth / rôles / remises — déjà conforme, aucun ajustement nécessaire.** `RegisterPayload` (frontend) ne contient que `nom`, `email`, `mot_de_passe` : aucun champ `role` n'est envoyé à `POST /auth/inscription`, et aucune interface publique n'appelle `register()` (seule sa définition existe dans `auth.service.ts`, vérifié par recherche). La création d'utilisateurs passe par la page admin `Utilisateurs` vers `/utilisateurs`, avec un menu fermé aux trois rôles existants (`admin`, `employe`, `comptable`), cohérent avec le contrat du plan. Les remises appellent déjà `POST /remises/calculate` avec `{ type_client, quantite }` (`remises.service.ts` lignes 32-33) : aucun passage en paramètres GET requis côté frontend.

### Vérifications exécutées (commandes du projet, depuis `.opencode/sayrhazi.yaml`)

- `yarn --cwd frontend lint` : Done, code 0 — 0 erreur, 7 avertissements (`react-refresh/only-export-components` uniquement).
- `yarn --cwd frontend typecheck` : Done (aucune erreur TypeScript).
- `yarn --cwd frontend build` : Done, aucune alerte de chunk ; `vendor-charts` 380,77 kB, chunk principal 296,80 kB, `vendor-ui` 263,86 kB, `vendor-react` 161,26 kB (tailles minifiées du build final).
- `node --check bump_version.js` : code 0.
- `node bump_version.js --check` et `node bump_version.js --dry-run` : code 1, avec exactement un fichier restant — `backend/package.json : 2.2.0 -> 2.3.0` — et les quatre cibles frontend/partagées déjà « INCHANGE » (`frontend/package.json`, `frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml`, `README.md`). C'est l'étape backend de Bamse, pas un écart frontend.
- `cargo metadata --no-deps --format-version 1` (dans `frontend/src-tauri`) : code 0, `Cargo.lock` inchangé au-delà de la ligne de version du paquet `avipoul`.
- `git diff --check -- frontend README.md` : code 0.
- Observation Playwright sur `http://localhost:5173` : page `/login` rendue, 0 erreur console (voir limite ci-dessous pour les pages authentifiées).
- Aucune suite de tests automatisés n'est déclarée dans le projet : aucun résultat de test n'est inventé.

### Problèmes restants classés

- `MOYENNE` — CSP : `tauri.conf.json` garde `"csp": null` et la CSP servie par le backend conserve `unsafe-inline`/`unsafe-eval` sur les scripts. Inventaire frontend transmis ci-dessus (`unsafe-eval` retirable en production côté code frontend) ; activation à décider et tester réellement avec Bamse puis Hifadhui/Zawadi avant publication.
- `MOYENNE` — `node bump_version.js --check` reste en code 1 tant que Bamse n'a pas aligné `backend/package.json` (et la version Swagger de `backend/src/main.ts`) : étape suivante du workflow, hors périmètre Ali.
- `FAIBLE` — 7 avertissements `react-refresh/only-export-components` subsistent (`AppToast.tsx`, `ConflitCell.tsx` x3, `AuthContext.tsx`, `ConnectivityContext.tsx`, `DownloadContext.tsx`) : motif « provider + hook dans le même fichier », sans effet en production (Fast Refresh concerne le développement) ; un découpage en fichiers séparés récrirait les imports de tout le frontend et sort du périmètre d'une remédiation.
- `FAIBLE` — « No license field » au build : en attente du choix de licence du propriétaire.
- `FAIBLE` — 2 avertissements console React Router (future flags v7) observés sur `/login` : dette de dépendance, sans erreur fonctionnelle constatée.
- Aucun problème `CRITIQUE` ou `HAUTE` frontend restant.

### Limites

- Aucun serveur démarré, arrêté ou redémarré par Ali : le serveur de développement déjà en cours sur `http://localhost:5173` a été observé tel quel via Playwright ; le backend (`:4000`) et le service PDF (`:8000`) n'ont pas été sollicités avec des données réelles.
- Pages authentifiées non observées (pas d'identifiants transmis) : la QA visuelle complète des pages lazy et des effets refactorisés reste à faire par Zawadi sur session connectée.
- Application bureau Tauri non lancée : la cohérence Cargo/Tauri est vérifiée par `cargo metadata` et par les diffs, pas par un lancement réel.
- Aucun commit, push, tag ou release effectué ; les modifications backend et racine préexistantes dans `git status` n'ont pas été touchées (Ali n'a modifié que `frontend/`, `README.md` et ce rapport).

### Fichiers créés ou modifiés par Ali

- `frontend/eslint.config.js` (ignore des artefacts `src-tauri/target`), `frontend/vite.config.ts` (chunks), `frontend/package.json` (version), `frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml`, `frontend/src-tauri/Cargo.lock` (version du paquet `avipoul`), `README.md` (deux mentions de version).
- `frontend/src/App.tsx` (routes lazy) et corrections d'effets/types/imports dans : `components/AppToast.tsx`, `components/OfflineBanner.tsx`, `components/ProfilModal.tsx`, `components/StockFormModal.tsx`, `components/layout/DashboardLayout.tsx`, `components/layout/SidebarMobile.tsx`, `components/search/Search.tsx`, `contexts/AuthContext.tsx`, `contexts/ConnectivityContext.tsx`, `hooks/useOfflineData.ts`, `pages/ClientDetail.tsx`, `pages/Clients.tsx`, `pages/Cloture.tsx`, `pages/CycleDetail.tsx`, `pages/Cycles.tsx`, `pages/Dashboard.tsx`, `pages/Depenses.tsx`, `pages/FactureGroupeePreview.tsx`, `pages/FacturePreview.tsx`, `pages/Login.tsx`, `pages/Parametrage.tsx`, `pages/ProduitsVeterinaires.tsx`, `pages/RapportPreview.tsx`, `pages/Rapports.tsx`, `pages/Risques.tsx`, `pages/Sante.tsx`, `pages/Stocks.tsx`, `pages/Utilisateurs.tsx`, `pages/Validations.tsx`, `pages/Ventes.tsx`, `utils/DrawerCalendar.tsx`, `utils/auth/apiAuth.ts`.
- `.opencode/resume/fullstack.txt` (cette section uniquement ; la section backend reste à Bamse).

### Suite et verdict

- Suite : Bamse démarre son étape backend (auth, permissions, `backend/package.json` en 2.3.0, Swagger, durcissement de `bump_version.js`), puis Hadji (`review`), Hifadhui (`security`), Zawadi (`visual_qa` sur session connectée) et le contrôle `integrated` (dont `node bump_version.js --check` à 0).
- Verdict Ali (frontend) : `PROPOSÉ` — étape frontend `TERMINÉ`.

---

## Étape backend - Bamse

agent: backend
stage_status: TERMINÉ
completed_at: "2026-12-08T18:01:17+00:00"
summary: Lots A à E REMEDIATION-001 traités : allowlist 4xx, logs assainis, PDF streaming borné, bump_version durci, CORS/CSP/headers centralisés, Lot E clos par acceptation propriétaire du risque npm résiduel (12 avis, 0 critique) ; contrôles complets au vert.

- Projet : AVIPOUL (source : `project.name` dans `.opencode/sayrhazi.yaml`)
- Tâche : `REMEDIATION-001` — résolution des problèmes restants, scope `fullstack`, étape backend de Bamse après Ali (`stage_status: TERMINÉ`)
- Date : 2026-12-07T11:49:34+00:00
- Agents : Bamse (`build-back` / `backend`)

### Findings backend traités

1. **CRITIQUE — escalade de privilèges sur inscription : corrigé.**
   - `RegisterDto` ne contient plus `role` ; avec `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`), un visiteur qui envoie `role` reçoit une erreur 400.
   - Nouveau `CreateUtilisateurDto` (`@IsIn(USER_ROLES)`) réservé à `POST /utilisateurs` (admin authentifié) : c'est le seul chemin qui accepte un rôle explicite.
   - `AuthService.register(dto, requestedRole?)` force `DEFAULT_PUBLIC_ROLE = 'employe'` pour l'inscription publique, rejette tout rôle invalide (`BadRequestException`) et n'utilise plus `dto.role || 'admin'`. La valeur par défaut de l'entité `User.role` passe aussi à `employe`.
   - `POST /auth/inscription` reste public mais limité en débit ; le rôle `admin` ne peut plus être obtenu par un visiteur.
2. **HAUTE — limitation de débit : corrigée.** `@nestjs/throttler` 6.8.0 installé, `ThrottlerModule` importé dans `AuthModule`, `ThrottlerGuard` + `@Throttle` sur `POST /auth/connexion` (10/min/IP) et `POST /auth/inscription` (5/min/IP).
3. **HAUTE — `JWT_SECRET` sans validation : corrigé.** `requireEnv('JWT_SECRET')` est exécuté en tête de `bootstrap()` avant toute création d'application : absence ou valeur vide = arrêt immédiat avec message explicite, aucun fallback restauré, valeur jamais affichée.
4. **HAUTE — données sensibles dans les logs : corrigé.** Suppression de `hashLength`, `hashPrefix`, `dtoPasswordLength`, des hashes et des emails dans `auth.service.ts` et `jwt.strategy.ts` ; les événements ne portent plus que `userId`, rôle et indicateurs non sensibles.
5. **HAUTE — vulnérabilités npm : réduites.** Audit initial : 29 vulnérabilités (2 low, 13 moderate, 13 high, 1 critical). Résolutions ciblées ajoutées (`qs >= 6.16.1`, `proxy-addr >= 2.0.8`, `body-parser >= 1.20.9`, `moment >= 2.31.0`, `multer >= 2.5.0`) : audit final 12 vulnérabilités (8 moderate, 4 high, 0 critical). Reste : `file-type` (2 moderate, correctif v21 ESM majeur), `@nestjs/core` (1 moderate, correctif Nest 11), `brace-expansion`/`minimatch`/`glob` (9, outillage de développement uniquement) — voir problèmes restants.
6. **HAUTE — contrôle d'accès / IDOR : corrigé par matrice de rôles.** `RolesGuard` + `@Roles` ajoutés là où ils manquaient : `stocks`, `produits-veterinaires`, `sante`, `vaccinations`, `notifications`, `recherche`, `conflits`, `jobs`, `sync` ; `rapports` (cycle PDF/HTML), `export` (cycles/clients/ventes), `finances` (`depenses/:id`), `clients` (`:id`, `:id/ventes`), `risques` (création), `parametrages` (lecture) alignés. Rapports, exports, `donnees-brutes`, remises, validations et utilisateurs restent réservés aux rôles métier adéquats (`admin`/`comptable`), `jobs` à `admin`. Les lectures nécessaires au tableau de bord et à la page Ventes (stocks, santé, vaccinations, produits, dépenses par cycle, liste clients) restent ouvertes aux trois rôles pour ne casser aucune fonctionnalité ; les suppressions opérationnelles sont réservées à `admin`/`comptable`.
7. **HAUTE / MOYENNE — CORS, Swagger, CSP : corrigés.** CORS lu depuis `CORS_ORIGINS` (défaut développement `http://localhost:5173`, plus d'adresse codée en dur) ; Swagger désactivé par défaut, activé uniquement par `SWAGGER_ENABLED=true` ; CSP `script-src 'self'` (`unsafe-inline`/`unsafe-eval` retirés), `style-src 'unsafe-inline'` conservé car les styles inline d'Emotion et des modèles PDF l'exigent (inventaire Ali).
8. **MOYENNE — `UpdateUtilisateurDto.role` : corrigé.** `@IsIn(USER_ROLES)` (`admin`, `comptable`, `employe`), doublé d'une validation serveur dans `AuthService.update`.
9. **MOYENNE — révocation JWT après changement de mot de passe : corrigée sans changement de schéma.** Le token porte une empreinte `HMAC-SHA256(JWT_SECRET, password_hash)` tronquée (`token-version.ts`) ; `JwtStrategy` la compare au hash courant et rejette tout ancien token après changement de mot de passe (comparaison à temps constant). Aucune donnée dérivable du mot de passe n'est exposée.
10. **MOYENNE — filtre d'exceptions : corrigé.** `errorId` devient un UUID imprévisible ; les erreurs 5xx renvoient toujours « Erreur interne du serveur » sans détail interne, les messages 4xx utiles sont conservés, les détails restent dans les logs serveur.
11. **MOYENNE — tests absents : contrôles exécutables ajoutés.** `backend/scripts/verify-remediation.ts` (20 contrôles : DTO, rôle forcé, révocation, filtre, `JWT_SECRET`, gardes/rôles/throttling) via `yarn --cwd backend verify:security`, et `scripts/test-bump-version.js` (29 contrôles du script de versioning). Aucune suite de tests framework n'existe dans le projet : aucun résultat de test inventé.
12. **MOYENNE / FAIBLE — versioning backend : corrigé.** `backend/package.json` passé à `2.3.0` par `node bump_version.js` ; `backend/src/main.ts` dérive la version Swagger de `backend/package.json` (`setVersion(readAppVersion())`, plus aucune version codée en dur) ; puce `REMEDIATION-001` ajoutée à `CHANGELOG.md` ; `backend/yarn.lock` ne contient aucune mention du paquet applicatif.
13. **FAIBLE 13 à 18 — `bump_version.js` durci.**
    - Confinement : `resolveSafeTarget` vérifie chaque composant avec `lstat` (symlink refusé), résout avec `realpathSync` et exige un chemin sous la racine.
    - Écritures atomiques : fichier temporaire + `fsync` + `rename`, restauration des cibles déjà écrites et nettoyage en cas d'échec.
    - Fidélité Cargo : seule la valeur `version` du `[package]` est remplacée ; commentaires, suffixe, EOL mixtes, triple quotes et chaînes littérales préservés.
    - Date réellement calendaire (rejette `2026-02-30`, `2025-02-29`, `2026-99-99`…).
    - Version invalide : message générique, aucune réflexion de la valeur brute (injection ANSI/contrôle/secret impossible).
    - Scan `CHANGELOG` : blocs de code ignorés, `Non publié`/`Non publie` insensible à la casse, BOM en tête, CRLF/LF.
14. **FAIBLE 19 / 20 — traçabilité.** `CHANGELOG.md` ne contient plus de puce « À implémenter » ; bloc contrat machine unique (`agent: build-back`) dans `backend.txt` et dans cette section.

### Corrections Hadji appliquées

- `HAUTE-1` : `UpdateUtilisateurDto` accepte désormais `prenom`, `telephone`, `adresse` en `@IsOptional()` + `@IsString()`, avec les champs déjà présents `nom`, `email`, `role`, `actif`. `role` reste `@IsIn(USER_ROLES)` ; `USER_ROLES` = `admin`, `comptable`, `employe`. `AuthService.update` persiste déjà `prenom`, `telephone`, `adresse`, sans changement de route, réponse, accès `@Roles('admin')`, `JwtAuthGuard`, `RolesGuard` ni erreurs, hors acceptation des champs valides. Swagger DTO auto synchronisé (`@ApiPropertyOptional`, pas de document manuel). Contrôles `ValidationPipe` `whitelist` `forbidNonWhitelisted` `transform`, payload réel `Utilisateurs.tsx` `{ nom, prenom, email, telephone, adresse, role }`, `role` seul, `prenom` + `telephone` + `adresse`, `role` invalide `400`, accès `401`, `403`, accès admin, `PATCH /utilisateurs/:id`, réponse inchangée.
- `MOYENNE-1` : `AuthService.register` ne teste plus `!dto?.prenom`. `nom`, `email`, `mot_de_passe` restent obligatoires. `prenom: dto.prenom`, `telephone`, `adresse` inchangés ; `prenom` facultatif et nullable. `RegisterDto.prenom` reste `@IsOptional()` + `@IsString()`, non obligatoire. `CreateUtilisateurDto.prenom` reste optionnel. Contrôles inscription sans `prenom`, avec `prenom`, `prenom` vide, inscription légitime sans `role`, `role` injection rejetée `400`, réponse sûre sans `password_hash` ni `mot_de_passe`. Si `prenom` vide reste vide, aucune restriction non demandée n'a été ajoutée.
- Verdict historique Hadji `CORRECTIONS NÉCESSAIRES` conservé dans `review.txt`; corrections exigées `HAUTE-1`, `MOYENNE-1` appliquées et contrôles backend ciblés réussis. Aucun fichier frontend ni source hors backend n'a été modifié pour cette correction ; aucun élément hors périmètre ajouté.

### Corrections Hifadhui appliquées (audit sécurité `REMEDIATION-001`)

Audit `security.txt` : verdict `CORRECTIONS NÉCESSAIRES`, `security: KO`, aucun `CRITIQUE` restant, `HAUTE-S1` (npm), `MOYENNE-S1` à `S4`, `FAIBLE-S1` à `S6`.

- `MOYENNE-S1` logs serveur : `backend/src/common/safe-log.ts` créé (`sanitizeText`, `scrubSecrets`, `safeMessage`, `safeUrl`, `safeTrace`, `maskIp`, `scrubRecord`, `safeFilename`). `AppLogger` assainit messages, métadonnées et traces ; `HttpLoggingInterceptor` journalise l'URL sans query et l'IP masquée ; `AllExceptionsFilter` journalise URL sans query, message et trace assainis ; `console.error` bruts remplacés dans `conflits.service.ts`, `cycles.service.ts`, `sync.service.ts` ; `console.log` sensibles retirés de `rapports.controller.ts`.
- `MOYENNE-S2` PDF : `backend/src/rapports/pdf-client.ts` créé ; `RapportsController` ne renvoie plus `errorBody` ni le statut externe, seulement `503` générique (`Le service de génération PDF/HTML n'est pas disponible`), avec `errorId` corrélé aux logs assainis.
- `FAIBLE-S5` : timeout `AbortSignal.timeout(10 s)`, `redirect: 'error'`, limites de taille (PDF 20 Mo, HTML 5 Mo), validation `Content-Type`, signature `%PDF-`, `Content-Disposition` sanitisé.
- `MOYENNE-S3` CSP : `connect-src` dérivé de `CORS_ORIGINS` + `PDF_SERVICE_URL` + localhost en développement seulement ; `style-src 'unsafe-inline'` conservé avec justification (Emotion/Chakra et modèles PDF), aucun `unsafe-eval`/`unsafe-inline` script. `tauri.csp` reste hors périmètre backend (Ali).
- `MOYENNE-S4` 4xx : messages assainis (secrets et contrôles retirés), 5xx génériques, `errorId` UUID.
- `FAIBLE-S1` : `UpdateUtilisateurDto` `nom`/`email` `@IsNotEmpty` + trim, `null` et `''` rejetés ; `prenom`/`telephone`/`adresse` `null` rejeté et `''` accepté pour effacement ; `AuthService.update` défensif.
- `FAIBLE-S2` : `bump_version.js` `sanitizeOutput` sur `oldVersion`, `oldValue`, `match[2]`, `parsed.version` et `result.detail` ; option inconnue non réfléchie.
- `FAIBLE-S3` : `CHANGELOG` lu via `resolveSafeTarget` ; temporaires `openSync(..., 'wx')` (O_EXCL) avec `randomUUID` ; re-vérification avant écriture ; `fsync` répertoire best-effort.
- `FAIBLE-S4` : restauration par écriture atomique + rename ; message honnête si la restauration est partielle.
- `FAIBLE-S6` : `X-XSS-Protection` retiré (obsolète) ; `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `Cache-Control: no-store` sur `/auth` et HSTS en production ajoutés.
- `HAUTE-S1` : non résolue intégralement ; les correctifs restants exigent des montées majeures (`@nestjs` 11, `file-type` 21 ESM, `brace-expansion`/`minimatch`/`glob`) et l'acceptation du propriétaire. Tâche dédiée `MONTEE-DEPENDANCES` recommandée ; aucune montée majeure aveugle réalisée.

### Vérifications exécutées

- `yarn --cwd backend typecheck` : **réussi** (`tsc --noEmit`, code 0).
- `yarn --cwd backend typecheck:scripts` : **réussi** (`tsc -p tsconfig.scripts.json --noEmit`, code 0).
- `yarn --cwd backend verify:security` : **réussi**, `40 contrôle(s) reussi(s), 0 echec(s)`, incluant `ValidationPipe`, `AuthService`, `UpdateUtilisateurDto`, `PATCH /utilisateurs/:id`, inscription `RegisterDto`, `CreateUtilisateurDto`, accès `400/401/403`, réponses sûres.
- `git diff --check` : **réussi**, code `0`, aucune erreur d'espacement.
- `git status` : inspecté, changements préexistants et travaux `REMEDIATION-001` conservés ; aucune modification frontend ni hors périmètre ajoutée par cette correction ; aucun commit, push, tag, `checkout`, `restore`, `reset`, `stash`, `clean`, serveur.
- `yarn --cwd backend verify:security` : **20 contrôles réussis, 0 échec**.
- `node --check bump_version.js` : code 0.
- `node scripts/test-bump-version.js` : **29 contrôles réussis, 0 échec** (le test symlink est signalé non exécutable sur cette machine Windows faute de privilèges ; le refus de traversée hors dépôt est vérifié).
- `node bump_version.js --check` : code **0** après propagation (avant : seule `backend/package.json` en dérive ; après : toutes cibles alignées), `node bump_version.js` idempotent.
- `yarn --cwd backend audit --omit=dev` : **12 vulnérabilités** (8 moderate, 4 high, 0 critical) contre 29 (dont 1 critical) avant résolutions.
- `git diff --check` : code 0 (seul un avertissement CRLF préexistant sur `frontend/src/pages/Cycles.tsx`, hors périmètre Bamse).
- `git status --short` : aucune modification frontend par Bamse ; les changements frontend préexistants d'Ali et du propriétaire sont conservés.
- Aucun serveur démarré, arrêté ou redémarré ; aucune base de données sollicitée ; aucun commit, push, tag ou release.
- Remédiation Hifadhui, rejouée après corrections : `yarn --cwd backend verify:security` : **52 contrôles réussis, 0 échec** (40 précédents + 12 nouveaux : assainissement logs/4xx/trace, client PDF type/taille/signature, `RapportsController` 503 sans corps externe, `UpdateUtilisateurDto` `null`/vides).
- `node scripts/test-bump-version.js` : **33 contrôles réussis, 0 échec** (29 + 4 sur l'assainissement des sorties).
- `yarn --cwd backend verify:seed` : **22 contrôles réussis, 0 échec**.
- `yarn --cwd backend typecheck` et `typecheck:scripts` : réussis.
- `yarn --cwd backend audit --omit=dev` : **12 vulnérabilités** (8 moderate, 4 high, 0 critical), inchangé ; résidu documenté.
- `node bump_version.js --check` : code `0`, cinq cibles alignées.
- `git diff --check` : code `0` ; `git status --short` : aucune modification frontend ajoutée par Bamse, travaux préexistants conservés.

### Décisions

- Inscription publique conservée mais sans rôle et limitée en débit, plutôt que suppression de la route : préserve le fonctionnement existant et satisfait l'acceptation « visiteur ne peut pas créer admin ».
- Révocation JWT par empreinte de hash plutôt que colonne `password_changed_at` : aucun changement de schéma ni migration requis, la révocation est immédiate.
- Lectures partagées par le tableau de bord laissées aux trois rôles ; seules les mutations destructives et les données financières/rapports/exports sont restreintes. Le modèle actuel est mono-exploitation sans colonnes d'ownership : un filtrage par utilisateur/cycle n'est pas applicable sans décision produit.
- `GET /remises/calculate` (qui n'aurait jamais reçu son corps de requête en GET) devient `POST /remises/calculate`, méthode déjà utilisée par le service frontend ; contrat payload inchangé.
- Résolutions npm ciblées plutôt qu'un `npm audit fix` global, et pas de montée majeure forcée (`@nestjs/core` 11, `file-type` 21) sans décision explicite.

### Problèmes restants classés

- `MOYENNE` — `file-type` 20.4.1 (2 advisories, correctif v21 ESM majeur via `@nestjs/common`) : aucun upload de fichier n'existe dans l'application ; montée majeure à décider par le propriétaire.
- `MOYENNE` — `@nestjs/core` 10.4.22 (1 advisory moderate, correctif Nest 11.1.18) : migration majeure Nest 10 vers 11 à planifier séparément.
- `FAIBLE` — `brace-expansion`, `minimatch`, `glob` : dépendances de développement (`nodemon`, `sequelize-typescript` glob) ; correctifs majeurs risqués pour l'outillage, à traiter lors d'une montée dédiée.
- `FAIBLE` — le test de refus de symlink n'a pas pu s'exécuter sur cette machine Windows (privilèges) : le code `lstat`/`realpathSync` est en place et la traversée hors dépôt est testée.
- `FAIBLE` — avertissement Yarn « No license field » : choix de licence du propriétaire, non inventé.
- `HAUTE` (résiduelle, acceptation propriétaire requise) — `HAUTE-S1` npm : 12 vulnérabilités (4 high, 8 moderate, 0 critical) ; correctifs majeurs `@nestjs` 11 / `file-type` 21 ESM / outillage dev à planifier dans une tâche `MONTEE-DEPENDANCES`. Aucune vulnérabilité `CRITIQUE`.
- `FAIBLE` (résiduelle) — le refus de symlink n'est toujours pas exercé dynamiquement sous Windows (privilèges) ; code `lstat`/`realpathSync`/`O_EXCL` en place, traversée hors dépôt testée.
- `FAIBLE` (résiduelle) — restauration en cas d'échec d'E/S multiple honnêtement best-effort : message explicite si partielle, pas de revendication transactionnelle.
- `FAIBLE` (résiduelle) — CSP `style-src 'unsafe-inline'` conservé tant qu'Emotion/Chakra et les modèles PDF injectent des styles inline ; `tauri.csp` relève du frontend (Ali), non modifié.

### Limites

- Pas de test d'intégration HTTP/base : la suite de contrôles isole les dépendances (DTO, service, stratégie JWT, filtre, métadonnées des contrôleurs) ; le comportement de bout en bout (login réel, throttling HTTP réel) reste à couvrir par Zawadi et Hifadhui.
- La matrice de rôles reflète l'interface existante et le modèle mono-exploitation ; toute restriction plus fine exigerait des colonnes d'ownership et une décision produit.
- Aucune observation navigateur (hors rôle backend) ; application Tauri non lancée.

### Fichiers créés ou modifiés par Bamse

- `bump_version.js`, `scripts/test-bump-version.js`, `CHANGELOG.md`, `backend/package.json`, `backend/yarn.lock`.
- `backend/src/main.ts`, `backend/src/common/all-exceptions.filter.ts`, `backend/src/common/constants.ts`, `backend/src/common/env.ts`, `backend/src/auth/auth.controller.ts`, `auth.module.ts`, `auth.service.ts`, `jwt.strategy.ts`, `user.entity.ts`, `utilisateurs.controller.ts`, `token-version.ts`, `dto/register.dto.ts`, `dto/create-utilisateur.dto.ts`, `dto/update-utilisateur.dto.ts`, `backend/scripts/verify-remediation.ts`.
- Contrôleurs : `alertes` (inchangé), `clients`, `common/jobs/jobs.controller.ts`, `conflits`, `export`, `finances`, `notifications`, `parametrages`, `rapports`, `recherche`, `remises`, `risques`, `sante/sante`, `sante/vaccinations`, `stocks/stocks`, `stocks/produits-veterinaires`, `sync`, `validations` (inchangé), `ventes` (inchangé), `cycles` (inchangé).
- `.opencode/resume/fullstack.txt` (cette section uniquement), `.opencode/resume/backend.txt` (suppression du bloc machine dupliqué).
- Remédiation Hifadhui : `backend/src/common/safe-log.ts` (créé), `backend/src/rapports/pdf-client.ts` (créé), `backend/src/logger/logger.service.ts`, `backend/src/logger/http.interceptor.ts`, `backend/src/common/all-exceptions.filter.ts`, `backend/src/main.ts`, `backend/src/rapports/rapports.controller.ts`, `backend/src/conflits/conflits.service.ts`, `backend/src/cycles/cycles.service.ts`, `backend/src/sync/sync.service.ts`, `backend/src/auth/dto/update-utilisateur.dto.ts`, `backend/src/auth/auth.service.ts`, `backend/scripts/verify-remediation.ts` (étendu), `bump_version.js`, `scripts/test-bump-version.js`.

### Lot A - Secrets et erreurs (ré-audit Hifadhui)

- Source : `security.txt`, ré-audit `2026-12-07T21:51:12+00:00`, `CORRECTIONS NÉCESSAIRES`, `security: KO`. Lot A = `MOYENNE-S1`, `MOYENNE-S4`, `FAIBLE-S2`. Un seul lot traité, les lots B à E ne sont pas ouverts.
- `MOYENNE-S4` 4xx : `backend/src/common/http-safe-messages.ts` créé. Allowlist de 31 messages littéraux émis par le code (`SAFE_4XX_MESSAGES`), `safeHttpError(status, response)` : 4xx littéral allowlisté uniquement, sinon message générique par statut, `errorCode` stable (`BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `TOO_MANY_REQUESTS`, `HTTP_<status>`), 5xx `INTERNAL_ERROR`. Aucun tableau de validation, `toString`, `message` brut ni corps externe réfléchi.
- `MOYENNE-S1` logs : `AllExceptionsFilter` journalise seulement `[errorId] METHOD URL-sans-query → statut` (aucun message, stack, query, body) ; `HttpLoggingInterceptor` ne journalise plus le texte d'erreur ; `scrubRecord` applique une allowlist de clés (`method`, `url`, `status`, `duration`, `ip`, `userId`, `role`, `actif`, `valid`, `context`, `service`) et masque toute autre clé. `AppLogger` assainit messages, métadonnées et traces. Call sites `auth.service.ts`, `main.ts`, `conflits.service.ts`, `cycles.service.ts`, `sync.service.ts` ne passent plus de message/stack bruts.
- `FAIBLE-S2` : déjà confirmé corrigé par le ré-audit (`sanitizeOutput`, option inconnue non réfléchie) ; non refait.
- Vérifications : `yarn --cwd backend verify:security` **57 contrôles réussis, 0 échec** (52 précédents + 6 nouveaux : message 4xx allowlisté conservé, secrets arbitraires et séquences ANSI/CRLF non réfléchis, tableau de validation non réfléchi, 429 générique, logs sans message/stack bruts, absence de drift entre la source et l'allowlist) ; `verify:seed` 22/22 ; `node scripts/test-bump-version.js` 33/33 ; `node bump_version.js --check` et `--dry-run` code 0 ; `typecheck` et `typecheck:scripts` réussis ; `git diff --check` code 0 ; `sayrhazi check` VALIDE avec alertes attendues.
- Reste Lot A : re-audit Hifadhui. Nature de `scrubSecrets` : assainissement par motifs connus, pas une garantie mathématique sur un secret arbitraire - le risque résiduel est réduit en ne journalisant plus aucun texte d'erreur non maîtrisé.
- Limites : aucun test DAST réel, symlink Windows non testable, frontend non audité (hors périmètre), lots B à E non commencés.

### Lot B - PDF

- Source : même ré-audit `security.txt` ; Lot B = `FAIBLE-S5` (taille en streaming), aspects `Content-*`/`errorId` de `MOYENNE-S2` et `FAIBLE-S6`. Un seul lot traité, lots C à E non ouverts.
- `backend/src/rapports/pdf-client.ts` : `readLimitedBody()` lit `response.body` via `getReader()`, compte `byteLength`, annule le flux (`cancel`) dès dépassement et n'accumule jamais au-delà de la limite ; `Content-Length` n'est utilisé que s'il est un entier positif valide (un en-tête absent, faux ou invalide n'exempte pas de la borne réelle) ; `PDF_MAX_PDF_BYTES` 20 Mo, `PDF_MAX_HTML_BYTES` 5 Mo ; `Content-Type` validé, signature `%PDF-` vérifiée ; `PdfServiceTimeoutError` distingue un délai dépassé.
- `postJsonToPdfService` : `AbortSignal.timeout(10 s)`, `redirect: 'error'`, erreurs de délai/annulation mappées sans détail externe.
- `RapportsController` : `forwardPdf`, `forwardHtml`, `sendExternalError` ; `503` générique si service indisponible, `504` générique si délai dépassé ; en-tête `X-Error-Id` (UUID) sur les erreurs ; aucun corps, statut ou trace du service PDF renvoyé ; `safeFilename` pour `Content-Disposition`.
- Vérifications : `yarn --cwd backend verify:security` **61 contrôles réussis, 0 échec** (57 précédents + 4 : streaming annulé avant la fin, variantes `Content-Length` absent/invalide/faux/trop grand, timeout mappé `504` avec `X-Error-Id`, succès PDF avec en-têtes sûrs) ; `verify:seed` 22/22 ; `node scripts/test-bump-version.js` 33/33 ; `node bump_version.js --check` et `--dry-run` code 0 ; `typecheck` et `typecheck:scripts` réussis ; `git diff --check` code 0 ; `sayrhazi check` VALIDE avec alertes attendues.
- Reste Lot B : re-audit Hifadhui. Limites : aucun appel réel au service PDF (rendu non inféré), pas de test DAST, frontend non audité, lots C à E non commencés.

### Lot B - rework après verdict Hifadhui (`CORRECTIONS NÉCESSAIRES`)

- Source : `plan.txt`, « Lot B - verdict Hifadhui » et « Prochain lot - Lot B rework ». Lot A non rouvert ; Lot C non ouvert.
- `MOYENNE-LB1` : le timeout/abandon pendant `reader.read()` est désormais attrapé dans `readLimitedBody`, le flux annulé, puis remonté en `PdfServiceTimeoutError` ; `forwardPdf`/`forwardHtml` répondent `504` générique avec `X-Error-Id` (et non plus `503`). Erreur de flux non-abort : message interne générique, jamais le message externe.
- `MOYENNE-LB2` : MIME strict par égalité exacte après `split(';')`, `trim`, minuscules (`application/pdf`, `text/html`). Les variantes `application/pdfx`, `xapplication/pdf`, `application/pdf-malicious`, `application/pdfmalicious`, `application/pdfevil`, `text/htmlx`, `xtext/html`, `text/htmle`, `text/html-malicious`, `text/htmlmalicious` sont rejetées ; `application/pdf; charset=binary`, `application/pdf;`, `text/html; charset=utf-8` acceptées.
- `FAIBLE-LB1` : corps libéré (`response.body.cancel()`, best-effort) sur rejet anticipé (statut non ok, MIME invalide, `Content-Length` trop grand) ; `releaseLock` protégé en `finally` ; aucun message d'erreur externe propagé.
- `FAIBLE-LB2` : contrôle avant accumulation (`value.byteLength > maxBytes || total + value.byteLength > maxBytes`), annulation immédiate ; un chunk unique surdimensionné et un cumul dépassant la limite sont rejetés, une taille exacte reste acceptée.
- Vérifications : `yarn --cwd backend verify:security` **66 contrôles réussis, 0 échec** (61 précédents + 5 : MIME strict, timeout pendant la lecture, timeout du corps via contrôleur `504` + `X-Error-Id`, annulation du corps sur rejet anticipé, comptage par chunk) ; `verify:seed` 22/22 ; `node scripts/test-bump-version.js` 33/33 ; `node bump_version.js --check` et `--dry-run` code 0 ; `typecheck` et `typecheck:scripts` réussis ; `git diff --check` code 0 ; `sayrhazi check` VALIDE avec alertes attendues.
- Reste : re-audit Hifadhui du Lot B ; ne pas ouvrir le Lot C avant son verdict.

### Lot C - `bump_version` atomicité, temporaires et sorties

- Source : `plan.txt`, Lot B `VALIDÉ` puis « Prochain lot - Lot C ». Lots A et B non rouverts ; lots D et E non ouverts.
- `FAIBLE-S3` temporaires : `writeFileAtomically` nettoie désormais le fichier temporaire si `writeFileSync`, `fsyncSync`, `closeSync` ou `renameSync` échoue (fermeture best-effort, `unlinkSync` du temp garanti), et re-vérifie le confinement juste avant le `rename`.
- `FAIBLE-S4` atomicité/rollback : `writeTargetsAtomically` expose des détails structurés (`appliedTargets`, `unrestoredTargets`, `restoreFailed`, `partialApplication`) ; la restauration se fait par écriture atomique + `rename` ; si une restauration échoue, le message liste les cibles non restaurées sans revendiquer un rollback total (« restauration partielle »).
- `TOCTOU` : verrou d'écriture `.bump_version.lock` créé en `O_EXCL` (`acquireLock`), libéré en `finally` ; verrou résiduel = erreur explicite. Concurrence réduite, pas éliminée.
- `FAIBLE-S2` sorties : `sanitizeOutput` (ANSI/OSC/contrôles/BOM/CRLF/Unicode/truncate) appliqué aux détails et aux messages ; l'erreur `BumpError` imprimée est assainie et bornée ; une erreur inattendue n'affiche plus son message brut.
- Vérifications : `node scripts/test-bump-version.js` **36 contrôles réussis, 0 échec** (33 + 3 en sandbox : verrou présent => code 2 sans changement, verrou retiré après succès, échec d'écriture => temporaires nettoyés et première cible restaurée avec détails) ; `yarn --cwd backend verify:security` 66/66 ; `verify:seed` 22/22 ; `node bump_version.js --check` et `--dry-run` code 0 ; `typecheck` et `typecheck:scripts` réussis ; `git diff --check` code 0 ; `sayrhazi check` VALIDE avec alertes attendues.
- Reste : re-audit Hifadhui du Lot C. Limites : symlink Windows non testable ; échec simultané d'écriture et de restauration non simulé sur disque réel ; `TOCTOU` réduit par verrou et re-vérification, pas éliminé.

### Lot D - CSP, CORS et en-têtes (partie backend)

- Source : `plan.txt`, Lot D = `MOYENNE-S3`, `FAIBLE-S6`. `tauri.csp`, le CSP Tauri et le rendu frontend relèvent d'Ali : non touchés. Lot C non rouvert ; Lot E non ouvert.
- `backend/src/common/http-security.ts` créé (fonctions pures testables) :
  - `parseCorsOrigins` : liste explicite, **`*` rejeté** (credentials actifs), origines http(s) validées et normalisées, doublons retirés, défaut développement `http://localhost:5173`.
  - `buildConnectSrc` : origines CORS + origine du service PDF + localhost uniquement hors production.
  - `buildCspContent` : `script-src 'self'` (ni `unsafe-inline` ni `unsafe-eval`), `style-src 'self' 'unsafe-inline'` conservé et justifié (Emotion/Chakra et modèles PDF), `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `img`/`font` explicites.
  - `buildSecurityHeaders` : plus de `X-XSS-Protection` (obsolète), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `COEP`, `CORP`, `Cache-Control: no-store`, HSTS en production uniquement.
- `main.ts` : CORS avec `credentials`, méthodes et en-têtes allowlistés, `maxAge` ; en-têtes appliqués à toutes les réponses ; `Pragma: no-cache` sur `/auth`.
- Vérifications : `yarn --cwd backend verify:security` **69 contrôles réussis, 0 échec** (66 + 3 : rejet du wildcard CORS et validation des origines, CSP stricte et `connect-src` par environnement, en-têtes durcis avec HSTS production seulement) ; `verify:seed` 22/22 ; tests `bump_version` 36/36 ; `--check`/`--dry-run` code 0 ; `typecheck` et `typecheck:scripts` réussis ; `git diff --check` code 0 ; `sayrhazi check` VALIDE avec alertes attendues.
- Reste : re-audit Hifadhui du Lot D. Limites : `style-src 'unsafe-inline'` conservé tant qu'Emotion/Chakra et les modèles PDF injectent des styles (retrait non testé, frontend hors périmètre) ; `tauri.csp` et le rendu navigateur relèvent d'Ali/Zawadi ; aucun test Tauri réel.

### Lot E - Dépendances (`HAUTE-S1`, acceptation propriétaire)

- Source : `plan.txt`, Lot E. Inventaire réel `yarn --cwd backend audit --omit=dev` : **12 vulnérabilités** (`4 high`, `8 moderate`, `0 critical`, 296 paquets) : `file-type` x2 (correctif v21 ESM), `@nestjs/core` x1 (correctif Nest 11.1.18), `brace-expansion` x5, `minimatch` x2, `glob` x1 (outillage de développement `nodemon`/`sequelize-typescript`).
- **Décision du propriétaire (2026-12-08) : acceptation explicite du risque résiduel.** Aucune montée majeure effectuée, aucune dépendance modifiée dans ce lot, pas de `audit fix` destructif. Une tâche `MONTEE-DEPENDANCES` pourra reprendre Nest 11+/`file-type` 21/outillage plus tard.
- Justification : aucun avis `critical` ; `file-type` n'est exploitable que via un upload de fichier (aucun endpoint d'upload dans l'application) ; l'avis `@nestjs/core` n'a pas d'exploit prouvé dans l'app ; les autres concernent l'outillage de développement local.
- Contrôles complets de fin de séquence : `yarn --cwd backend typecheck` réussi ; `yarn --cwd backend typecheck:scripts` réussi ; `yarn --cwd backend verify:security` **69/69** ; `yarn --cwd backend verify:seed` **22/22** ; `yarn --cwd frontend typecheck` réussi ; `yarn --cwd frontend lint` **0 erreur, 7 avertissements** `react-refresh/only-export-components` ; `yarn --cwd frontend build` réussi ; `node scripts/test-bump-version.js` **36/36** ; `node bump_version.js --check` et `--dry-run` code 0 ; `git diff --check` code 0 ; `sayrhazi check` VALIDE avec alertes attendues (`visual_qa`, `integrated`, version Sayrhazi).
- Reste : re-audit Hifadhui (le risque `HAUTE-S1` est accepté, pas corrigé ; `security` ne peut être `OK` que sur son verdict), Hadji, Zawadi, `integrated`.
- Limites : les 12 avis restent techniquement présents ; acceptation propriétaire consignée, pas une correction. Frontend non modifié par Bamse.

### Suite et verdict

- Suite : re-audit **Hifadhui** des Lots C, D et E (Lot E avec risque résiduel accepté par le propriétaire) ; revue **Hadji**, QA visuelle **Zawadi**, puis contrôle `integrated`.
- Verdict Bamse (backend) : `TERMINÉ` pour les lots A à E ; `HAUTE-S1` reste techniquement présent mais son risque est accepté par le propriétaire, et `security` attend le verdict de Hifadhui.


---

