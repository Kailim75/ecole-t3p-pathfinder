import { Badge } from "@/components/ui/badge";

interface Props {
  value: string;
  onChange: (v: string) => void;
  counts?: Record<string, number>;
}

const filters = [
  { key: "all", label: "Tous" },
  { key: "queued", label: "En attente" },
  { key: "processing", label: "En cours" },
  { key: "generated", label: "Générés" },
  { key: "failed", label: "Échecs" },
];

export default function JobStatusFilters({ value, onChange, counts }: Props) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {filters.map(f => {
        const count = f.key === "all" ? undefined : counts?.[f.key];
        const isActive = value === f.key;
        return (
          <button
            key={f.key}
            onClick={() => onChange(f.key)}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium transition-colors border ${
              isActive
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:bg-accent"
            }`}
          >
            {f.label}
            {count !== undefined && count > 0 && (
              <Badge variant={isActive ? "secondary" : "outline"} className="h-4 px-1 text-[10px]">
                {count}
              </Badge>
            )}
          </button>
        );
      })}
    </div>
  );
}
