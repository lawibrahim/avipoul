<div align="center">

# <img src="frontend/src/assets/img/logo.png" alt="AVIPOUL Logo" width="120" />

# AVIPOUL

### Système de Gestion Intégré — Exploitation Avicole de Poulets de Chair

**Version 2.3.0** | Union des Comores

---

*Gérez votre élevage de poulets de chair de manière simple, efficace et structurée.*

</div>

---

## Qu'est-ce qu'AVIPOUL ?

AVIPOUL est une application de gestion conçue spécialement pour les **éleveurs de poulets de chair**. Elle remplace les tableurs et les cahiers manuels par un outil numérique complet qui vous accompagne **du premier au dernier jour** de chaque cycle de production.

Que vous soyez propriétaire, employé ou comptable, AVIPOUL vous donne une **vue claire et complète** de votre exploitation : mortalité, ventes, dépenses, stocks, santé des volailles, finances — tout est centralisé au même endroit.

---

## À qui s'adresse AVIPOUL ?

AVIPOUL est fait pour :

- **Les propriétaires d'élevage** qui veulent un suivi précis de chaque cycle de production
- **Les employés d'élevage** qui enregistrent les opérations du quotidien (mortalité, vaccination, stocks)
- **Les comptables** qui gèrent les finances, les ventes et les factures

---

## Comment ça marche ?

Le cœur d'AVIPOUL repose sur le concept de **Cycle de Production**. Chaque fois que vous recevez de nouveaux poussins, vous créez un cycle. Tout ce qui se passe pendant ce cycle — les achats, les soins, les ventes, les mortalités — est rattaché à ce cycle.

### Les grandes étapes d'un cycle :

```
Préparation → Démarrage → Croissance → Finition → Commercialisation → Nettoyage
```

À la fin du cycle, AVIPOUL **calcule automatiquement** votre bilan complet : coût total, revenus, marge bénéficiaire, taux de mortalité, coût par poulet, et le seuil de rentabilité.

---

## Les fonctionnalités principales

### Tableau de bord

- Suivez en un coup d'œil vos indicateurs clés : **effectif vivant**, **mortalité cumulative**, **trésorerie**, **marge estimée**
- Comparez vos cycles entre eux avec des graphiques
- Consultez les alertes actives
- Badge d'alerte sur le menu pour les ventes impayées

### Gestion des cycles de production

- Créez un nouveau cycle en indiquant la **date de réception des poussins**, l'**effectif initial** et le **coût d'achat par poussin**
- Suivez l'évolution du cycle à travers ses 6 phases
- Consultez les statistiques et les finances de chaque cycle
- Générez un **rapport complet** au format PDF à la fin du cycle

### Gestion des stocks

- Enregistrez les **entrées et sorties** d'aliments, de vaccins et de litière
- Suivez les **produits vétérinaires** individuellement (dates d'expiration, seuils d'alerte)
- Recevez des alertes automatiques en cas de **stock insuffisant**

### Suivi sanitaire

- Enregistrez la **mortalité quotidienne** (nombre + cause) pour chaque cycle
- Planifiez et suivez les **vaccinations** (date prévue, date réelle, rappels)
- Le système calcule automatiquement le **taux de mortalité**

### Gestion financière

- Enregistrez les **dépenses** par catégorie : poussins, aliments, vétérinaire, infrastructure, imprévus
- Calculs automatiques : **coût total**, **revenus**, **marge bénéficiaire**, **coût par poulet**, **seuil de rentabilité**

### Ventes et clients

- Enregistrez les ventes avec **quantité**, **prix unitaire** et **catégorie de produit** (poulet vivant, abattu, entier, fermier, morceaux, ailes, cuisses)
- Gérez votre **base de données clients** par type : ménage, restaurant, hôtel, boucherie, revendeur
- Mode de paiement actuel : **espèces** (d'autres moyens de paiement seront ajoutés prochainement)
- Suivez l'état des paiements : payé, partiellement payé, impayé
- Générez des **factures** individuelles ou groupées au format PDF

### Système de remises

- Configurez des **remises par type de client** (ex : les revendeurs bénéficient de X% de réduction)
- Configurez des **remises par volume d'achat** (ex : 50 poulets ou plus = Y% de réduction)
- Les remises sont calculées automatiquement lors de la création d'une vente

### Alertes et gestion des risques

- Alertes automatiques pour : **stock faible**, **mortalité anormale**, **produits bientôt périmés**
- Enregistrement des **risques** par catégorie : sanitaire, financier, marché, approvisionnement
- Suivi de résolution des alertes

### Rapports et documents

- **Rapport de cycle** : bilan complet d'un cycle de production (PDF)
- **Factures individuelles** : une facture par vente (format `FAC-YYYYMM-XXXXXX`)
- **Factures groupées** : une facture regroupant plusieurs ventes d'un même client pour un cycle donné
- **Aperçu avant téléchargement** : visualisez le document en ligne avant de le télécharger

### Export de données

- Exportez vos données en format **CSV** pour une utilisation dans d'autres outils
- Export des cycles, des clients, des ventes, et des données brutes complètes

### Gestion des utilisateurs et des droits d'accès

AVIPOUL propose trois profils d'accès :

| Profil | Accès |
|--------|-------|
| **Administrateur** | Accès total à toutes les fonctionnalités |
| **Employé** | Cycles, stocks, produits vétérinaires, santé, ventes |
| **Comptable** | Dépenses, ventes, clients, bilans |

---

## Interface simple et intuitive

- **Application de bureau** développée avec Tauri (Windows)
- **Navigation claire** avec un menu latéral organisé par domaine d'activité
- **Mode sombre et mode clair** pour s'adapter à votre préférence
- **Responsive** : fonctionne sur ordinateur, tablette et téléphone
- **Interface en français** pour une prise en main immédiate

---

## Questions fréquentes

**Puis-je utiliser AVIPOUL sur mon téléphone ?**
L'application est responsive et s'adapte à la taille de l'écran. Elle peut être utilisée sur ordinateur, tablette ou téléphone via un navigateur, ou en tant qu'application de bureau sur Windows.

**Est-ce que je peux créer plusieurs cycles en même temps ?**
Un seul cycle peut être actif à la fois. Vous devez clôturer le cycle en cours avant d'en créer un nouveau.

**Comment fonctionnent les calculs automatiques ?**
Dès que vous fermez un cycle, AVIPOUL recueille toutes les informations enregistrées (dépenses, ventes, mortalité) et calcule automatiquement votre bilan complet.

**Puis-je exporter mes données ?**
Oui, vous pouvez exporter les cycles, les clients et les ventes au format CSV. Un export complet des données brutes est également disponible pour l'administrateur.

**Qu'est-ce qui se passe en cas de problème de stock ?**
AVIPOUL vérifie automatiquement les niveaux de stock et vous envoie une alerte en cas de stock insuffisant. Une vérification est effectuée chaque jour à 6h00 du matin.

---

## Informations complémentaires

- **Monnaie utilisée** : KMF (Franc comorien)
- **Langue** : Français
- **Développeur** : Dahlawi Ibrahim Salim
- **Version** : 2.3.0
- **Licence** : Tous droits réservés
- **Documentation technique** : [GUIDE-TECHNIQUE.md](GUIDE-TECHNIQUE.md)

---

<div align="center">

**AVIPOUL** — *Une gestion moderne pour un élevage performant.*

</div>
