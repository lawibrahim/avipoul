## 2.3.0 - 2026-12-07

- Sayrhazi : configuration projet renseignée (`.opencode/sayrhazi.yaml`), règles AVIPOUL consolidées dans `AGENTS.md`, baseline documentaire v2.2.0 archivée dans `.opencode/features/baseline-avipoul-v2.2.0.md`.
- Versioning : `CHANGELOG.md` devient la source de vérité des versions applicatives ; la version courante est la première section `## <version> - AAAA-MM-JJ`.
- Implémenté (VERSIONING-002, Bamse) : adapter `bump_version.js` pour lire la version dans une première section `## <version> - AAAA-MM-JJ`, sans exiger `## Non publié`.
- Implémenté (REMEDIATION-001, Bamse) : durcissement backend (inscription publique sans rôle arbitraire, throttling auth, `JWT_SECRET` fail-fast, révocation JWT après changement de mot de passe, permissions par rôle, logs assainis, filtre d'exceptions normalisé, CORS/Swagger/CSP par environnement), propagation 2.3.0 et `bump_version.js` durci (symlinks, écritures atomiques, fidélité Cargo, dates calendaires).

## 2.2.0 - 2026-08-28

- Rapports : page Rapports avec vue détaillée bloc par bloc, aperçu HTML et PDF.
- Pesées hebdomadaires : suivi S1-S6 avec poids, indice de confort, courbe et alertes.
- Tableau de bord : pourcentage de marge affiché sur le tableau de bord et le détail du cycle.
- Rentabilité : seuil de rentabilité calculé à partir du prix moyen de vente réel.
- Stocks : dates de distribution de l'aliment alignées sur les semaines.
- Corrections : conflits toast, index btree, imbrication DOM, erreurs 403 et 404.
- Sécurité : mot de passe administrateur corrigé avec hachage bcrypt.
- Backend : ajout des pesées au payload du rapport HTML.
- Migrations : `pesees_hebdomadaires`, poids et indice de confort des cycles.

## 2.1.0 - 2026-08-23

- Stocks : gestion révisée par cycle, achats et distributions tracés, soldes en temps réel, modal unifié.
- Produits vétérinaires : liaison au cycle, suivi inter-cycles, péremption et prix unitaire.
- Transferts : résidus d'aliment, de litière et de vaccin transférés automatiquement vers le nouveau cycle, produits périmés rejetés.
- Clôture : résumé avant clôture enrichi avec le statut de transfert par résidu.
- Synchronisation : barrière fiable par utilisateur, fin des blocages fantômes après synchronisation réussie.
- Interface : barre de défilement personnalisée de la calculatrice fonctionnelle et en-têtes d'onglets harmonisés.
- Vaccins : quantités agrégées par unité sur la carte des vaccins.

## 2.0.1 - 2026-08-19

- Hors ligne : cache dans l'intercepteur API et timeout des requêtes.
- Synchronisation : auto-synchronisation par heartbeat et barre de défilement de la recherche.
- Conflits : exclusion des champs `updatedBy` et `createdBy` de la détection de conflits.

## 2.0.0 - 2026-08-16

- Hors ligne : cache IndexedDB, file de synchronisation, conflits partagés et support multi-appareils.
- Téléchargements : progression et refonte de l'interface.
- Tauri : dialogue « Enregistrer sous » via les plugins dialogue et système de fichiers.
- Base de données : schéma aligné sur les migrations 1.1.0 et réparation du `.gitignore`.
- Distribution : installateur nommé Avipoul et licence propriétaire.
- CI/CD : release entièrement automatique avec titre, description et nom de setup corrects ; `tag_name` explicite, renommage du setup robuste avec retry et arrêt sur erreur.

## 1.2.0 - 2026-08-05

- Téléchargements : `DownloadContext` et `DownloadProgressModal`, progression des exports PDF avec dialogue « Enregistrer sous », progression branchée sur les services d'export, de ventes et de cycles.
- Interface : `PageLoading` unifié sur toutes les pages, `PoultryBackground` sur la connexion et la recherche.
- Refonte : écran de connexion et page Paramétrage ; allègement de `DashboardLayout`, `ProfilModal`, `Utilisateurs` et `App`.

## 1.1.0 - 2026-08-03

- Phases du cycle : suivi en six phases, durées paramétrables, passage manuel avec blocage et traçabilité de l'auteur et de la date.
- Notifications : cloche dans l'en-tête, alertes de phase bloquée, cycle en retard, tâches et alertes sanitaires, actualisation manuelle et automatique toutes les 60 secondes.
- Validations : workflow de validation des actions sensibles, rejet motivé et enregistrement de l'auteur.
- Recherche : module multicritères couvrant cycles, stocks et clients.
- CI/CD : installateur Windows publié automatiquement, backend déployé automatiquement sur le serveur Datasas avec runner auto-hébergé, migrations exécutées au déploiement.

## 1.0.0 - 2026-07-30

- Première version comme application Windows installable.
- Installation assistée avec assistant Windows.
- Connexion au serveur de l'entreprise.
- Icône et nom dans le menu Démarrer.

## 0.3 - 2026-07-16

- Clients : gestion complète, historique des achats et liaison ventes-clients.
- Tableau de bord : vue du cycle en cours et comparaison des cycles.
- Ventes : recherche client, vente directe, graphique, indicateur des impayés et paiement rapide.
- Cycles : pagination et modification.

## 0.2 - 2026-07-14

- Finances : modèle `Depense` et enregistrement des frais par catégorie.
- Ventes : modèle `Vente` simplifié avec quantité, prix unitaire et date.
- Rentabilité : coût de revient par poulet, marge bénéficiaire du cycle, seuil de rentabilité et bilan de fin de cycle enrichi.
- Validation : calculs vérifiés manuellement par comparaison avec un tableur de contrôle lors d'un cycle test.

## 0.1.0 - 2026-07-12

- Initialisation : backend NestJS, Sequelize et PostgreSQL ; frontend React, Vite et Chakra UI.
- Authentification : JWT et seed administrateur automatique.
- Métier : cycles, stocks, mortalités et paramétrages ; création, suivi et clôture des cycles ; gestion des stocks en entrées/sorties ; saisie de la mortalité avec calcul automatique du taux.
