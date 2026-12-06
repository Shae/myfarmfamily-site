/** Stork Watch Quick logs tokens (StorkQuickLogs). */

export const QUICK_CHECK = "check";
export const QUICK_TEMP = "temp";
export const QUICK_PROGESTERONE = "prog";
export const QUICK_CARE = "care:";

export function careToken(kind: string): string {
  return QUICK_CARE + kind.trim();
}

export function isCareToken(token: string | null | undefined): boolean {
  return Boolean(token && token.startsWith(QUICK_CARE) && token.length > QUICK_CARE.length);
}

export function kindOf(token: string | null | undefined): string {
  return isCareToken(token) ? token!.slice(QUICK_CARE.length).trim() : "";
}

/**
 * Care kinds that can sit on Quick logs.
 * Temperature, progesterone, and medications stay off this row (StorkWatchFragment.tileKinds).
 * Feed and Water are always offered.
 */
export function quickLogCareKinds(planKinds: readonly string[], medication: (kind: string) => boolean): string[] {
  const kinds = planKinds
    .map((kind) => kind.trim())
    .filter((kind) => {
      const key = kind.toLowerCase();
      return key !== "" && key !== "temperature" && key !== "progesterone" && !medication(kind);
    });
  return [...new Set(["feed", "water", ...kinds].map((kind) => kind.toLowerCase()))];
}

export function defaultQuickLogs(careKinds: string[]): string[] {
  const out = [QUICK_CHECK, QUICK_TEMP, QUICK_PROGESTERONE];
  for (const kind of careKinds) {
    if (kind && kind.trim()) out.push(careToken(kind));
  }
  return dedupe(out);
}

export function parseQuickLogs(saved: string | null | undefined, careKinds: string[]): string[] {
  if (saved == null) return defaultQuickLogs(careKinds);
  const out: string[] = [];
  for (const part of saved.split(",")) {
    const token = part.trim();
    if (token === QUICK_CHECK || token === QUICK_TEMP || token === QUICK_PROGESTERONE || isCareToken(token)) {
      out.push(token);
    }
  }
  return dedupe(out);
}

export function formatQuickLogs(tokens: string[]): string {
  return dedupe(tokens)
    .map((token) => token.replace(/,/g, " "))
    .join(",");
}

export function moveQuickLog(tokens: string[], index: number, delta: number): string[] {
  const out = tokens.slice();
  const to = index + delta;
  if (index < 0 || index >= out.length || to < 0 || to >= out.length) return out;
  const [token] = out.splice(index, 1);
  out.splice(to, 0, token);
  return out;
}

export function removeQuickLog(tokens: string[], index: number): string[] {
  const out = tokens.slice();
  if (index >= 0 && index < out.length) out.splice(index, 1);
  return out;
}

export function addQuickLog(tokens: string[], token: string): string[] {
  return dedupe([...tokens, token]);
}

export function containsQuickLog(tokens: string[], token: string): boolean {
  const key = tokenKey(token);
  return tokens.some((item) => tokenKey(item) === key);
}

function dedupe(tokens: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const token of tokens) {
    if (token != null && !seen.has(tokenKey(token))) {
      seen.add(tokenKey(token));
      out.push(token);
    }
  }
  return out;
}

function tokenKey(token: string): string {
  return isCareToken(token) ? QUICK_CARE + kindOf(token).toLowerCase() : token;
}
