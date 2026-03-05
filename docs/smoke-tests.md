# Smoke Tests – Ecole T3P

## Pré-requis
- Au moins 1 utilisateur par rôle (apprenant, formateur, admin)
- Au moins 1 cours, 1 exercice, 1 examen QCM en base
- Au moins 1 promotion/cohorte créée

---

## Authentification
- [ ] Inscription (email + mot de passe) → email de vérification envoyé
- [ ] Connexion apprenant → redirigé vers `/apprenant`
- [ ] Connexion formateur → redirigé vers `/formateur`
- [ ] Connexion admin → redirigé vers `/admin`
- [ ] Déconnexion → redirigé vers `/auth`
- [ ] Accès `/admin` en tant qu'apprenant → redirigé vers `/apprenant`

## Dashboard Apprenant
- [ ] Progression globale affichée (%, cours complétés / total)
- [ ] Jours restants calculés depuis `end_date` du profil
- [ ] Niveau examen basé sur scores QCM réels
- [ ] Exercices à rendre listés (non soumis)
- [ ] Dernier score QCM affiché
- [ ] État vide propre si aucune donnée

## Cours Apprenant
- [ ] Cours filtrés par `formation_type` de l'apprenant
- [ ] Groupés par module
- [ ] Clic → bascule complété/non complété
- [ ] Badge "Terminé" / "À voir" correct

## Exercices Apprenant
- [ ] Liste des exercices avec statut (Non soumis / En attente / Corrigé)
- [ ] Upload fichier (PDF/JPG/PNG/DOCX) → soumission créée
- [ ] Note et feedback affichés si corrigé
- [ ] État vide si aucun exercice

## Examens Apprenant
- [ ] Examens filtrés par formation
- [ ] Nombre de questions et durée affichés
- [ ] Dernier score + nombre de tentatives si existant

## Profil Apprenant
- [ ] Prénom, nom, email affichés depuis la base
- [ ] Formation + promotion affichées
- [ ] Dates de formation affichées

## Dashboard Formateur
- [ ] Nombre d'apprenants actifs réel
- [ ] Corrections en attente réel
- [ ] Moyenne promo calculée
- [ ] Alertes inactivité (7j)
- [ ] Liste apprenants récents

## Apprenants Formateur
- [ ] Liste réelle des apprenants
- [ ] Recherche fonctionnelle
- [ ] Progression + niveau affichés

## Corrections Formateur
- [ ] Soumissions en attente listées
- [ ] Formulaire note + commentaire
- [ ] Envoi correction → statut mis à jour
- [ ] Section "Déjà corrigés" visible

## Dashboard Admin
- [ ] Stats réelles : apprenants actifs, taux réussite QCM, engagement, corrections en attente
- [ ] Promotions listées avec progression moyenne
- [ ] Formateurs listés avec moyenne

## Utilisateurs Admin
- [ ] Liste réelle depuis profils + rôles
- [ ] Filtre par rôle fonctionnel
- [ ] Recherche fonctionnelle
- [ ] Export CSV fonctionnel

## Cours Admin
- [ ] Liste réelle des cours depuis la base
- [ ] Badge formation correct
- [ ] État vide propre

## Promotions Admin
- [ ] Création promotion (nom, formation, dates)
- [ ] Ajout membre (apprenant/formateur)
- [ ] Suppression promotion
- [ ] Export CSV promotions

## Statistiques Admin
- [ ] Taux de réussite par formation (données QCM réelles)
- [ ] Progression moyenne par formation
- [ ] Répartition apprenants
- [ ] Export résultats QCM en CSV

## Storage
- [ ] Upload fichier exercice → stocké dans bucket `submissions/{userId}/`
- [ ] Formateur peut voir les fichiers soumis
- [ ] Admin peut tout voir
- [ ] Apprenant ne voit que ses propres fichiers

## Quiz ciblé (Apprenant)
- [ ] Sélection formation / module / sous-module
- [ ] Choix nombre de questions (10/20/50)
- [ ] Questions mélangées aléatoirement
- [ ] Correction immédiate avec explication
- [ ] Score enregistré dans les attempts
- [ ] Flag "à retravailler" fonctionne

## Révision des erreurs (Apprenant)
- [ ] Mode "Dernier quiz" charge les erreurs du dernier attempt
- [ ] Mode "Toutes mes erreurs" agrège tous les attempts
- [ ] Mode "Marquées" charge les questions flaggées
- [ ] Révision interactive avec correction

