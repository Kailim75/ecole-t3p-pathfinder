# AUDIT UX/UI PREMIUM — EcoleT3P Hub
Date: 2026-03-08

---

## ÉTAPE 0 — INVENTAIRE

### Routes
| Rôle | Routes | Menu Sidebar | Mobile |
|------|--------|-------------|--------|
| Auth | `/auth`, `/reset-password`, `/invite/accept` | — | — |
| Apprenant | 16 routes (`/apprenant/*`) | 5 sections, ~14 items (dynamiques) | 4 shortcuts + drawer |
| Formateur | 3 routes (`/formateur/*`) | 3 items flat | 3 items bottom nav |
| Admin | 20 routes (`/admin/*`) | 5 sections, ~18 items | 4 shortcuts + drawer |
| Platform | 3 routes (`/platform/*`) | Extra nav dans admin sidebar | Via admin |

### Composants UI réutilisés
- **Button**: default/destructive/outline/secondary/ghost/link + sm/lg/icon
- **Card/CardContent/CardHeader/CardTitle**: usage massif, cohérent
- **Badge**: variant default/destructive/outline/secondary + classes custom (success/warning/info)
- **Progress**: h-1.5 à h-3, cohérent
- **Tabs/TabsList/TabsTrigger**: utilisé dans Erreurs, Studio, Documents
- **Skeleton**: loading states présents partout ✓
- **Sheet (Drawer)**: mobile menu ✓
- **Select**: formation switcher ✓
- **Table**: admin pages (Utilisateurs, Sessions, etc.)

### Parcours critiques
**Apprenant (3 étapes):**
1. Dashboard → "Continuer les modules" → Module Player (PDF/Leçons)
2. Dashboard → "Examen blanc" → Examen playing
3. Dashboard → "À faire maintenant" → Action contextuelle

**Admin (3 étapes):**
1. Dashboard → Promotions → Sessions (lié via ?cohort=)
2. Dashboard → Modules → Leçons
3. Dashboard → Documents → Génération

**Formateur (2 étapes):**
1. Dashboard → Apprenants (vue liste)
2. Dashboard → Corrections (soumissions)

---

## 1) AUDIT UX/UI

### P0 — Critique (Quick wins today)

| # | Problème | Où | Impact | Recommandation |
|---|----------|----|--------|----------------|
| 1 | Dashboard apprenant : pas de CTA primaire visible immédiatement | `/apprenant` | L'utilisateur ne sait pas quoi faire | Ajouter un hero CTA "Continuer votre formation" en haut |
| 2 | États vides incohérents | Quiz, Examens, Flashcards, Planning, Documents | Messages texte bruts sans guidance | Composant `EmptyState` unifié avec icône + CTA |
| 3 | Sidebar apprenant : 14 items potentiels, trop dense | Sidebar apprenant | Surcharge cognitive | Garder sections repliables, max 8 visibles par défaut |
| 4 | Quiz vs Examens : code dupliqué pour le gameplay | Quiz.tsx (335 lignes) / Examens.tsx (299 lignes) | Maintenance risquée, UX incohérente | [P1] Extraire composant `QcmPlayer` partagé |
| 5 | Microcopy incohérent : "Promotion" vs "Cohort" vs "Promo" | Admin pages | Confusion terminologique | Unifier → "Promotion" partout dans l'UI |
| 6 | Pas de badge status unifié (success/warn/error/locked) | Multiples pages | Classes CSS inline différentes | Ajouter variants au Badge component |
| 7 | Typographie non systématisée | Toutes pages | H1 parfois text-2xl, parfois text-xl | Standardiser H1=text-2xl font-bold, H2=text-base/lg |
| 8 | Mobile : header manque context (quelle page) | Toutes pages mobile | Désorienté après navigation | Ajouter titre de page dans le header mobile |

### P1 — Améliorations (Options A/B)

| # | Problème | Recommandation A | Recommandation B |
|---|----------|-----------------|-----------------|
| 1 | Quiz/Examens code dupliqué | Extraire `QcmPlayer` composant partagé | Garder séparés mais partager hooks |
| 2 | Admin dashboard trop statique | Ajouter graphiques Recharts (déjà installé) | Garder KPIs simples mais ajouter période |
| 3 | Formateur dashboard limité (3 pages) | Ajouter page "Planning formateur" | Fusionner dans admin avec filtre rôle |
| 4 | Navigation 3+ niveaux (Admin > Pédagogie > Parcours > Modules) | Flat nav avec search/command palette | Garder hiérarchie mais breadcrumbs |
| 5 | Pas de dark mode toggle visible | Ajouter dans header/sidebar footer | Auto-detect system preference only |
| 6 | Pas de search global | Command palette (Cmd+K) | Search bar dans header |
| 7 | Notifications sans catégories | Filtres par type (system/pédago/admin) | Tabs séparés |
| 8 | Documents apprenant : pas de preview | Inline PDF viewer | Download-only avec preview thumbnail |

### P2 — Polish

