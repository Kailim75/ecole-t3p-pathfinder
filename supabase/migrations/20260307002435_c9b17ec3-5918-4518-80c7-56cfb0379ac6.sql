
-- Drop partial unique index that doesn't work with PostgREST onConflict
DROP INDEX IF EXISTS public.uq_module_assets_primary;

-- Deduplicate: keep only latest row per (org_id, module_id, asset_type)
DELETE FROM public.module_assets a
USING public.module_assets b
WHERE a.org_id = b.org_id
  AND a.module_id = b.module_id
  AND a.asset_type = b.asset_type
  AND a.created_at < b.created_at;

-- Add plain unique constraint
ALTER TABLE public.module_assets
ADD CONSTRAINT module_assets_org_module_type_uniq
UNIQUE (org_id, module_id, asset_type);
