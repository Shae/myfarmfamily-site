/**
 * Email password rules, matching the app's PasswordRules.java and Supabase Auth:
 * at least 8 characters with an uppercase letter, a lowercase letter, a digit,
 * and a symbol from Supabase's symbol set.
 */
export const MIN_LENGTH = 8;
export const SYMBOLS = "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~";

export const RULES = [
  { id: "length", label: "At least 8 characters" },
  { id: "upper", label: "An uppercase letter (A–Z)" },
  { id: "lower", label: "A lowercase letter (a–z)" },
  { id: "digit", label: "A number (0–9)" },
  { id: "symbol", label: "A symbol, like ! @ # $ % & *" },
] as const;

export function longEnough(password: string | null | undefined): boolean {
  return password != null && password.length >= MIN_LENGTH;
}

export function hasUpper(password: string | null | undefined): boolean {
  return any(password, "A", "Z");
}

export function hasLower(password: string | null | undefined): boolean {
  return any(password, "a", "z");
}

export function hasDigit(password: string | null | undefined): boolean {
  return any(password, "0", "9");
}

export function hasSymbol(password: string | null | undefined): boolean {
  if (password == null) return false;
  for (const char of password) {
    if (SYMBOLS.includes(char)) return true;
  }
  return false;
}

export function allPass(password: string | null | undefined): boolean {
  return longEnough(password) && hasUpper(password) && hasLower(password) && hasDigit(password) && hasSymbol(password);
}

export function ruleMet(id: (typeof RULES)[number]["id"], password: string): boolean {
  if (id === "length") return longEnough(password);
  if (id === "upper") return hasUpper(password);
  if (id === "lower") return hasLower(password);
  if (id === "digit") return hasDigit(password);
  return hasSymbol(password);
}

function any(password: string | null | undefined, from: string, to: string): boolean {
  if (password == null) return false;
  for (const char of password) {
    if (char >= from && char <= to) return true;
  }
  return false;
}
