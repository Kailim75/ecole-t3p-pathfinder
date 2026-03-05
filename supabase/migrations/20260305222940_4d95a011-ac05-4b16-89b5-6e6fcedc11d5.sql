
-- Drop old policies first
DROP POLICY IF EXISTS "Admins can manage document_templates" ON public.document_templates;
DROP POLICY IF EXISTS "Authenticated can view published templates" ON public.document_templates;
DROP POLICY IF EXISTS "Org admins can manage own jobs" ON public.document_generation_jobs;
DROP POLICY IF EXISTS "Users can view own jobs" ON public.document_generation_jobs;
DROP POLICY IF EXISTS "Super admins can manage all jobs" ON public.document_generation_jobs;
DROP POLICY IF EXISTS "Org admins can view own logs" ON public.document_generation_logs;
DROP POLICY IF EXISTS "Org admins can insert own logs" ON public.document_generation_logs;
DROP POLICY IF EXISTS "Super admins can manage all logs" ON public.document_generation_logs;

-- Templates: read for org members, manage for org_admin
CREATE POLICY tpl_read ON public.document_templates
  FOR SELECT USING (
    org_id = public.get_user_org_id(auth.uid())
    AND public.is_org_member(auth.uid(), org_id)
  );

CREATE POLICY tpl_manage_admin ON public.document_templates
  FOR ALL USING (
    org_id = public.get_user_org_id(auth.uid())
    AND public.is_org_admin(auth.uid(), org_id)
  ) WITH CHECK (
    org_id = public.get_user_org_id(auth.uid())
    AND public.is_org_admin(auth.uid(), org_id)
  );

-- Jobs: org_admin sees all org jobs, member sees own jobs
CREATE POLICY jobs_read ON public.document_generation_jobs
  FOR SELECT USING (
    org_id = public.get_user_org_id(auth.uid())
    AND (
      public.is_org_admin(auth.uid(), org_id)
      OR user_id = auth.uid()
    )
  );

CREATE POLICY jobs_write_member ON public.document_generation_jobs
  FOR INSERT WITH CHECK (
    org_id = public.get_user_org_id(auth.uid())
    AND public.is_org_member(auth.uid(), org_id)
  );

CREATE POLICY jobs_update_admin ON public.document_generation_jobs
  FOR UPDATE USING (
    org_id = public.get_user_org_id(auth.uid())
    AND public.is_org_admin(auth.uid(), org_id)
  ) WITH CHECK (
    org_id = public.get_user_org_id(auth.uid())
    AND public.is_org_admin(auth.uid(), org_id)
  );

-- Logs: org_admin all, member reads if job belongs to them
CREATE POLICY logs_read ON public.document_generation_logs
  FOR SELECT USING (
    org_id = public.get_user_org_id(auth.uid())
    AND (
      public.is_org_admin(auth.uid(), org_id)
      OR EXISTS (
        SELECT 1 FROM public.document_generation_jobs j
        WHERE j.id = job_id
          AND j.org_id = public.get_user_org_id(auth.uid())
          AND j.user_id = auth.uid()
      )
    )
  );

CREATE POLICY logs_write_admin ON public.document_generation_logs
  FOR INSERT WITH CHECK (
    org_id = public.get_user_org_id(auth.uid())
    AND public.is_org_admin(auth.uid(), org_id)
  );

-- Super admin full access on all three tables
CREATE POLICY tpl_super ON public.document_templates
  FOR ALL USING (has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY jobs_super ON public.document_generation_jobs
  FOR ALL USING (has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY logs_super ON public.document_generation_logs
  FOR ALL USING (has_role(auth.uid(), 'super_admin'::app_role));
