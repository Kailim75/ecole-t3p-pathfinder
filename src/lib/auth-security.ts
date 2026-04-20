// Password validation & auth security utilities

const COMMON_PASSWORDS = [
  "password", "password1", "password123", "123456", "12345678", "123456789",
  "1234567890", "abc123", "qwerty", "azerty", "letmein", "welcome",
  "monkey", "dragon", "master", "admin", "login", "princess",
  "football", "shadow", "sunshine", "trustno1", "iloveyou",
  "batman", "access", "hello", "charlie", "donald",
];

export interface PasswordValidation {
  valid: boolean;
  errors: string[];
  strength: "weak" | "medium" | "strong";
}

export function validatePassword(password: string): PasswordValidation {
  const errors: string[] = [];

  if (password.length < 12) {
    errors.push("Au moins 12 caractères requis");
  }
  if (!/[A-Z]/.test(password)) {
    errors.push("Au moins 1 lettre majuscule");
  }
  if (!/[a-z]/.test(password)) {
    errors.push("Au moins 1 lettre minuscule");
  }
  if (!/[0-9]/.test(password)) {
    errors.push("Au moins 1 chiffre");
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push("Au moins 1 caractère spécial (!@#$%...)");
  }
  if (COMMON_PASSWORDS.includes(password.toLowerCase())) {
    errors.push("Ce mot de passe est trop courant");
  }

  let strength: "weak" | "medium" | "strong" = "weak";
  if (errors.length === 0) {
    strength = password.length >= 16 ? "strong" : "medium";
  } else if (errors.length <= 2) {
    strength = "medium";
  }

  return { valid: errors.length === 0, errors, strength };
}

// Map Supabase auth error messages to French user-friendly messages
export function mapAuthError(errorMessage: string): string {
  const msg = errorMessage.toLowerCase();

  if (msg.includes("password") && (msg.includes("leaked") || msg.includes("compromis") || msg.includes("hibp") || msg.includes("breached"))) {
    return "Ce mot de passe a été compromis lors d'une fuite de données. Veuillez en choisir un autre.";
  }
  if (msg.includes("password") && (msg.includes("weak") || msg.includes("too short") || msg.includes("strength"))) {
    return "Le mot de passe est trop faible. Utilisez au moins 12 caractères avec majuscules, minuscules, chiffres et caractères spéciaux.";
  }
  if (msg.includes("invalid login credentials") || msg.includes("invalid_credentials")) {
    return "Email ou mot de passe incorrect.";
  }
  if (msg.includes("email not confirmed")) {
    return "Veuillez confirmer votre email avant de vous connecter. Vérifiez votre boîte de réception.";
  }
  if (msg.includes("user already registered") || msg.includes("already been registered")) {
    return "Un compte existe déjà avec cet email.";
  }
  if (msg.includes("signup_disabled")) {
    return "Les inscriptions sont actuellement désactivées.";
  }
  if (msg.includes("token") && (msg.includes("expired") || msg.includes("invalid"))) {
    return "Le lien a expiré ou est invalide. Veuillez refaire la demande.";
  }
  if (msg.includes("rate limit") || msg.includes("too many requests")) {
    return "Trop de tentatives. Veuillez patienter quelques minutes.";
  }
  if (msg.includes("email")) {
    return "Adresse email invalide.";
  }

  return errorMessage;
}

// Rate limiting (client-side throttle)
const RATE_LIMIT_KEY = "auth_rate_limit";
const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 10_000; // 10 seconds

interface RateLimitState {
  attempts: number;
  lockedUntil: number | null;
}

function getRateLimitState(): RateLimitState {
  try {
    const raw = localStorage.getItem(RATE_LIMIT_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { attempts: 0, lockedUntil: null };
}

function setRateLimitState(state: RateLimitState) {
  try {
    localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(state));
  } catch {}
}

export function checkRateLimit(): { allowed: boolean; remainingSeconds: number } {
  const state = getRateLimitState();
  const now = Date.now();

  if (state.lockedUntil && now < state.lockedUntil) {
    return { allowed: false, remainingSeconds: Math.ceil((state.lockedUntil - now) / 1000) };
  }

  // Reset if cooldown passed
  if (state.lockedUntil && now >= state.lockedUntil) {
    setRateLimitState({ attempts: 0, lockedUntil: null });
  }

  return { allowed: true, remainingSeconds: 0 };
}

export function recordAuthAttempt(success: boolean) {
  if (success) {
    setRateLimitState({ attempts: 0, lockedUntil: null });
    return;
  }

  const state = getRateLimitState();
  state.attempts += 1;

  if (state.attempts >= MAX_ATTEMPTS) {
    state.lockedUntil = Date.now() + COOLDOWN_MS;
  }

  setRateLimitState(state);
}
