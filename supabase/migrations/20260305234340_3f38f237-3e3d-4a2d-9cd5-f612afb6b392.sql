
-- Seed function: call as org_admin to populate formations/modules/mappings for current org
CREATE OR REPLACE FUNCTION public.seed_t3p_formations_for_org()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id uuid;
  v_mod_ids jsonb := '{}'::jsonb;
  v_form_ids jsonb := '{}'::jsonb;
  v_mid uuid;
  v_fid uuid;
BEGIN
  v_org_id := public.get_user_org_id(auth.uid());
  IF v_org_id IS NULL THEN RAISE EXCEPTION 'No org context'; END IF;
  IF NOT public.is_org_admin(auth.uid(), v_org_id) THEN RAISE EXCEPTION 'Not org admin'; END IF;

  -- ===== MODULES =====
  -- Tronc commun
  INSERT INTO public.modules (org_id, code, title, description, order_index) VALUES
    (v_org_id, 'COMMUN_A', 'A - Réglementation du T3P et prévention des discriminations et des violences sexuelles et sexistes', 'Module A du tronc commun', 10),
    (v_org_id, 'COMMUN_B', 'B - Gestion', 'Module B du tronc commun', 20),
    (v_org_id, 'COMMUN_C', 'C - Sécurité routière', 'Module C du tronc commun', 30),
    (v_org_id, 'COMMUN_D', 'D - Français', 'Module D du tronc commun', 40),
    (v_org_id, 'COMMUN_E', 'E - Anglais', 'Module E du tronc commun', 50)
  ON CONFLICT (org_id, code) DO NOTHING;

  -- Taxi
  INSERT INTO public.modules (org_id, code, title, description, order_index) VALUES
    (v_org_id, 'TAXI_FT', 'F(T) - Connaissance du territoire et réglementation locale', 'Module F spécifique Taxi', 60),
    (v_org_id, 'TAXI_GT', 'G(T) - Réglementation nationale spécifique aux taxis', 'Module G spécifique Taxi', 70)
  ON CONFLICT (org_id, code) DO NOTHING;

  -- VTC
  INSERT INTO public.modules (org_id, code, title, description, order_index) VALUES
    (v_org_id, 'VTC_FV', 'F(V) - Développement commercial', 'Module F spécifique VTC', 60),
    (v_org_id, 'VTC_GV', 'G(V) - Réglementation nationale spécifique de l''activité de VTC', 'Module G spécifique VTC', 70)
  ON CONFLICT (org_id, code) DO NOTHING;

  -- VMDTR
  INSERT INTO public.modules (org_id, code, title, description, order_index) VALUES
    (v_org_id, 'VMDTR_FM', 'F(M) - Sécurité routière spécifique à l''usage et à la conduite de motocyclettes', 'Module F spécifique VMDTR', 60),
    (v_org_id, 'VMDTR_GM', 'G(M) - Prise en charge du passager', 'Module G spécifique VMDTR', 70)
  ON CONFLICT (org_id, code) DO NOTHING;

  -- ===== FORMATIONS =====
  INSERT INTO public.formations (org_id, code, name) VALUES
    (v_org_id, 'taxi_initial', 'Formation initiale Taxi'),
    (v_org_id, 'vtc_initial', 'Formation initiale VTC'),
    (v_org_id, 'vmdtr_initial', 'Formation initiale VMDTR'),
    (v_org_id, 'passerelle_taxi', 'Passerelle Taxi'),
    (v_org_id, 'passerelle_vtc', 'Passerelle VTC'),
    (v_org_id, 'passerelle_vmdtr', 'Passerelle VMDTR')
  ON CONFLICT (org_id, code) DO NOTHING;

  -- ===== FORMATION_MODULES MAPPING =====
  -- Helper: collect IDs
  -- taxi_initial: COMMUN_A..E + TAXI_FT + TAXI_GT
  INSERT INTO public.formation_modules (org_id, formation_id, module_id, order_index)
  SELECT v_org_id, f.id, m.id,
    CASE m.code
      WHEN 'COMMUN_A' THEN 10 WHEN 'COMMUN_B' THEN 20 WHEN 'COMMUN_C' THEN 30
      WHEN 'COMMUN_D' THEN 40 WHEN 'COMMUN_E' THEN 50
      WHEN 'TAXI_FT' THEN 60 WHEN 'TAXI_GT' THEN 70
    END
  FROM public.formations f, public.modules m
  WHERE f.org_id = v_org_id AND f.code = 'taxi_initial'
    AND m.org_id = v_org_id AND m.code IN ('COMMUN_A','COMMUN_B','COMMUN_C','COMMUN_D','COMMUN_E','TAXI_FT','TAXI_GT')
  ON CONFLICT (formation_id, module_id) DO NOTHING;

  -- vtc_initial
  INSERT INTO public.formation_modules (org_id, formation_id, module_id, order_index)
  SELECT v_org_id, f.id, m.id,
    CASE m.code
      WHEN 'COMMUN_A' THEN 10 WHEN 'COMMUN_B' THEN 20 WHEN 'COMMUN_C' THEN 30
      WHEN 'COMMUN_D' THEN 40 WHEN 'COMMUN_E' THEN 50
      WHEN 'VTC_FV' THEN 60 WHEN 'VTC_GV' THEN 70
    END
  FROM public.formations f, public.modules m
  WHERE f.org_id = v_org_id AND f.code = 'vtc_initial'
    AND m.org_id = v_org_id AND m.code IN ('COMMUN_A','COMMUN_B','COMMUN_C','COMMUN_D','COMMUN_E','VTC_FV','VTC_GV')
  ON CONFLICT (formation_id, module_id) DO NOTHING;

  -- vmdtr_initial
  INSERT INTO public.formation_modules (org_id, formation_id, module_id, order_index)
  SELECT v_org_id, f.id, m.id,
    CASE m.code
      WHEN 'COMMUN_A' THEN 10 WHEN 'COMMUN_B' THEN 20 WHEN 'COMMUN_C' THEN 30
      WHEN 'COMMUN_D' THEN 40 WHEN 'COMMUN_E' THEN 50
      WHEN 'VMDTR_FM' THEN 60 WHEN 'VMDTR_GM' THEN 70
    END
  FROM public.formations f, public.modules m
  WHERE f.org_id = v_org_id AND f.code = 'vmdtr_initial'
    AND m.org_id = v_org_id AND m.code IN ('COMMUN_A','COMMUN_B','COMMUN_C','COMMUN_D','COMMUN_E','VMDTR_FM','VMDTR_GM')
  ON CONFLICT (formation_id, module_id) DO NOTHING;

  -- passerelle_taxi: only TAXI_FT + TAXI_GT
  INSERT INTO public.formation_modules (org_id, formation_id, module_id, order_index)
  SELECT v_org_id, f.id, m.id,
    CASE m.code WHEN 'TAXI_FT' THEN 10 WHEN 'TAXI_GT' THEN 20 END
  FROM public.formations f, public.modules m
  WHERE f.org_id = v_org_id AND f.code = 'passerelle_taxi'
    AND m.org_id = v_org_id AND m.code IN ('TAXI_FT','TAXI_GT')
  ON CONFLICT (formation_id, module_id) DO NOTHING;

  -- passerelle_vtc
  INSERT INTO public.formation_modules (org_id, formation_id, module_id, order_index)
  SELECT v_org_id, f.id, m.id,
    CASE m.code WHEN 'VTC_FV' THEN 10 WHEN 'VTC_GV' THEN 20 END
  FROM public.formations f, public.modules m
  WHERE f.org_id = v_org_id AND f.code = 'passerelle_vtc'
    AND m.org_id = v_org_id AND m.code IN ('VTC_FV','VTC_GV')
  ON CONFLICT (formation_id, module_id) DO NOTHING;

  -- passerelle_vmdtr
  INSERT INTO public.formation_modules (org_id, formation_id, module_id, order_index)
  SELECT v_org_id, f.id, m.id,
    CASE m.code WHEN 'VMDTR_FM' THEN 10 WHEN 'VMDTR_GM' THEN 20 END
  FROM public.formations f, public.modules m
  WHERE f.org_id = v_org_id AND f.code = 'passerelle_vmdtr'
    AND m.org_id = v_org_id AND m.code IN ('VMDTR_FM','VMDTR_GM')
  ON CONFLICT (formation_id, module_id) DO NOTHING;

  RETURN jsonb_build_object('ok', true, 'org_id', v_org_id);
END;
$$;
