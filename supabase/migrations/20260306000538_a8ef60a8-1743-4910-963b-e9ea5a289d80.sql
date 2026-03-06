
-- A) Add unique constraint on formation_modules to prevent duplicates
ALTER TABLE public.formation_modules
  ADD CONSTRAINT formation_modules_org_formation_module_unique
  UNIQUE (org_id, formation_id, module_id);

-- B) Add module_type column to modules
ALTER TABLE public.modules
  ADD COLUMN IF NOT EXISTS module_type text NOT NULL DEFAULT 'common';
