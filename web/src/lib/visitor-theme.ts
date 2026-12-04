import { PUBLIC_THEMES } from "./public-themes";
import { themeCssVars } from "./theme";

/** The visitor's look. Local to this browser: not an account and not a tracker. */
export const VISITOR_THEME_KEY = "mff.look";
export const VISITOR_THEME_COOKIE = "mff_look";

const FREE_LOOKS = [
  "jungle",
  "clean_forest",
  "clean_barn",
  "clean_lake",
  "clean_plum",
  "clean_slate",
  "clean_navy",
  "clean_moss",
  "dark",
  "metal",
];

export function visitorThemeId(raw: string | null | undefined): string | null {
  const id = (raw ?? "").trim();
  return FREE_LOOKS.includes(id) ? id : null;
}

export function readVisitorThemeId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = visitorThemeId(window.localStorage.getItem(VISITOR_THEME_KEY));
    if (stored) return stored;
  } catch {
    /* private mode */
  }
  const match = document.cookie.match(new RegExp(`(?:^|; )${VISITOR_THEME_COOKIE}=([^;]*)`));
  return visitorThemeId(match ? decodeURIComponent(match[1]) : null);
}

export function persistVisitorTheme(id: string): void {
  const safe = visitorThemeId(id);
  if (!safe || typeof document === "undefined") return;
  try {
    window.localStorage.setItem(VISITOR_THEME_KEY, safe);
  } catch {
    /* private mode */
  }
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${VISITOR_THEME_COOKIE}=${encodeURIComponent(safe)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

/** Runs before first paint. Reads the cookie, then localStorage, and paints that look. */
export function visitorThemeBootScript(): string {
  const maps = Object.fromEntries(
    PUBLIC_THEMES.filter((theme) => FREE_LOOKS.includes(theme.id)).map((theme) => [theme.id, themeCssVars(theme)]),
  );
  return `(function(){var maps=${JSON.stringify(maps)};function idOf(raw){return raw&&maps[raw]?raw:"";}var id="";try{id=idOf(localStorage.getItem(${JSON.stringify(VISITOR_THEME_KEY)}));}catch(e){}if(!id){var m=document.cookie.match(/(?:^|; )${VISITOR_THEME_COOKIE}=([^;]*)/);if(m)id=idOf(decodeURIComponent(m[1]));}if(!id)return;var root=document.documentElement;root.dataset.look=id;var vars=maps[id];for(var key in vars)root.style.setProperty(key,vars[key]);})();`;
}
