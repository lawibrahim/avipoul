# AVIPOUL — Feuille de route PowerSync Rust + SQLite

- Projet : **AVIPOUL**
- Fichier de cadrage détaillé : `AVIPOUL-LOCAL-FIRST-POWERSYNC.md`
- Date de création : `2026-12-15`
- Cible : **SQLite `avipoul.db` local + PowerSync Rust SDK beta via commandes Tauri maison + PostgreSQL serveur**
- Plateformes : **Windows / Linux d’abord, puis Tauri Mobile Android / iOS**
- Règle de suivi : cocher `[✓]` uniquement après preuve réelle — commande, test, capture, log, restauration ou run CI.
- **Porte d’entrée actuelle : PowerSync suspendu.** Reprise seulement quand `MULTI-FERMES-001` est validé et que les connexions réelles de `superadmin@avipoul.com` et `lawibrahim@avipoul.com` fonctionnent.

---

## 0. Baseline verrouillée

- [✓] Checkpoint GitHub de l’état actuel avant PowerSync.
- [✓] Security Scan GitHub : **3/3** (`lint-and-typecheck`, `audit-dependencies`, `bandit`).
- [✓] Décision consignée : **PowerSync Rust SDK beta** en direct, sans plugin Tauri alpha.
- [✓] Document d’architecture créé : `AVIPOUL-LOCAL-FIRST-POWERSYNC.md`.
- [✓] Sauvegarde PostgreSQL `avipoul` réalisée et restauration testée.
- [✓] Base serveur de POC `avipoul_dev` préparée.
  - [✓] Sauvegarde `pg_dump` de `avipoul` créée.
  - [✓] Dump de schéma `--schema-only` de `avipoul` créé.
  - [✓] Sauvegarde de `avipoul` restaurée dans `avipoul_dev` sans erreur.
  - [✓] Schéma, comptages, clés primaires, FK et séquences comparés entre les deux bases : 22 tables, lignes identiques table par table, 42 FK, aucune séquence, `schema_migrations` vide dans les deux bases.
  - [✓] `avipoul` vidée après vérification de la restauration : 22 tables conservées, `users` et `ventes` à `0`.
- [ ] Schéma, migrations et compte administrateur recréés dans `avipoul` vide.
  - [✓] `DATABASE_URL` du repo pointé vers `avipoul_dev`, sans afficher le secret : connexion backend et dashboard `http://localhost:5173/dashboard` confirmés.
  - [✓] `avipoul_test` supprimée après vérification de `avipoul_dev` (aucune session active ; pas de sauvegarde : base déclarée obsolète par le propriétaire).
- [ ] Inventaire figé des tables, routes, permissions et invariants AVIPOUL.

**Point de sortie :** on peut reproduire l’état actuel et revenir en arrière.

---

## 1. Cadrage du POC

- [✓] Choisir l’hébergement PowerSync du POC : **self-hosted** sur le serveur (`192.168.1.15:8080` accessible, sondes `startup` / `liveness` `200` ; diagnostic administrateur à confirmer).
- [✓] Définir le périmètre multi-utilisateurs : **1 compte = 1 ferme** (table `fermes`, `users.ferme_id`) ; superadmin `ferme_id = NULL` créé uniquement par `seed-superadmin.ts` avec `SUPERADMIN_*`, jamais par `/auth` ; admin `lawibrahim@avipoul.com` limité à sa ferme ; admin de ferme limité à `employe` / `comptable` ; superadmin voit fermes, admins et données métier de support seulement si nécessaire et tracé ; inscription publique = création de ferme + admin. Scope par `ferme_id`, `cycle_id` pour les données de cycle.
- [ ] Définir les conflits acceptables et la politique par entité.
- [ ] Définir ce qui est autorisé hors-ligne et ce qui exige le serveur.
- [ ] Définir la stratégie backup/restore et réinstallation.
- [ ] Valider le contrat d’échange frontend/backend pour le POC.

**Point de sortie :** périmètre POC écrit et validé, sans ambiguïté.

---

## 2. POC backend — entité `clients`

- [ ] PowerSync Service connecté à `avipoul_dev`.
- [ ] Publication PostgreSQL / replication PowerSync configurée.
- [ ] Sync Stream minimal pour `clients`.
- [ ] JWT PowerSync émis / vérifié.
- [ ] Endpoint NestJS de mutations `clients` créé.
- [ ] Validation serveur : auth, rôle, schéma, unicité, `cycle_id`, invariants.
- [ ] Idempotence des retries vérifiée.
- [ ] Réponses `accepted` / `rejected` / `conflict` définies et testées.

**Point de sortie :** un deuxième client peut recevoir les `clients` créés via l’API.

---

## 3. POC client Rust — entité `clients`

- [ ] Extension SQLite PowerSync enregistrée côté Rust.
- [ ] Base locale `avipoul.db` créée dans `appDataDir`.
- [ ] Schéma PowerSync minimal `clients` chargé.
- [ ] Commandes Tauri maison exposées : lecture, écriture, watch, connect, checkpoint.
- [ ] `Authenticator` Rust implémenté.
- [ ] `MutationUploader` Rust implémenté.
- [ ] Écran `clients` branché sur SQLite local pour le POC.
- [ ] Statut sync visible dans l’UI du POC.

**Point de sortie :** Windows et Linux lisent/écrivent `clients` en local, hors-ligne puis en ligne.

---

## 4. Durcissement du pilote `clients`

