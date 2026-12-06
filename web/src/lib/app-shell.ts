/**
 * The phone-width gate used to return early and unmount the signed-in tree.
 * Once that tree has been shown, keep it mounted so a resize does not reset screens.
 */
export function holdAppShell(held: boolean, phone: boolean | null, phase: string): boolean {
  if (held) return true;
  return phone === false && (phase === "ready" || phase === "free");
}
