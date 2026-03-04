import { validatePassword } from "@/lib/auth-security";
import { Check, X } from "lucide-react";

interface Props {
  password: string;
}

export default function PasswordStrengthIndicator({ password }: Props) {
  if (!password) return null;

  const { errors, strength } = validatePassword(password);

  const rules = [
    { label: "12 caractères minimum", met: password.length >= 12 },
    { label: "1 majuscule", met: /[A-Z]/.test(password) },
    { label: "1 minuscule", met: /[a-z]/.test(password) },
    { label: "1 chiffre", met: /[0-9]/.test(password) },
    { label: "1 caractère spécial", met: /[^A-Za-z0-9]/.test(password) },
  ];

  const strengthColors = {
    weak: "bg-destructive",
    medium: "bg-amber-500",
    strong: "bg-emerald-500",
  };

  const strengthLabels = {
    weak: "Faible",
    medium: "Moyen",
    strong: "Fort",
  };

  const strengthWidth = {
    weak: "33%",
    medium: "66%",
    strong: "100%",
  };

  return (
    <div className="space-y-2 mt-2">
      {/* Strength bar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${strengthColors[strength]}`}
            style={{ width: strengthWidth[strength] }}
          />
        </div>
        <span className="text-xs text-muted-foreground">{strengthLabels[strength]}</span>
      </div>

      {/* Rules checklist */}
      <ul className="space-y-1">
        {rules.map((rule) => (
          <li key={rule.label} className="flex items-center gap-1.5 text-xs">
            {rule.met ? (
              <Check className="w-3 h-3 text-emerald-500" />
            ) : (
              <X className="w-3 h-3 text-destructive" />
            )}
            <span className={rule.met ? "text-muted-foreground" : "text-destructive"}>
              {rule.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