- [ ] Création hors-ligne puis synchronisation au retour de connexion.
- [ ] Modification hors-ligne puis synchronisation.
- [ ] Suppression / tombstone testée.
- [ ] Même champ modifié sur deux appareils : conflit explicite.
- [ ] Champs différents modifiés : merge ou conflit explicite selon politique.
- [ ] Mutation rejetée par le serveur : correction, retry ou restauration propre.
- [ ] Retry réseau sans doublon.
- [ ] Redémarrage applicatif hors-ligne : données conservées.
- [ ] Réinstallation propre : resynchronisation depuis le serveur.
- [ ] Sauvegarde `avipoul.db` + restauration testée.
- [ ] Checkpoint / attente de synchronisation testée.

**Point de sortie :** le pilote `clients` est fiable avant toute généralisation.

---

## 5. Généralisation aux modules simples

Pour chaque module ci-dessous, répéter : schéma SQLite, Sync Stream, endpoint d’écriture, tests offline/online/conflits, puis bascule UI.

- [ ] `parametrages`
- [ ] `alertes`
- [ ] `risques`
- [ ] `produitsVeterinaires` — lecture d’abord, écritures ensuite seulement si la politique stock est validée.
- [ ] `notifications` — si le besoin de synchronisation est confirmé.

**Point de sortie :** les modules simples ne dépendent plus de Dexie pour les lectures/écritures migrées.

---

## 6. Événements append-only

- [ ] `mortalites` en événements append-only + corrections compensatoires.
- [ ] `vaccinations` : création, statut, correction explicite.
- [ ] `depenses` : création, correction explicite, validation serveur.
- [ ] Totaux et compteurs recalculés côté serveur.
- [ ] Rejet propre si cycle clôturé, rôle insuffisant ou donnée invalide.

**Point de sortie :** les historiques sensibles ne sont plus écrasés par un simple `PUT/PATCH` hors-ligne.

---

## 7. Stocks, ventes et finances

- [ ] `mouvementsStock` en ledger append-only.
- [ ] Stock courant recalculé / vérifié serveur.
- [ ] `ventes` en création + corrections/annulations explicites.
- [ ] Remises, montants KMF, paiements et validations revérifiés serveur.
- [ ] Conflit de stock entre deux appareils testé et présenté à l’utilisateur.
- [ ] Factures liées aux ventes validées après synchronisation.

**Point de sortie :** deux appareils hors-ligne ne peuvent pas produire un stock ou une vente incohérente en silence.

---

## 8. Cycles, validations et clôture

- [ ] Machine à états des cycles côté serveur.
- [ ] Règles de validation par rôle revérifiées serveur.
- [ ] `appareilsEnRetard` / écritures non remontées prises en compte avant clôture.
- [ ] Clôture fermée aux écritures offline non validées si la politique l’exige.
- [ ] Double clôture / clôture concurrente testée.
- [ ] Historique d’audit conservé : auteur, appareil, timestamps serveur, décision.

**Point de sortie :** un cycle ne peut pas être clôturé proprement avec des données locales en attente non résolues.

---

## 9. Rapports, PDF, notifications et recherche

- [ ] Rapports HTML/PDF testés avec les données synchronisées.
- [ ] Génération PDF locale ou serveur tranchée par besoin réel.
- [ ] Notifications/alertes synchronisées uniquement si nécessaire.
- [ ] Recherche locale sur les seules données présentes sur l’appareil.
- [ ] Exports contrôlés par rôle côté serveur.

**Point de sortie :** les documents générés correspondent aux données synchronisées et aux permissions.

---

## 10. Migration complète depuis Dexie

- [ ] Données Dexie inventoriées table par table.
- [ ] Données `avipoul` exportées / migrées / anonymisées si nécessaire.
- [ ] Comptages, clés, FK, séquences et contraintes vérifiés après migration.
- [ ] `syncQueue`, `responses`, `myWrites` Dexie migrés ou supprimés module par module.
- [ ] Dexie retiré uniquement après validation complète des modules migrés.
- [ ] Installation neuve testée : base vide, login, resync, écrans principaux.
- [ ] Mise à jour applicative testée sans perte de `avipoul.db`.

**Point de sortie :** Dexie/IndexedDB n’est plus nécessaire au fonctionnement cible.

---

## 11. Tauri Mobile et packaging

- [ ] Tauri Mobile Android : build, installation, SQLite, sync, offline.
- [ ] Tauri Mobile iOS : build, installation, SQLite, sync, offline.
- [ ] Windows installé : `avipoul.db`, backup/restore, mise à jour.
- [ ] Linux installé : `avipoul.db`, backup/restore, mise à jour.
- [ ] Permissions, stockage, certificats TLS, background/foreground et reprise réseau testés.
- [ ] Appareils perdus / changement de compte / appareils partagés testés.

**Point de sortie :** l’expérience est cohérente desktop et mobile, en ligne comme hors-ligne.

---

## 12. Production readiness

- [ ] Choix final PowerSync Cloud ou self-hosted.
- [ ] Authentification, expiration, révocation et rôles validés.
- [ ] Sync Streams minimisés : pas de `SELECT *` avec secrets ou champs inutiles.
- [ ] Logs assainis, monitoring sync, alertes, lag, pending et conflits.
- [ ] Sauvegardes PostgreSQL + `avipoul.db` + restore testés.
- [ ] Rollback applicatif et rollback schéma préparés.
- [ ] Sécurité validée par Hifadhui.
- [ ] Review qualité validée par Hadji.
- [ ] QA réelle validée par Zawadi.
- [ ] Contrôle `integrated` vert sur la cible PowerSync.

**Point de sortie :** le passage en production est une décision explicite, pas une conséquence automatique du POC.
