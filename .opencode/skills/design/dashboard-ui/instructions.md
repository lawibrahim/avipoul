# Interface de dashboard

Un dashboard sert à décider vite dans un espace dense. La densité est maîtrisée, jamais subie : chaque élément gagne sa place par l'usage.

## Quand l'appliquer

Écrans d'application avec navigation, données, filtres et actions (type `application`). Les fondations sont déjà posées (`design-foundations`) : ce module les consomme.

## 1. Hiérarchie

- Trois niveaux au maximum par écran : zone (navigation, en-tête, contenu), bloc (carte, tableau, formulaire), élément (ligne, action, badge).
- Une action principale par zone ; les actions secondaires sont discrètes, les actions destructives éloignées et confirmées.
- L'œil suit : contexte -> état -> action. Pas de couleur d'accent sur tout.

## 2. Structure

- Coquille stable : navigation persistante, en-tête avec le contexte (projet, page, compte), contenu qui défile seul.
- La position courante est visible dans la navigation, à tout moment.
- Les zones sont alignées sur une grille commune ; un bloc ne change pas de largeur au fil des pages sans raison.
- Espace vide assumé : un écran dense n'enlève pas la respiration entre les blocs.

## 3. Tableaux

- Chaque colonne est justifiée par un usage ; l'identifiant principal reste visible en premier.
- Alignement par type : texte à gauche, nombres à droite, dates selon la convention locale.
- Tri indiqué, sélection lisible, actions de ligne regroupées et accessibles au clavier.
- Troncature explicite (ellipsis + infobulle ou détail), jamais un texte coupé au hasard.
- Pagination ou chargement progressif : dire combien et où.
- États obligatoires : chargement (squelette de la vraie forme), vide (message + action), erreur (cause + réessayer), partiel (signalé).

## 4. Indicateurs

- Un chiffre par carte, son unité, sa période et une variation si elle a un sens.
- Jamais de chiffre inventé : source réelle ou placeholder marqué (`{{...}}`).
- La couleur sémantique dit le sens (succès, alerte, erreur), pas la décoration.

## 5. Filtres et recherche

- Visibles quand ils changent la lecture, repliés au-delà de trois.
- Les filtres appliqués sont lisibles et réinitialisables en une action.
- La recherche se distingue du filtre ; son résultat vide explique pourquoi.

## 6. Formulaires

- Labels persistants, champs groupés par intention, validation au bon moment (à la sortie ou à la soumission, pas à chaque frappe).
- Erreurs en clair, près du champ, avec quoi faire.
- Annulation claire ; brouillon préservé si perte risquée.

## 7. Responsive

- Contenu prioritaire sur la décoration ; navigation repliée en menu accessible.
- Tableaux : scroll horizontal délimité, colonnes masquées explicitement, ou vue carte en dessous d'un seuil.
- Actions principales atteignables au pouce ; aucune cible < 44 px.

## 8. Accessibilité

- Focus visible, ordre logique, libellés explicites, contrastes vérifiés.
- Pas d'information portée par la seule couleur.
- Messages d'erreur annoncés (région live) sans climat dramatique.

## Auto-contrôle

- Chaque zone a une hiérarchie claire et une action principale.
- Tous les états de données sont couverts.
- Tableaux utilisables au clavier, responsive sans débordement.
- Aucun chiffre ou contenu inventé présenté comme vrai.