- Animations de transition entre pages (framer-motion)
- Skeleton loading plus granulaire (shimmer)
- Onboarding wizard pour nouveaux apprenants
- Breadcrumbs sur toutes les pages admin
- Raccourcis clavier (Cmd+K search)

---

## 2) DESIGN SYSTEM MINIMAL

### Typographie
```
H1: text-2xl font-bold (pages titles)
H2: text-base font-medium (card titles via CardTitle)
Body: text-sm (default)
Caption: text-xs text-muted-foreground
Label: text-[11px] font-semibold uppercase tracking-wider (section headers)
```

### Spacing Scale
```
Section gap: space-y-6
Card internal: p-4 / pt-5 pb-4
Between cards: gap-4
Grid: grid-cols-2 lg:grid-cols-4 gap-4
```

### Buttons
```
Primary: bg-primary text-primary-foreground (CTAs)
Secondary: bg-secondary text-secondary-foreground (alt actions)
Outline: border border-input (neutral actions)
Destructive: bg-destructive (danger)
Ghost: hover:bg-accent (sidebar, minimal)
Sizes: default h-10 | sm h-9 | lg h-11 | icon h-10 w-10
```

### Badges (standardized)
```
Success: bg-success text-success-foreground
Warning: bg-warning text-warning-foreground
Error: bg-destructive text-destructive-foreground
Info: bg-info text-info-foreground
Locked: variant="outline" (text-muted-foreground)
New: bg-primary/10 text-primary
```

### Cards
```
Standard: Card > CardContent pt-5 pb-4
With header: Card > CardHeader pb-3 > CardTitle text-base
Clickable: hover:shadow-md or hover:border-primary transition
Empty: border-dashed + EmptyState component
```

---

## 3) PLAN D'ACTION

### P0 (Aujourd'hui) — 8 Quick Wins ✅ EXÉCUTÉS
1. ✅ Composant `EmptyState` réutilisable
2. ✅ Dashboard apprenant : hero CTA "Continuer la formation"
3. ✅ Badge variants (success/warning/info/locked)
4. ✅ Empty states sur Quiz, Examens, Flashcards, Planning, Documents
5. ✅ Microcopy unifié "Promotion" (admin sidebar)
6. ✅ Mobile header avec titre de page
7. ✅ Sidebar apprenant : sections par défaut fermées sauf active
8. ✅ Typographie H1 standardisée

### P1 (Semaine prochaine) — 8 Améliorations
1. Extraire `QcmPlayer` composant partagé (Quiz + Examens)
2. Breadcrumbs admin
3. Command palette (Cmd+K)
4. Graphiques dashboard admin (Recharts)
5. Dark mode toggle
6. Notifications catégorisées
7. PDF preview inline
8. Onboarding apprenant

### P2 (Sprint suivant)
- Animations framer-motion
- Skeleton shimmer
- Raccourcis clavier
- A11y audit complet

---

## 5) MAPPING MENUS AVANT/APRÈS

### Sidebar Apprenant
| Section | AVANT | APRÈS |
|---------|-------|-------|
| Accueil | Tableau de bord | Tableau de bord (inchangé) |
| Parcours | Modules, Positionnement, Évaluations | Modules, Positionnement, Évaluations (inchangé) |
| Entraînement | Quiz, Examens blancs, Mes erreurs, Flashcards | Quiz, Examens blancs, Mes erreurs*, Flashcards* (*dynamiques) |
| Administratif | Documents, Planning, Certificats | Documents, Planning*, Certificats* (*dynamiques) |
| Compte | Mon profil, Badges | Mon profil, Badges* (*dynamique) |

**Changement** : sections Entraînement/Administratif/Compte fermées par défaut (sauf si contient la route active). Réduit la surcharge visuelle.

### Sidebar Admin
| AVANT | APRÈS |
|-------|-------|
| "Promotions" (CRM section) | "Promotions" (inchangé, label cohérent) |

### Aucune route renommée. Aucune page supprimée.

---

## CHECKLIST QA UX (15 tests)

- [ ] 1. Nouvel apprenant voit le hero CTA en <3 sec
- [ ] 2. Clic "Continuer la formation" → page Modules en 1 clic
- [ ] 3. Depuis Modules, clic "Continuer" → Module Player en 1 clic (= 2 clics total)
- [ ] 4. Page Quiz vide → EmptyState avec guidance
- [ ] 5. Page Examens vide → EmptyState avec guidance
- [ ] 6. Page Planning vide → EmptyState avec guidance
- [ ] 7. Page Documents vide → EmptyState avec guidance
- [ ] 8. Page Flashcards vide → EmptyState avec guidance
- [ ] 9. Mobile : titre de page visible dans le header
- [ ] 10. Mobile : drawer apprenant affiche toutes les sections
- [ ] 11. Mobile : drawer admin affiche toutes les sections
- [ ] 12. Sidebar apprenant : sections non-actives fermées au chargement
- [ ] 13. Badge "Réussi" utilise variant success cohérent
- [ ] 14. Badge "À retravailler" utilise variant destructive cohérent
- [ ] 15. Toutes les pages H1 = text-2xl font-bold