## Flashcards (Apprenant)
- [ ] Sélection formation / module
- [ ] Animation flip recto/verso
- [ ] Tri "Je sais" / "À revoir" enregistré en base
- [ ] Progression mise à jour
- [ ] Filtres (Tout / À revoir / Non vues)
- [ ] Dark mode OK

## Sécurité RLS
- [ ] Apprenant A ne peut pas voir les données d'apprenant B
- [ ] Formateur ne voit que ses cohortes (si assigné)
- [ ] Admin a accès complet
- [ ] Pas d'escalade de rôle possible via API

## AUTH Security
- [ ] Test 1 : mot de passe faible "Password123" → refusé par validation UI (min 12 car, pas de spécial)
- [ ] Test 2 : mot de passe courant "password123" → refusé par validation UI (blacklist + règles)
- [ ] Test 2b : si HIBP activé côté Supabase, "password123" → refusé par le serveur avec message "compromis/leaked"
- [ ] Test 3 : lien reset password expiré → message clair "Le lien a expiré ou est invalide"
- [ ] Test 4 : 5 tentatives de login échouées → cooldown 10s affiché, bouton désactivé
- [ ] Test 5 : mot de passe fort "MonSuperMdp@2026!" → accepté par la validation UI
- [ ] Test 6 : indicateur de force du mot de passe visible à l'inscription (barre + checklist)
- [ ] Test 7 : erreurs Supabase Auth traduites en français (credentials invalides, email non confirmé, etc.)
- [ ] Test 8 : page /admin/securite accessible uniquement au super_admin
- [ ] Test 9 : bouton "Lancer tests" sur /admin/securite → résultats PASS/FAIL/WARN affichés

## Notifications
- [ ] Bell icon visible dans sidebar + header mobile avec compteur unread
- [ ] Page /apprenant/notifications : liste paginée, unread en haut
- [ ] "Marquer comme lu" + "Tout lire" + "Archiver" fonctionnent
- [ ] Bouton "Ouvrir" redirige vers action_url
- [ ] Page /apprenant/notifications/preferences : toggles email/in-app, digest, quiet hours, types
- [ ] Préférences sauvegardées en base (upsert)
- [ ] Correction postée par formateur → notif in-app créée automatiquement (trigger DB)
- [ ] Quiz terminé score ≥70% → notif "Bravo" ; score <70% → notif "Plan de rattrapage"
- [ ] Page /admin/notifications : stats + logs emails
- [ ] RLS : apprenant ne voit que ses notifs, pas celles des autres
- [ ] Realtime : nouvelle notif → compteur bell mis à jour sans refresh
- [ ] Edge function send-notification-email : respecte preferences, anti-spam 3/jour/user, dry-run
- [ ] Edge function notifications-daily-digest : exercices à rendre + rappels de révision

## Badges & Gamification
- [ ] Page /apprenant/badges : 16 badges affichés en 4 catégories
- [ ] Badges gagnés en couleur, non gagnés grisés
- [ ] Badge "Premier pas" débloqué après 1 quiz terminé
- [ ] Attribution idempotente : relancer evaluate() 3 fois → aucun doublon
- [ ] Badge key absent de la table badges → WARN console, pas de crash
- [ ] Apprenant ne peut pas écrire de badge pour un autre user (RLS)
- [ ] evaluate() retourne `{ ok: true, earned: [...] }` ou `{ ok: false, error_code, error_message }`
- [ ] evaluate() ne throw jamais en UI (try/catch interne)
- [ ] Notification in-app "Badge débloqué" créée sans erreur RLS
- [ ] Streak affiché (jours consécutifs + record)
- [ ] Pas de double comptage si activité déjà enregistrée aujourd'hui

## Readiness / Niveau examen
- [ ] Score readiness calculé sur les 10 derniers quiz (pondéré)
- [ ] Status correct : Très prêt (≥80), Prêt (70-79), Presque (55-69), À renforcer (<55)
- [ ] Points faibles (weak_areas) affichés sur le dashboard
- [ ] Objectif 70% avec barre de progression

## Recommandations (Next Best Action)
- [ ] Bloc "À faire maintenant" sur dashboard apprenant
- [ ] 3 cartes max : erreurs / flashcards / quiz ciblé
- [ ] Chaque carte redirige vers la bonne page
- [ ] Fallback si aucune action spécifique

## UX
- [ ] Skeleton loaders sur toutes les pages pendant le chargement
- [ ] États vides avec messages clairs
- [ ] Aucune donnée mockée restante
- [ ] Dark mode : pas de couleurs hardcodées cassées

