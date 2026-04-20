export type VarSchema = { key: string; label?: string; required?: boolean };

export function getMissingFields(schema: VarSchema[], data: Record<string, any>) {
  const missing: { key: string; label: string }[] = [];
  for (const v of schema || []) {
    if (v.required === false) continue;
    const value = v.key.split(".").reduce((acc: any, k: string) => acc?.[k], data);
    const empty = value === null || value === undefined || String(value).trim() === "";
    if (empty) missing.push({ key: v.key, label: v.label || v.key });
  }
  return missing;
}

export function extractVariablesFromHtml(html: string): VarSchema[] {
  const re = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
  const set = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) set.add(m[1]);
  return [...set].sort().map((key) => ({ key, label: key, required: true }));
}
