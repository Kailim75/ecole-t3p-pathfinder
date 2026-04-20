
-- =============================================
-- P0 FIX: Replace has_role(auth.uid(), 'admin'::app_role) 
-- with org-scoped checks on all dangerous policies
-- =============================================

-- 1. BADGES (no org_id, no user_id → org_admin of own org + super_admin)
DROP POLICY IF EXISTS "Admins can manage badges" ON public.badges;
CREATE POLICY "Admins can manage badges" ON public.badges FOR ALL
  USING (has_role(auth.uid(), 'super_admin'::app_role) OR is_org_admin(auth.uid(), get_user_org_id(auth.uid())))
  WITH CHECK (has_role(auth.uid(), 'super_admin'::app_role) OR is_org_admin(auth.uid(), get_user_org_id(auth.uid())));

-- 2. COMPLETION_RULES (no org_id → super_admin full, org_admin read)
DROP POLICY IF EXISTS "Admins can manage completion_rules" ON public.completion_rules;
CREATE POLICY "Super admins manage completion_rules" ON public.completion_rules FOR ALL
  USING (has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'super_admin'::app_role));
CREATE POLICY "Org admins can read completion_rules" ON public.completion_rules FOR SELECT
  USING (is_org_admin(auth.uid(), get_user_org_id(auth.uid())));

-- 3. COURSE_RESOURCES (has cohort_id → join cohorts.org_id)
DROP POLICY IF EXISTS "Admins can manage course_resources" ON public.course_resources;
CREATE POLICY "Admins can manage course_resources" ON public.course_resources FOR ALL
  USING (
    has_role(auth.uid(), 'super_admin'::app_role) 
    OR (cohort_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM cohorts c WHERE c.id = course_resources.cohort_id AND is_org_admin(auth.uid(), c.org_id)
    ))
    OR (cohort_id IS NULL AND is_org_admin(auth.uid(), get_user_org_id(auth.uid())))
  )
  WITH CHECK (
    has_role(auth.uid(), 'super_admin'::app_role) 
    OR (cohort_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM cohorts c WHERE c.id = course_resources.cohort_id AND is_org_admin(auth.uid(), c.org_id)
    ))
    OR (cohort_id IS NULL AND is_org_admin(auth.uid(), get_user_org_id(auth.uid())))
  );

-- 4. EMAIL_NOTIFICATIONS_LOG (has user_id → join org membership)
DROP POLICY IF EXISTS "Admins can manage email logs" ON public.email_notifications_log;
CREATE POLICY "Admins can manage email logs" ON public.email_notifications_log FOR ALL
  USING (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM organization_members om
      WHERE om.user_id = email_notifications_log.user_id
        AND is_org_admin(auth.uid(), om.org_id)
    )
  );

-- 5. FLASHCARDS (has cohort_id → join cohorts.org_id)
DROP POLICY IF EXISTS "Admins can manage flashcards" ON public.flashcards;
CREATE POLICY "Admins can manage flashcards" ON public.flashcards FOR ALL
  USING (
    has_role(auth.uid(), 'super_admin'::app_role) 
    OR (cohort_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM cohorts c WHERE c.id = flashcards.cohort_id AND is_org_admin(auth.uid(), c.org_id)
    ))
    OR (cohort_id IS NULL AND is_org_admin(auth.uid(), get_user_org_id(auth.uid())))
  )
  WITH CHECK (
    has_role(auth.uid(), 'super_admin'::app_role) 
    OR (cohort_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM cohorts c WHERE c.id = flashcards.cohort_id AND is_org_admin(auth.uid(), c.org_id)
    ))
    OR (cohort_id IS NULL AND is_org_admin(auth.uid(), get_user_org_id(auth.uid())))
  );

-- 6. NOTIFICATION_PREFERENCES (has user_id → join org membership)
DROP POLICY IF EXISTS "Admins can read all preferences" ON public.notification_preferences;
CREATE POLICY "Admins can read all preferences" ON public.notification_preferences FOR SELECT
  USING (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM organization_members om
      WHERE om.user_id = notification_preferences.user_id
        AND is_org_admin(auth.uid(), om.org_id)
    )
  );

-- 7. POSITIONNEMENT_ATTEMPTS (has test_id → join positionnement_tests.org_id)
DROP POLICY IF EXISTS "Admins can manage positionnement_attempts" ON public.positionnement_attempts;
CREATE POLICY "Admins can manage positionnement_attempts" ON public.positionnement_attempts FOR ALL
  USING (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM positionnement_tests pt
      WHERE pt.id = positionnement_attempts.test_id
        AND is_org_admin(auth.uid(), pt.org_id)
    )
  )
  WITH CHECK (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM positionnement_tests pt
      WHERE pt.id = positionnement_attempts.test_id
        AND is_org_admin(auth.uid(), pt.org_id)
    )
  );

-- 8. POSITIONNEMENT_QUESTIONS (has test_id → join positionnement_tests.org_id)
DROP POLICY IF EXISTS "Admins can manage positionnement_questions" ON public.positionnement_questions;
CREATE POLICY "Admins can manage positionnement_questions" ON public.positionnement_questions FOR ALL
  USING (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM positionnement_tests pt
      WHERE pt.id = positionnement_questions.test_id
        AND is_org_admin(auth.uid(), pt.org_id)
    )
  )
  WITH CHECK (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM positionnement_tests pt
      WHERE pt.id = positionnement_questions.test_id
        AND is_org_admin(auth.uid(), pt.org_id)
    )
  );

