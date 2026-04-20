-- ============================================================
-- Drop Academy · Migration initiale
-- ============================================================

-- Profiles
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null unique,
  prenom text not null,
  nom text not null,
  email text not null,
  profession text check (profession in ('VTC', 'Taxi', 'VMDTR')) not null,
  role text check (role in ('apprenant', 'admin')) not null default 'apprenant',
  created_at timestamptz default now()
);

-- Modules
create table if not exists public.modules (
  id uuid primary key default gen_random_uuid(),
  code text not null unique, -- A, B, C, D, E, F, G
  titre text not null,
  description text,
  couleur text not null default 'indigo',
  ordre integer not null,
  actif boolean default true,
  created_at timestamptz default now()
);

-- Leçons
create table if not exists public.lecons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid references public.modules(id) on delete cascade not null,
  titre text not null,
  slug text not null,
  html_path text not null, -- ex: /prototype-module-a/lecon-1-vue-ensemble-t3p.html
  ordre integer not null,
  duree_minutes integer default 5,
  created_at timestamptz default now(),
  unique(module_id, slug)
);

-- Inscriptions
create table if not exists public.inscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  module_id uuid references public.modules(id) on delete cascade not null,
  inscrit_le timestamptz default now(),
  unique(user_id, module_id)
);

-- Progression
create table if not exists public.progression (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  lecon_id uuid references public.lecons(id) on delete cascade not null,
  termine_le timestamptz default now(),
  score_qcm integer check (score_qcm between 0 and 100),
  unique(user_id, lecon_id)
);

-- ============================================================
-- RLS (Row Level Security)
-- ============================================================

alter table public.profiles enable row level security;
alter table public.modules enable row level security;
alter table public.lecons enable row level security;
alter table public.inscriptions enable row level security;
alter table public.progression enable row level security;

-- Profiles : chacun voit son propre profil, admin voit tout
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = user_id);

create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = user_id);

create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = user_id);

-- Modules : tout le monde peut lire
create policy "modules_select_all" on public.modules
  for select using (true);

-- Admin peut tout sur modules
create policy "modules_admin_all" on public.modules
  for all using (
    exists (select 1 from public.profiles where user_id = auth.uid() and role = 'admin')
  );

-- Leçons : tout le monde peut lire
create policy "lecons_select_all" on public.lecons
  for select using (true);

-- Admin peut tout sur lecons
create policy "lecons_admin_all" on public.lecons
  for all using (
    exists (select 1 from public.profiles where user_id = auth.uid() and role = 'admin')
  );

-- Inscriptions : chacun ses inscriptions
create policy "inscriptions_select_own" on public.inscriptions
  for select using (auth.uid() = user_id);

create policy "inscriptions_insert_own" on public.inscriptions
  for insert with check (auth.uid() = user_id);

-- Admin voit toutes les inscriptions
create policy "inscriptions_admin_all" on public.inscriptions
  for all using (
    exists (select 1 from public.profiles where user_id = auth.uid() and role = 'admin')
  );

-- Progression : chacun sa progression
create policy "progression_select_own" on public.progression
  for select using (auth.uid() = user_id);

create policy "progression_insert_own" on public.progression
  for insert with check (auth.uid() = user_id);

create policy "progression_upsert_own" on public.progression
  for update using (auth.uid() = user_id);

-- Admin voit toute la progression
create policy "progression_admin_all" on public.progression
  for all using (
    exists (select 1 from public.profiles where user_id = auth.uid() and role = 'admin')
  );

-- ============================================================
-- Trigger : créer profil auto à l'inscription
-- ============================================================

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (user_id, prenom, nom, email, profession)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'prenom', ''),
    coalesce(new.raw_user_meta_data->>'nom', ''),
    new.email,
    coalesce(new.raw_user_meta_data->>'profession', 'VTC')
  );
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- Données initiales : 5 modules communs
-- ============================================================