## Studio Pédagogique (Admin)
- [ ] Page /admin/studio accessible uniquement admin/super_admin
- [ ] Onglet QCM : liste filtrable par formation/statut/difficulté
- [ ] Créer question QCM (question + 4 choix + bonne réponse + explication)
- [ ] Éditer + dupliquer + archiver question existante
- [ ] Publier/dépublier question
- [ ] Import CSV questions : upload + preview + validation + import batch
- [ ] Export CSV questions filtré
- [ ] Onglet Fiches : CRUD fiches de révision (7 sections)
- [ ] Publier/dépublier fiche
- [ ] Onglet Flashcards : CRUD + import/export CSV
- [ ] Publier/dépublier flashcard
- [ ] Onglet Ressources : upload fichier + métadonnées
- [ ] Téléchargement via signed URL
- [ ] Statut draft/published/archived respecté partout
- [ ] RLS : admin full, apprenant read published uniquement

## Positionnement (Qualiopi)
- [ ] Admin crée un test de positionnement (titre + formation + statut)
- [ ] Admin ajoute des questions au test
- [ ] Admin publie le test
- [ ] Apprenant voit tests publiés de sa formation
- [ ] Apprenant passe le test (navigation question par question)
- [ ] Score enregistré dans positionnement_attempts
- [ ] Badge "Terminé" affiché si test déjà passé
- [ ] Admin voit résultats par apprenant + export CSV
- [ ] RLS : apprenant ne voit que ses propres tentatives
- [ ] Formateur peut consulter les résultats

## Gestion documentaire (Admin)
- [ ] Page /admin/documents accessible admin/super_admin
- [ ] Onglet Templates : CRUD templates HTML avec clé unique
- [ ] Preview template avec variables placeholder
- [ ] Publier/dépublier template + versioning incrémental
- [ ] Variables disponibles cliquables (insertion dans le HTML)
- [ ] Onglet Générer : sélection template + apprenant individuel
- [ ] Onglet Générer : sélection template + cohorte (batch) avec barre de progression
- [ ] Document généré → stocké dans bucket privé `generated-docs`
- [ ] Audit log "DOC_GENERATED" créé automatiquement
- [ ] Notification in-app créée si option "envoyer après génération" cochée
- [ ] Onglet Suivi : table documents avec filtres statut/recherche
- [ ] Actions : ouvrir (signed URL), envoyer notif, archiver
- [ ] Export audit trail CSV fonctionnel
- [ ] RLS : admin full, apprenant ses docs uniquement

## Documents apprenant
- [ ] Page /apprenant/documents : liste des documents générés
- [ ] Statut affiché : Généré / Envoyé / Consulté / Signé
- [ ] Bouton "Ouvrir" → signed URL (5-10 min)
- [ ] Ouverture → statut passe à "viewed" + audit log "DOC_VIEWED"
- [ ] État vide propre si aucun document
- [ ] RLS : apprenant ne voit que ses propres documents

## Relances documents (Cron)
- [ ] Edge function document-relances : relance si "sent" non "viewed" à J+2
- [ ] Relance signature si "viewed" non "signed" à J+3 (si sign request)
- [ ] Respect préférences notification (types_disabled)
- [ ] Pas de relance en double (check notifs récentes)
- [ ] Audit log "DOC_RELANCE_SENT" créé

## Sessions / Planning
- [ ] Admin crée une session (titre, cohorte, type, dates, lieu)
- [ ] Session visible par les apprenants de la cohorte
- [ ] Formateur peut voir/modifier ses sessions
- [ ] Filtres cohorte + statut fonctionnels
- [ ] Bouton "Terminer" passe la session en done

## Émargement / Présence
- [ ] Admin/formateur génère un code 6 chiffres (valide 10 min)
- [ ] Apprenant saisit le code → signature learner enregistrée
- [ ] Code expiré → refusé avec message clair
- [ ] Code invalide → refusé
- [ ] Formateur valide la session → signed_by_trainer_at renseigné
- [ ] Après validation formateur, apprenant ne peut plus modifier (RLS)
- [ ] Admin peut toujours modifier (override)
- [ ] Audit log créé pour chaque action (CHECKIN, LEARNER_SIGN, TRAINER_VALIDATE, STATUS_CHANGE)
- [ ] Export CSV émargement fonctionnel
- [ ] RLS : apprenant ne voit que ses propres enregistrements