-- 9. QCM_EXAMS (has org_id → direct)
DROP POLICY IF EXISTS "Admins can manage exams" ON public.qcm_exams;
CREATE POLICY "Admins can manage exams" ON public.qcm_exams FOR ALL
  USING (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role));

-- 10. REVISION_SHEETS (has cohort_id → join cohorts.org_id)
DROP POLICY IF EXISTS "Admins can manage revision_sheets" ON public.revision_sheets;
CREATE POLICY "Admins can manage revision_sheets" ON public.revision_sheets FOR ALL
  USING (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR (cohort_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM cohorts c WHERE c.id = revision_sheets.cohort_id AND is_org_admin(auth.uid(), c.org_id)
    ))
    OR (cohort_id IS NULL AND is_org_admin(auth.uid(), get_user_org_id(auth.uid())))
  )
  WITH CHECK (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR (cohort_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM cohorts c WHERE c.id = revision_sheets.cohort_id AND is_org_admin(auth.uid(), c.org_id)
    ))
    OR (cohort_id IS NULL AND is_org_admin(auth.uid(), get_user_org_id(auth.uid())))
  );

-- 11. SUBMODULES (no org_id, no FK → org_admin of own org + super_admin)
DROP POLICY IF EXISTS "Admins can manage submodules" ON public.submodules;
CREATE POLICY "Admins can manage submodules" ON public.submodules FOR ALL
  USING (has_role(auth.uid(), 'super_admin'::app_role) OR is_org_admin(auth.uid(), get_user_org_id(auth.uid())))
  WITH CHECK (has_role(auth.uid(), 'super_admin'::app_role) OR is_org_admin(auth.uid(), get_user_org_id(auth.uid())));

-- 12. USER_BADGES (has user_id → join org membership)
DROP POLICY IF EXISTS "Admins can view all badges" ON public.user_badges;
CREATE POLICY "Admins can view all badges" ON public.user_badges FOR SELECT
  USING (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM organization_members om
      WHERE om.user_id = user_badges.user_id
        AND is_org_admin(auth.uid(), om.org_id)
    )
  );

-- 13. USER_ORG_CONTEXT (has user_id → join org membership)
DROP POLICY IF EXISTS "Admins can view all org context" ON public.user_org_context;
CREATE POLICY "Admins can view all org context" ON public.user_org_context FOR SELECT
  USING (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM organization_members om
      WHERE om.user_id = user_org_context.user_id
        AND is_org_admin(auth.uid(), om.org_id)
    )
  );

-- 14. USER_READINESS (has user_id → join org membership)
DROP POLICY IF EXISTS "Admins can view all readiness" ON public.user_readiness;
CREATE POLICY "Admins can view all readiness" ON public.user_readiness FOR SELECT
  USING (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM organization_members om
      WHERE om.user_id = user_readiness.user_id
        AND is_org_admin(auth.uid(), om.org_id)
    )
  );

-- 15. USER_STREAKS (has user_id → join org membership)
DROP POLICY IF EXISTS "Admins can view all streaks" ON public.user_streaks;
CREATE POLICY "Admins can view all streaks" ON public.user_streaks FOR SELECT
  USING (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM organization_members om
      WHERE om.user_id = user_streaks.user_id
        AND is_org_admin(auth.uid(), om.org_id)
    )
  );

-- 16. USER_ROLES INSERT (critical: scope via org membership)
DROP POLICY IF EXISTS "Admins can insert roles (secured)" ON public.user_roles;
CREATE POLICY "Admins can insert roles (secured)" ON public.user_roles FOR INSERT
  WITH CHECK (
    CASE
      WHEN has_role(auth.uid(), 'super_admin'::app_role) THEN true
      ELSE (
        role <> 'super_admin'::app_role
        AND EXISTS (
          SELECT 1 FROM organization_members om
          WHERE om.user_id = user_roles.user_id
            AND is_org_admin(auth.uid(), om.org_id)
        )
      )
    END
  );

-- 17. USER_ROLES UPDATE (same fix)
DROP POLICY IF EXISTS "Admins can update roles (secured)" ON public.user_roles;
CREATE POLICY "Admins can update roles (secured)" ON public.user_roles FOR UPDATE
  USING (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM organization_members om
      WHERE om.user_id = user_roles.user_id
        AND is_org_admin(auth.uid(), om.org_id)
    )
  )
  WITH CHECK (
    CASE
      WHEN has_role(auth.uid(), 'super_admin'::app_role) THEN true
      ELSE (
        role <> 'super_admin'::app_role
        AND EXISTS (
          SELECT 1 FROM organization_members om
          WHERE om.user_id = user_roles.user_id
            AND is_org_admin(auth.uid(), om.org_id)
        )
      )
    END
  );

-- 18. PROFILES SELECT - fix platform has_role to org-scoped
DROP POLICY IF EXISTS "Org members can view org profiles" ON public.profiles;
CREATE POLICY "Org members can view org profiles" ON public.profiles FOR SELECT
  USING (
    auth.uid() = user_id
    OR has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM organization_members om
      WHERE om.user_id = profiles.user_id
        AND (is_org_admin(auth.uid(), om.org_id) OR has_org_role(auth.uid(), om.org_id, 'formateur'::text))
    )
  );
