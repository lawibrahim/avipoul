# Baseline AVIPOUL v2.2.0

task_id: BASELINE-AVIPOUL-001
agent: architect
status: INFORMATIF
scope: backend
completed_at: "2026-12-01T12:56:04+00:00"
summary: Baseline documentaire de l'état livré d'AVIPOUL avant intégration complète du workflow Sayrhazi et avant nouvelles évolutions.

## Contexte

- Projet : AVIPOUL (`project.name` dans `.opencode/sayrhazi.yaml`).
- Date de baseline : 2026-12-01T12:56:04+00:00.
- Versions applicatives observées : backend `2.2.0` (`backend/package.json`), frontend `2.2.0` (`frontend/package.json`), Tauri `2.2.0` (`frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml`).
- Écart documentaire observé : `README.md` affiche `Version 2.0.1` (en-tête et section Informations complémentaires).
- Historique git : 62 commits au moment de la baseline. Références récentes : `f085429` bump v2.2.0, `f9741a4` page Rapports/pesées hebdomadaires/fixes UI, `06da2fd` stocks par cycle/produits vétérinaires inter-cycles/transfert résidus, `27cc6a1` mode hors ligne/sync/conflits/multi-appareils.
- État Sayrhazi avant baseline : `.opencode/resume/`, `.opencode/history/`, `.opencode/features/` vides ; `sayrhazi.yaml` et `AGENTS.md` renseignés et contrôlés lors de la configuration initiale.

## Périmètre livré (observé par code/historique, non revalidé par exécution)

### Cœur métier
- Cycles de production : création, phases, détail, clôture, bilan financier, rapport PDF.
- Stocks : mouvements d'aliments/vaccins/litière, produits vétérinaires, stocks par cycle, transfert automatique des résidus (commit `06da2fd`).
- Santé : mortalité quotidienne, vaccinations, pesées hebdomadaires (commit `f9741a4`).
- Finances : dépenses par catégorie, calculs de coût/revenu/marge/coût par poulet/seuil de rentabilité.
- Ventes et clients : ventes, catégories de produits, clients typés, statuts de paiement, factures individuelles/groupées, remises par type client et volume.
- Alertes et risques : alertes stock/mortalité/péremption, journal des risques.

### Plateforme et exploitation
- Authentification JWT, rôles admin/employé/comptable, guards et gestion utilisateurs.
- Exports CSV : cycles, clients, ventes, données brutes.
- Rapports PDF : service Python FastAPI + Jinja2 + WeasyPrint (`pdf-service/`).
- Application de bureau : packaging Tauri Windows.
- Mode hors ligne/synchronisation : cache IndexedDB, file de synchronisation, gestion des conflits, support multi-appareils (commit `27cc6a1`, modules `frontend/src/db/*`, `backend/src/sync/*`, `backend/src/conflits/*`). Niveau réel à qualifier lors des prochaines évolutions.
- Téléchargements avec progression et dialogue Enregistrer sous (commits `6364a9d`, `7aed8ef`).
- Page Rapports (commit `f9741a4`).

## Périmètre en cours / incertain

- **Offline/sync** : implémentation présente dans le code, mais couverture fonctionnelle, cas limites, résolution de conflits et validation terrain à confirmer avant d'annoncer une livraison complète.
- **Sauvegarde** : scripts et documentation présents (`BACKUP-AVIPOUL.md`, `backend/scripts/backup.ts`, `restore.ts`, `validate-backup.ts`) ; automatisation planifiée/testée en environnement cible non confirmée par cette baseline.
- **Validation finale V1.0 phase 7** : montée en charge multi-utilisateurs et vérification de cohérence non attestées par exécution dans cette baseline.
- **Dette documentaire** : `README.md` version 2.0.1 vs packages 2.2.0 ; `AVIPOUL.md` contient des cases V0.x/V1.x historiques non réalignées avec l'état 2.2.0.
- **Tests automatisés** : aucune suite déclarée dans `sayrhazi.yaml` ; les vérifications disponibles sont typecheck/lint/build selon les dépôts.

## Décision de gouvernance Sayrhazi

- Cette baseline est **INFORMATIF** : elle n'autorise aucune implémentation par elle-même.
- Toute évolution future doit partir d'un nouveau `task_id`, d'un `scope` explicite (`frontend`, `backend`, `fullstack`) et d'une décision validée dans `.opencode/resume/plan.txt`.
- Les contrôles requis par défaut (`review`, `security`, `visual_qa` selon pertinence) restent applicables aux nouvelles tâches, conformément à `.opencode/sayrhazi.yaml`.
- Les fonctionnalités existantes ne doivent pas être régressées : tout changement doit identifier les modules impactés et les vérifications proportionnées.

## Point 3 - Dette documentaire/versioning (à planifier séparément)

- Créer `CHANGELOG.md` comme source de vérité des versions et changements.
- Créer `bump_version.js` qui lit la version depuis `CHANGELOG.md` et met à jour les fichiers de version : `backend/package.json`, `frontend/package.json`, `frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml`, `README.md`, et autres cibles validées.
- Aligner `README.md` et `AVIPOUL.md` avec l'état réel livré/partiel/incertain.
- Cette action nécessite une décision `À IMPLÉMENTER` distincte après confirmation explicite.

## Preuves consultées

- `README.md`
- `AVIPOUL.md`
- `BACKUP-AVIPOUL.md`
- `.opencode/sayrhazi.yaml`
- `AGENTS.md`
- `git log --oneline -n 62`
- `git log --name-only` (commits récents)
- `backend/package.json`, `frontend/package.json`, `frontend/src-tauri/tauri.conf.json`, `frontend/src-tauri/Cargo.toml`
- Présence de modules : `backend/src/sync`, `backend/src/conflits`, `frontend/src/db`, `pdf-service`, `backend/scripts`

## Limites

- Baseline documentaire : aucun test, build, lint, typecheck ni audit exécuté pour cette consignation.
- Les fonctionnalités listées comme « livrées » sont déduites du code et de l'historique git, pas d'une recette utilisateur complète.
- Les éléments marqués « incertain » nécessitent validation ciblée avant évolution.