## Évaluations (Qualiopi)
- [ ] Admin crée un formulaire (à chaud / à froid / formateur / cours)
- [ ] Questions rating 1-5 + texte libre
- [ ] Publier / dépublier formulaire
- [ ] Apprenant voit les formulaires publiés sur /apprenant/evaluations
- [ ] Soumission idempotente (pas de doublon via UNIQUE)
- [ ] Score moyen calculé et affiché côté admin
- [ ] Export CSV des réponses fonctionnel
- [ ] RLS : apprenant ne voit que ses propres réponses

## Multi-tenant / Organisations
- [ ] Table organizations créée avec org T3P par défaut
- [ ] Tous les utilisateurs existants sont membres de l'org T3P (organization_members)
- [ ] org_id backfillé sur toutes les tables tenant (cohorts, profiles, sessions, etc.)
- [ ] Super admin peut créer un nouveau centre via /platform/orgs
- [ ] Super admin peut suspendre/activer un centre
- [ ] Admin centre voit /admin/centre avec onglets Membres + Branding
- [ ] Admin peut ajouter un membre à son org
- [ ] Admin peut retirer un membre (sauf org_owner)
- [ ] Branding sauvegardé (couleur, logo, nom expéditeur)
- [ ] RLS : aucune fuite inter-org (membre org A ne voit pas données org B)
- [ ] Helper get_user_org_id() retourne le bon org_id (priorité user_org_context)
- [ ] Helper is_org_member() fonctionne correctement
- [ ] Helper is_org_admin() fonctionne correctement
- [ ] useAuth expose orgId, orgName, orgRole, orgs, switchOrg
- [ ] switchOrg appelle RPC set_active_org côté serveur (pas localStorage seul)

## Multi-tenant Hardening (Sprint 7A.1)
- [ ] Table user_org_context créée (user_id PK, active_org_id FK)
- [ ] RPC set_active_org vérifie membership + org active avant upsert
- [ ] RPC set_active_org refuse si user non membre → exception
- [ ] RPC set_active_org refuse si org suspendue → exception
- [ ] get_user_org_id() prend user_org_context en priorité, fallback membership
- [ ] Switch org en UI → data change immédiat sur toutes les pages
- [ ] Aucune donnée inter-org visible après switch
- [ ] Edge functions (email) utilisent user_org_context pour branding
- [ ] Email envoyé avec From brandé (org_branding.email_from_name/address)
- [ ] Fallback From global si domaine non vérifié ou branding absent
- [ ] Footer email contient "Envoyé par {org_name}"
- [ ] reply_to configuré si renseigné dans org_branding

## Invitations / Onboarding (Sprint 7C)
- [ ] Admin centre → onglet Invitations → envoyer invitation par email
- [ ] Email reçu avec lien d'invitation brandé (logo/couleur du centre)
- [ ] Clic lien → si connecté : acceptation directe + membership créé
- [ ] Clic lien → si non connecté : redirigé vers /auth, puis acceptation post-login
- [ ] Invitation acceptée → set_active_org appelé automatiquement
- [ ] Invitation expirée → message clair "Invitation invalide ou expirée"
- [ ] Renvoyer / annuler invitation depuis l'onglet admin
- [ ] RLS : org_admin ne voit pas les invitations d'un autre centre
- [ ] Doublon email → message "invitation déjà en cours"

## Packs de contenus (Sprint 7C)
- [ ] Super admin → /platform/packs : créer pack "T3P Base"
- [ ] Admin centre → onglet Contenu → voir packs disponibles
- [ ] Appliquer pack → contenus copiés avec org_id du centre courant
- [ ] Export JSON → fichier téléchargé avec QCM/fiches/flashcards/templates
- [ ] Import JSON → contenus importés avec org_id courant
- [ ] RLS : pas d'accès aux contenus d'un autre org
- [ ] Idempotence : appliquer 2x le même pack crée de nouvelles copies (pas de déduplication)

## Ops & Monitoring (Sprint 7C)
- [ ] Admin centre → onglet Ops → événements récents filtrables (info/warn/error)
- [ ] Health checks : email/PDF/storage avec statut OK/warn/error
- [ ] Super admin → /platform/ops : vue globale des événements
- [ ] Events créés automatiquement : invite_sent, pack_forked, pack_imported
- [ ] RLS : org isolation stricte sur app_events

## Storage sécurisé
- [ ] Bucket `generated-docs` privé (pas d'accès public)
- [ ] Accès uniquement via signed URL courte durée
- [ ] Admin peut accéder à tous les fichiers
- [ ] Apprenant ne peut lire que son propre dossier (storage RLS)
