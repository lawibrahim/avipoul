task_id: MULTI-FERMES-001
agent: architect
status: VALIDÉ
scope: fullstack
agents_required: [build-front, build-back]
controls_required: [review, security, visual_qa, integrated]
controls: {review: OK, security: OK, visual_qa: OK, integrated: OK}
completed_at: "2026-12-20T10:06:25+00:00"
summary: Multi-fermes livré : fermes et rôles superadmin/admin/employe, isolation par ferme, inscription d’une ferme, panneau /superadmin, support audité et contrôles review/security/QA OK avec réserves.

# MULTI-FERMES-001 - Archive

- Projet : AVIPOUL
- Date d’archive : 2026-12-20T10:06:25+00:00
- Auteur : Lawibrahim (`architect`)
- Source de vérité active : `.opencode/resume/plan.txt`
- Historique du plan précédent : `.opencode/history/plan-log-REMEDIATION-001-20261217.md`
- Rapports : `.opencode/resume/review.txt`, `security.txt`, `qa.txt`, `fullstack.txt`
- Journaux : `.opencode/history/review-log.md`, `security-log.md`, `qa-log.md`, `fullstack-log.md`
- PowerSync : hors périmètre de cette feature, conservé dans `AVIPOUL-POWERSYNC-ROADMAP.md`

## Objectif

Ajouter une hiérarchie de plateforme et de fermes :

```text
superadmin → plateforme
admin      → une ferme
comptable  → une ferme
employe    → une ferme
```

et empêcher toute lecture ou écriture inter-fermes.

## Décisions retenues

- Table `fermes`, rattachement `users.ferme_id`.
- Un compte appartient à une seule ferme.
- `superadmin` : `ferme_id = NULL`, créé uniquement par `seed-superadmin.ts` avec `SUPERADMIN_*`.
- `admin` : limité à sa ferme ; crée seulement `employe` / `comptable`.
- L’inscription publique crée une ferme et son premier admin dans une transaction.
- Aucun `role` ni `ferme_id` choisi par le client.
- `lawibrahim@avipoul.com` reste un admin de ferme, sans rôle plateforme.
- Le superadmin consulte les fermes, les admins et les données métier nécessaires au support, avec journal `support_audit_logs`.
- `/superadmin` a un layout frontend dédié ; le backend reste l’autorité avec `@Roles('superadmin')`.
- Le script `link-ferme-admin.ts` rattache les comptes existants sans variable `FERME_ADMIN_*`.
- PowerSync reste repoussé jusqu’à validation de MULTI-FERMES.

## Livrables principaux

### Backend

- `fermes` : entité et module.
- `superadmin` : contrôleur, service, DTO, journal support.
- `seed/superadmin.seed.ts`.
- `auth.service.ts` : inscription ferme + admin, scoping par ferme, rôles.
- `jwt.strategy.ts` : rôle et ferme issus de la base, ferme active, `requireEnv('JWT_SECRET')`.
- `roles.guard.ts` : cohérence superadmin / ferme.
- `utilisateurs.controller.ts` : gestion limitée à la ferme de l’admin.
- Entités racines avec `ferme_id`.
- Migration `backend/migrations/2026-12-17_multi_fermes.sql`.
- Script `backend/scripts/link-ferme-admin.ts`.
- Script rejouable `backend/scripts/verify-multi-fermes.ts`.

### Frontend

- `/superadmin` : layout dédié, vue d’ensemble, fermes, admins, support, journal.
- `/inscription` : création d’une ferme et de son admin.
- Guard de route superadmin et redirections par rôle.
- Profil : nom et identifiant de ferme.
- Restriction des actions administrateur.
- Correction des chargements sans cycle, du double toast et de l’accessibilité de connexion.

## Contrôles rendus

```text
Hadji (review)      : VALIDÉ AVEC RÉSERVES → review OK
Hifadhui (security) : VALIDÉ AVEC RÉSERVES → security OK
Zawadi (visual_qa)  : VALIDÉ AVEC RÉSERVES → visual_qa OK
Zawadi (integrated) : VALIDÉ AVEC RÉSERVES → integrated OK
```

`OK` signifie verdict rendu avec réserves, pas absence de réserve.

## Preuves machine rejouées

```text
yarn --cwd backend typecheck              OK
yarn --cwd backend typecheck:scripts      OK
yarn --cwd frontend typecheck             OK
yarn --cwd frontend lint                  0 erreur, 7 avertissements préexistants
yarn --cwd frontend build                 OK
node bump_version.js --check             2.3.0, INCHANGE
git diff --check                         OK après nettoyage du journal QA
yarn --cwd backend verify:multi-fermes    134 contrôles OK, nettoyage vérifié
```

## Réserves conservées

- `HAUTE-S2` : audits backend `9` et frontend `8` ; à corriger par `MONTEE-DEPENDANCES` ou à accepter explicitement.
- Superadmin `401` rapporté par QA avec le mot de passe documenté, mais connexion réussie par le propriétaire ; probable valeur de mot de passe obsolète dans l’environnement QA.
- `MOYENNE-5` : preuve `lawibrahim@avipoul.com` sur `avipoul` déclarée par le propriétaire, non revérifiée par un agent.
- `FAIBLE` : message inline du prénom composé d’espaces, actions admin résiduelles, bruit console superadmin, a11y de connexion, masquage support par nom de clé, stockage hors-ligne `localStorage`.
- Audits de dépendances non verts : le `3/3` GitHub reste conditionné à leur traitement ou acceptation explicite.

## Suite

- PowerSync reprend après cette feature, dans `AVIPOUL-POWERSYNC-ROADMAP.md`.
- Ne pas confondre `integrated: OK` (contrôle Sayrhazi rendu avec réserves) avec « tous les audits de dépendances sont verts ».
