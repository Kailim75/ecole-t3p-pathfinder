# Plan de nettoyage legacy — Sortie shadow mode

> Dernière mise à jour : 2026-03-09

## 1. Routes legacy encore conservées

| Route | Comportement actuel | Fichier |
|---|---|---|
| `/apprenant/cours` | **Redirect** → `/apprenant/modules` | `src/App.tsx` (Navigate) |
| `/admin/cours` | Page legacy active (bannière avertissement) | `src/pages/admin/Cours.tsx` |

## 2. Composants legacy conservés (hors navigation)

| Fichier | Rôle | Raison de conservation |
|---|---|---|
| `src/pages/apprenant/Cours.tsx` | Ancien suivi de cours apprenant | Secours en cas de régression |
| `src/pages/admin/Cours.tsx` | Gestion cours admin (legacy) | Consultation historique |

## 3. Tables/colonnes legacy encore actives

| Table | Statut | Dépendances connues |
|---|---|---|
| `courses` | Active, lecture seule de fait | `exercises.course_id`, `course_progress.course_id` |
| `course_progress` | Active | `ApprenantCours.tsx` (legacy uniquement) |
| `course_resources` | Active | Anciens contenus pédagogiques, potentiellement encore consultés |

## 4. Conditions de suppression

### Phase 1 — Suppression des composants (J+14 après sortie shadow)

- [ ] Aucun accès analytics sur `/apprenant/cours` depuis 7 jours
- [ ] Aucun accès analytics sur `/admin/cours` depuis 7 jours
- [ ] Confirmation que tous les centres utilisent `/admin/modules`

**Actions :**
1. Supprimer `src/pages/apprenant/Cours.tsx`
2. Supprimer `src/pages/admin/Cours.tsx`
3. Retirer les imports et routes correspondants dans `App.tsx`
4. Supprimer le redirect `/apprenant/cours`

### Phase 2 — Suppression des tables (J+30 après sortie shadow)

- [ ] Aucune écriture sur `course_progress` depuis 14 jours
- [ ] Données migrées ou archivées si nécessaire
- [ ] Aucune FK bloquante non traitée

**Actions :**
1. Supprimer les RLS policies de `courses` et `course_progress`
2. Retirer les FK `exercises.course_id` → `courses.id`
3. Archiver les données si nécessaire
4. `DROP TABLE course_progress`
5. Évaluer suppression de `courses` (peut rester si `exercises` l'utilise)

## 5. Risques résiduels

- **Bookmarks directs** : couverts par le redirect `/apprenant/cours` → `/apprenant/modules`
- **Données orphelines** : `course_progress` non utilisé par le nouveau flux modules
- **Exercices** : `exercises.course_id` pointe vers `courses` — à vérifier avant suppression
