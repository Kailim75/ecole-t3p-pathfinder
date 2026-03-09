# Plan de nettoyage legacy — Phase 2 terminée

> Dernière mise à jour : 2026-03-09

## Statut global

| Phase | Statut |
|---|---|
| Phase 1 — Suppression composants legacy | ✅ Terminée |
| Phase 2 — Migration dépendances applicatives | ✅ Terminée |
| Phase 3 — Suppression BD | ⏳ Prête à exécuter |

---

## Phase 2 — Migrations exécutées

| Fichier | Avant (legacy) | Après (canonique) |
|---|---|---|
| `formateur/Dashboard.tsx` | `courses` + `course_progress` | `module_progress` + `enrollments` join |
| `formateur/Apprenants.tsx` | `courses` + `course_progress` | `module_progress` + `enrollments` join |
| `admin/Configuration.tsx` | `courses.select("id, formation_type")` | `modules.select("id, module_type, is_published")` |
| `useGamification.ts` | `courses` + `course_progress` (badge explorateur) | `formation_modules` + `module_progress` + `enrollments` |

## Dépendances legacy restantes

### Code applicatif : **ZÉRO** ✅

Aucun fichier `.tsx` ou `.ts` ne référence plus `courses` ni `course_progress` (hors `types.ts` auto-généré).

### Redirects conservés (bookmarks)

| Route | Vers | Supprimable à |
|---|---|---|
| `/apprenant/cours` | `/apprenant/modules` | J+30 |
| `/admin/cours` | `/admin/modules` | J+30 |

### Tables BD encore présentes (inutilisées)

| Table | Dépendances code | Dépendances BD |
|---|---|---|
| `courses` | ❌ Aucune | FK: `exercises.course_id`, `course_progress.course_id`, `courses.module_id` |
| `course_progress` | ❌ Aucune | FK: `course_progress.course_id`, `course_progress.enrollment_id` |

### Colonnes legacy `document_templates`

| Colonne | Encore sync dans | Supprimable quand |
|---|---|---|
| `title` | `DocTemplatesTab.tsx` | Quand front utilise uniquement `name` |
| `html_body` | `DocTemplatesTab.tsx` | Quand front utilise uniquement `template_body` |
| `status` | `DocTemplatesTab.tsx` | Quand front utilise uniquement `is_active` |

---

## Phase 3 — Plan de suppression BD sécurisé

### Prérequis

- [x] Aucun code applicatif ne référence `courses` ou `course_progress`
- [ ] Vérifier qu'aucune edge function ne requête ces tables
- [ ] Archiver les données si nécessaire (export CSV ou copie)
- [ ] Vérifier les données en environnement Live avant publication

### Ordre d'exécution

```sql
-- Étape 1 : Retirer FK vers courses
ALTER TABLE course_progress DROP CONSTRAINT IF EXISTS course_progress_course_id_fkey;
ALTER TABLE course_progress DROP CONSTRAINT IF EXISTS course_progress_enrollment_id_fkey;
ALTER TABLE exercises DROP CONSTRAINT IF EXISTS exercises_course_id_fkey;

-- Étape 2 : Supprimer course_progress (plus aucun usage)
DROP TABLE IF EXISTS course_progress;

-- Étape 3 : Rendre exercises.course_id nullable orphelin (ou le supprimer)
-- ALTER TABLE exercises DROP COLUMN IF EXISTS course_id;

-- Étape 4 : Supprimer courses
-- DROP TABLE IF EXISTS courses;
-- ⚠️ Seulement après confirmation que exercises.course_id est retiré

-- Étape 5 (optionnel) : Nettoyer colonnes legacy document_templates
-- ALTER TABLE document_templates DROP COLUMN IF EXISTS title;
-- ALTER TABLE document_templates DROP COLUMN IF EXISTS html_body;  
-- ALTER TABLE document_templates DROP COLUMN IF EXISTS status;
```

### Risques

- `exercises.course_id` : colonne nullable, FK active → doit être supprimée avant `DROP TABLE courses`
- Données historiques : exporter avant suppression si nécessaire
- Environnement Live : vérifier présence de données avant publication du schéma
