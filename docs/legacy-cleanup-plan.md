# Plan de nettoyage legacy — Terminé ✅

> Dernière mise à jour : 2026-03-09

## Statut global

| Phase | Statut |
|---|---|
| Phase 1 — Suppression composants legacy | ✅ Terminée |
| Phase 2 — Migration dépendances applicatives | ✅ Terminée |
| Phase 3 — Suppression BD | ✅ Terminée |

---

## Phase 3 — Objets supprimés

| Objet | Type | Données |
|---|---|---|
| `courses` | Table | 0 lignes |
| `course_progress` | Table | 0 lignes |
| `exercises.course_id` | Colonne + FK | 0 valeurs |
| `backfill_courses_module_id()` | Fonction | Migration helper obsolète |
| 7 politiques RLS | Policies | Auto-supprimées avec les tables |

## Objets conservés

| Objet | Raison |
|---|---|
| `exercises` | Table active (colonne `course_id` retirée) |
| `document_templates.title/html_body/status` | Colonnes legacy encore synchronisées dans `DocTemplatesTab.tsx` |
| Routes redirect `/apprenant/cours` → `/apprenant/modules` | Bookmarks utilisateurs (supprimable J+30) |
| Routes redirect `/admin/cours` → `/admin/modules` | Bookmarks utilisateurs (supprimable J+30) |

## Vérifications post-déploiement

- [ ] Confirmer que les pages formateur/Dashboard et formateur/Apprenants fonctionnent
- [ ] Confirmer que admin/Configuration affiche les stats modules
- [ ] Confirmer que le badge explorateur (useGamification) se débloque correctement
- [ ] Confirmer que la page admin/Documents fonctionne normalement
- [ ] Vérifier l'absence d'erreurs console liées à `courses` ou `course_progress`