insert into public.modules (code, titre, description, couleur, ordre) values
  ('A', 'Droit & réglementation', 'Cadre légal T3P, licences, obligations du conducteur', 'indigo', 1),
  ('B', 'Gestion d''entreprise', 'Comptabilité, charges, formes juridiques, TVA', 'violet', 2),
  ('C', 'Sécurité routière', 'Code de la route, alcool, accident, éco-conduite', 'emerald', 3),
  ('D', 'Français professionnel', 'Communication client, accueil, conversation neutre', 'teal', 4),
  ('E', 'Anglais professionnel', 'Welcome on board, requests, comfort, goodbye', 'sky', 5)
on conflict (code) do nothing;

-- ============================================================
-- Données initiales : leçons Module A
-- ============================================================

insert into public.lecons (module_id, titre, slug, html_path, ordre, duree_minutes)
select m.id, l.titre, l.slug, l.html_path, l.ordre, l.duree
from public.modules m
cross join (values
  ('Vue d''ensemble T3P', 'vue-ensemble-t3p', '/prototype-module-a/lecon-1-vue-ensemble-t3p.html', 1, 5),
  ('Voie publique & zones', 'voie-publique', '/prototype-module-a/lecon-2-voie-publique.html', 2, 5),
  ('Le véhicule', 'vehicule', '/prototype-module-a/lecon-3-vehicule.html', 3, 5),
  ('Le conducteur', 'conducteur', '/prototype-module-a/lecon-4-conducteur.html', 4, 5),
  ('Organismes & licences', 'organismes', '/prototype-module-a/lecon-5-organismes.html', 5, 5),
  ('Assurances', 'assurances', '/prototype-module-a/lecon-6-assurances.html', 6, 5),
  ('Contrôles & documents', 'controles-documents', '/prototype-module-a/lecon-7-controles-documents.html', 7, 5),
  ('Sanctions', 'sanctions', '/prototype-module-a/lecon-8-sanctions.html', 8, 5),
  ('PMR & discriminations', 'pmr-discriminations', '/prototype-module-a/lecon-9-pmr-discriminations.html', 9, 5)
) as l(titre, slug, html_path, ordre, duree)
where m.code = 'A'
on conflict (module_id, slug) do nothing;

-- Module B
insert into public.lecons (module_id, titre, slug, html_path, ordre, duree_minutes)
select m.id, l.titre, l.slug, l.html_path, l.ordre, l.duree
from public.modules m
cross join (values
  ('Obligations comptables', 'obligations-comptables', '/prototype-module-b/lecon-1-obligations-comptables.html', 1, 6),
  ('Charges & coût de revient', 'charges-cout-revient', '/prototype-module-b/lecon-2-charges-cout-revient.html', 2, 7),
  ('Résultat & seuil de rentabilité', 'resultat-seuil-rentabilite', '/prototype-module-b/lecon-3-resultat-seuil-rentabilite.html', 3, 7),
  ('Amortissements', 'amortissements', '/prototype-module-b/lecon-4-amortissements.html', 4, 6),
  ('Formes juridiques', 'formes-juridiques', '/prototype-module-b/lecon-5-formes-juridiques.html', 5, 6),
  ('Régimes d''imposition', 'regimes-imposition', '/prototype-module-b/lecon-6-regimes-imposition.html', 6, 6),
  ('Formalités & TVA', 'formalites-tva', '/prototype-module-b/lecon-7-formalites-tva.html', 7, 6),
  ('La CMA', 'cma', '/prototype-module-b/lecon-8-cma.html', 8, 4),
  ('Régimes sociaux', 'regimes-sociaux', '/prototype-module-b/lecon-9-regimes-sociaux.html', 9, 5)
) as l(titre, slug, html_path, ordre, duree)
where m.code = 'B'
on conflict (module_id, slug) do nothing;

