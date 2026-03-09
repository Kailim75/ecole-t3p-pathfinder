# Plan de nettoyage legacy — Post-cleanup Phase 1

> Dernière mise à jour : 2026-03-09

## Statut : Phase 1 terminée ✅

### Ce qui a été supprimé (Phase 1)

| Élément | Action |
|---|---|
| `src/pages/apprenant/Cours.tsx` | **Supprimé** |
| `src/pages/admin/Cours.tsx` | **Supprimé** |
| Import `ApprenantCours` dans App.tsx | **Supprimé** |
| Import `AdminCours` dans App.tsx | **Supprimé** |
| Route `/apprenant/cours` → composant | **Remplacé par redirect** → `/apprenant/modules` |
| Route `/admin/cours` → composant | **Remplacé par redirect** → `/admin/modules` |

### Redirects conservés (sécurité bookmarks)

| Route | Redirige vers | Peut être supprimé quand |
|---|---|---|
| `/apprenant/cours` | `/apprenant/modules` | J+30, aucun hit analytics |
| `/admin/cours` | `/admin/modules` | J+30, aucun hit analytics |

---

## Éléments legacy encore actifs (Phase 2 — à traiter plus tard)

### Tables DB encore utilisées

| Table | Fichiers dépendants | Usage |
|---|---|---|
| `courses` | `formateur/Dashboard.tsx`, `formateur/Apprenants.tsx`, `admin/Configuration.tsx`, `useGamification.ts` | Comptage de cours pour progression formateur, stats config, badge explorateur |
| `course_progress` | `formateur/Dashboard.tsx`, `formateur/Apprenants.tsx`, `useGamification.ts` | Calcul progression par étudiant, badge explorateur |

### Colonnes legacy dans `document_templates`

| Colonne | Usage | Notes |
|---|---|---|
| `title` | Sync avec `name` dans DocTemplatesTab | Peut être retiré quand front n'utilise que `name` |
| `html_body` | Sync avec `template_body` | Peut être retiré quand front n'utilise que `template_body` |
| `status` | Sync avec `is_active` | Peut être retiré quand front n'utilise que `is_active` |

---

## Plan de suppression Phase 2 (différé)

### Prérequis avant suppression des tables `courses`/`course_progress`

1. **Migrer formateur/Dashboard.tsx** — remplacer `courses`/`course_progress` par `modules`/`module_progress`
2. **Migrer formateur/Apprenants.tsx** — même migration
3. **Migrer useGamification.ts** — badge "explorateur" doit utiliser `modules`/`module_progress`
4. **Migrer admin/Configuration.tsx** — remplacer `courses.select("id")` par `modules` ou `submodules`
5. **Vérifier qu'aucune edge function ne requête ces tables**
6. **Archiver les données si nécessaire**

### Ordre d'exécution DB

```sql
-- Étape 1 : Retirer les FK
ALTER TABLE exercises DROP CONSTRAINT IF EXISTS exercises_course_id_fkey;
ALTER TABLE course_progress DROP CONSTRAINT IF EXISTS course_progress_course_id_fkey;
ALTER TABLE course_progress DROP CONSTRAINT IF EXISTS course_progress_enrollment_id_fkey;

-- Étape 2 : Supprimer course_progress
DROP TABLE IF EXISTS course_progress;

-- Étape 3 : Nettoyer la colonne exercises.course_id (nullable, peut rester)
-- ALTER TABLE exercises DROP COLUMN course_id; -- seulement si plus utilisé

-- Étape 4 : Supprimer courses (seulement si exercises.course_id retiré)
-- DROP TABLE IF EXISTS courses;
```

### Colonnes legacy document_templates — à nettoyer après vérification

```sql
ALTER TABLE document_templates DROP COLUMN IF EXISTS title;
ALTER TABLE document_templates DROP COLUMN IF EXISTS html_body;
ALTER TABLE document_templates DROP COLUMN IF EXISTS status;
```

---

## Risques résiduels

- **Formateur** : les pages formateur utilisent activement `courses`/`course_progress` pour la progression — ne pas supprimer avant migration
- **Gamification** : le badge "explorateur" dépend de `courses` — migration nécessaire
- **Exercices** : `exercises.course_id` est une FK vers `courses` — colonne nullable mais existante
