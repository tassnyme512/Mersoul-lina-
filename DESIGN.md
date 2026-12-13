# DESIGN.md — Mersoul'lina

Application de bureau d'ordre (courrier entrant) pour Startup Village, sites de Tunis et de La Charguia.
Maquette de référence : canvas « Mersoul'lina - Maquettes » (18 écrans). En cas de doute, la maquette fait foi.

## 1. Principes

- **Clair avant tout.** Chaque écran montre l'information nécessaire, pas plus. Peu de texte, des chiffres lisibles, des icônes.
- **Glassmorphisme sobre.** Panneaux de verre translucide sur un fond lavande. Pas de lueur (glow), pas de dégradé violet criard, pas de gros chiffre décoratif sans contexte.
- **Vivant, pas statique.** Les mouvements servent le sens (barres qui se remplissent, signature qui se dessine, scan qui balaie). Tout est désactivé avec `prefers-reduced-motion`.
- **Pas d'allure « IA ».** Pas d'emoji, pas de cartes toutes identiques, pas de bulles flottantes, pas de grille de 4 chiffres identiques sans hiérarchie.
- **Navigation en haut.** Barre de verre : logo, 8 entrées, bascule de site (Tunis / La Charguia), notifications, avatar.

## 2. Couleurs

| Rôle | Valeur |
|---|---|
| Encre (texte, boutons sombres) | `#14142B` |
| Texte secondaire | `#55577A` (contraste ≥ 4,5:1 sur le fond) |
| Texte courant sur verre | `#2A2B45` |
| Indigo (action principale, données) | `#5B5FEF` |
| Lavande (donnée secondaire, accents) | `#A9ABFF` |
| Lien | `#3B3DB8` |
| Fond de page | `#ECEDF6` + deux halos lavande (haut gauche, droite) |

### Statuts de courrier (`StatutCourrier`)

| Statut | Fond | Texte |
|---|---|---|
| Reçu | `#E7E8F2` | `#3A3B5C` |
| Notifié | `#E2E3FC` | `#4046C8` |
| Relancé | `#FBEBCB` | `#8A5A0B` |
| Retiré | `#DDF1E4` | `#22663E` |
| À retourner | `#F9DEDE` | `#A12C2C` |
| Retourné | `#E7E8F2` | `#55577A` |

### Ancienneté (relances)

0–2 jours `#5B5FEF` · J+3 `#E0A93B` · J+7 `#D68C1E` · J+10 `#E2693D` · J+15 `#E04848`

Ne jamais porter le sens par la couleur seule : toujours un libellé ou une icône à côté.

## 3. Typographie

- **Titres, chiffres clés :** Bricolage Grotesque, 700, interlettrage −0.02 à −0.035em.
- **Texte, tableaux, formulaires :** Schibsted Grotesk, 400–700.
- Titre de page 40 px · titre de carte 19 px · texte 14–15 px · légendes 12.5 px.
- **Minimum 12 px.** Chiffres en `font-variant-numeric: tabular-nums`.
- En-têtes de tableau : 12 px, majuscules, interlettrage 0.04em, `#55577A`.

## 4. Composants

- **Panneau de verre `.g`** : dégradé blanc 66 % → 32 %, `backdrop-filter: blur(28px) saturate(170%)`, bordure blanche 75 %, reflet intérieur, ombre `0 18px 44px rgba(20,20,43,.09)`, rayon 28 px.
- **Barre de navigation** : verre, rayon 22 px. Entrée active en pastille encre. Pastille indigo pour les compteurs (Courriers 37, Relances 8).
- **Bouton** : pilule. Primaire indigo, sombre encre, secondaire verre. Petit format 13 px.
- **Pastille de statut** : pilule avec point coloré, voir tableau des statuts.
- **Onglets secondaires** (Administration) : pilule de verre, onglet actif encre.
- **Contrôle segmenté** : 7 jours / 30 jours, Normale / Urgente, Standard / Confidentiel.
- **Champ** : hauteur 52 px, rayon 14 px, icône à gauche, libellé 12.5 px au-dessus.
- **Tableau** : sans bordures verticales, filet horizontal `rgba(20,20,43,.08)`, survol blanc translucide, ligne sélectionnée indigo 10 %.
- **Avatar** : rond avec initiales, 5 teintes pastel (lavande, pêche, menthe, sable, lilas).
- **Icônes** : trait 1.8 px, 24 px, bouts arrondis (jeu maison, voir `ic()` dans le générateur).
- **Jauge horizontale** : barre arrondie 8–14 px, animation `ml-grow`.
- **QR code** : sur fond blanc, coins arrondis, mention « usage unique ».
- **Barre d'action flottante** : fond encre, apparaît à la sélection de courriers (remise groupée).

## 5. Mise en page

- Largeur maximale 1400 px, marges 20 px, grille de 12 colonnes, espace 16 px.
- Ordre type d'un écran : titre + action principale, chiffres clés, graphique ou liste principale, tâches à traiter, tableau récent.
- Le bouton de l'action principale est toujours en haut à droite (Nouveau courrier, Exporter en CSV).

## 6. Mouvement

`ml-rise` (barres), `ml-grow` (jauges), `ml-draw` (signature, tracés), `ml-pop` (apparition), `ml-scan` (numérisation), `ml-dot` et `ml-flap` (logo), survol des tuiles : léger relèvement de 4 px.
Durées de 0.25 s (survol) à 1.6 s (tracés). Rien ne boucle sans raison.

## 7. Logo

Une enveloppe dont le rabat dessine un M ; le point lavande en haut à droite signifie « un courrier pour nous ». Pastille encre, rayon 32 %, animation lente du point et du rabat.

## 8. Écrans (18)

| Groupe | Écrans |
|---|---|
| Accès et pilotage | Connexion · Tableau de bord · Courriers |
| Suivi | Détail d'un courrier · Relances et non-retrait · Courrier sortant |
| Réception | Nouveau courrier (5 étapes) · Numérisation (domiciliation) · Email au membre |
| Retrait | Scanner le QR code · Remise et signature · Preuve de remise |
| Sociétés | Sociétés et membres (import CSV) |
| Administration | Équipe et droits · Sites et délais · Emplacements et transporteurs · Incidents · Journal d'audit |

Correspondance avec le cahier des charges : REC (Nouveau courrier, Numérisation), NOT (Email, Détail), RET (Scan, Remise, Preuve), REL (Relances, Sites), SOR (Sortants), DASH (Tableau de bord), ADM (Équipe, Sociétés, Emplacements, Incidents, Audit).

## 9. À ne pas faire

- Pas de vue d'emplacements en bulles ni de salle 3D : l'emplacement se choisit avec des tuiles de remplissage.
- Pas de texte sous 12 px, pas de contraste sous 4,5:1.
- Pas d'effet de lueur, pas de gros chiffres sans libellé.
- Pas de nouvelles couleurs de statut : réutiliser le tableau du §2.
- Un document confidentiel n'affiche ni photo ni description (règle métier, à respecter aussi dans l'interface).