-- Module C
insert into public.lecons (module_id, titre, slug, html_path, ordre, duree_minutes)
select m.id, l.titre, l.slug, l.html_path, l.ordre, l.duree
from public.modules m
cross join (values
  ('Signalisation & code', 'signalisation', '/prototype-module-c/lecon-1-signalisation.html', 1, 5),
  ('Alcool, stups & fatigue', 'alcool-stups', '/prototype-module-c/lecon-2-alcool-stups.html', 2, 6),
  ('Téléphone & distracteurs', 'telephone', '/prototype-module-c/lecon-3-telephone.html', 3, 5),
  ('Entretien & documents', 'entretien', '/prototype-module-c/lecon-4-entretien.html', 4, 5),
  ('Accident — PAS', 'accident-pas', '/prototype-module-c/lecon-5-accident-pas.html', 5, 6),
  ('Constat amiable', 'constat', '/prototype-module-c/lecon-6-constat.html', 6, 5),
  ('Sanctions & barème', 'sanctions', '/prototype-module-c/lecon-7-sanctions.html', 7, 5),
  ('Permis à points', 'permis', '/prototype-module-c/lecon-8-permis.html', 8, 5),
  ('Éco-conduite & prise en charge', 'eco-passager', '/prototype-module-c/lecon-9-eco-passager.html', 9, 5)
) as l(titre, slug, html_path, ordre, duree)
where m.code = 'C'
on conflict (module_id, slug) do nothing;

-- Module D
insert into public.lecons (module_id, titre, slug, html_path, ordre, duree_minutes)
select m.id, l.titre, l.slug, l.html_path, l.ordre, l.duree
from public.modules m
cross join (values
  ('Panorama & examen', 'panorama-examen', '/prototype-module-d/lecon-1-panorama-examen.html', 1, 4),
  ('Accueillir la clientèle', 'accueil-clientele', '/prototype-module-d/lecon-2-accueil-clientele.html', 2, 8),
  ('Comprendre la demande', 'comprendre-demande', '/prototype-module-d/lecon-3-comprendre-demande.html', 3, 7),
  ('Confort client', 'confort-client', '/prototype-module-d/lecon-4-confort-client.html', 4, 6),
  ('Conversation neutre', 'conversation-neutre', '/prototype-module-d/lecon-5-conversation-neutre.html', 5, 9),
  ('Prendre congé', 'prendre-conge', '/prototype-module-d/lecon-6-prendre-conge.html', 6, 5),
  ('Texte 1 — Accueil', 'texte-1-accueil', '/prototype-module-d/lecon-7-texte-1-accueil.html', 7, 8),
  ('Texte 2 — Communication', 'texte-2-communication', '/prototype-module-d/lecon-8-texte-2-communication.html', 8, 8),
  ('Révision & phrases-clés', 'revision-phrases-cles', '/prototype-module-d/lecon-9-revision-phrases-cles.html', 9, 10)
) as l(titre, slug, html_path, ordre, duree)
where m.code = 'D'
on conflict (module_id, slug) do nothing;

-- Module E
insert into public.lecons (module_id, titre, slug, html_path, ordre, duree_minutes)
select m.id, l.titre, l.slug, l.html_path, l.ordre, l.duree
from public.modules m
cross join (values
  ('Panorama Module E', 'panorama-module-e', '/prototype-module-e/lecon-1-panorama-module-e.html', 1, 4),
  ('Grammaire A2 essentielle', 'grammaire-a2', '/prototype-module-e/lecon-2-grammaire-a2.html', 2, 8),
  ('Situation 1 — Welcome', 'situation1-welcome', '/prototype-module-e/lecon-3-situation1-welcome.html', 3, 7),
  ('Situation 2 — Requests', 'situation2-requests', '/prototype-module-e/lecon-4-situation2-requests.html', 4, 7),
  ('Situation 3 — Comfort', 'situation3-comfort', '/prototype-module-e/lecon-5-situation3-comfort.html', 5, 6),
  ('Situation 4 — Small talk', 'situation4-smalltalk', '/prototype-module-e/lecon-6-situation4-smalltalk.html', 6, 7),
  ('Situation 5 — Goodbye', 'situation5-goodbye', '/prototype-module-e/lecon-7-situation5-goodbye.html', 7, 6),
  ('QCM 20 questions', 'qcm-20-questions', '/prototype-module-e/lecon-8-qcm-20-questions.html', 8, 12),
  ('Récap 5 phrases-clés', 'recap-5phrases', '/prototype-module-e/lecon-9-recap-5phrases.html', 9, 8)
) as l(titre, slug, html_path, ordre, duree)
where m.code = 'E'
on conflict (module_id, slug) do nothing;
