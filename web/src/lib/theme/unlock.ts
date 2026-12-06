/**
 * ThemeStore.isUnlocked (ThemeStore.java).
 * A free look is open. A wallet product id unlocks that look.
 * Crazy Cat Lady stays locked unless the wallet lists it.
 * Plus and Pro unlock the other paid looks. Family and Business are the
 * higher plan ids on the web and follow Pro. Cloud does not.
 */
export function lookUnlocked(
  themeId: string,
  free: boolean,
  input: { productIds: readonly string[]; plan: string },
): boolean {
  if (free || themeId.startsWith("custom:")) return true;
  const ids = new Set(input.productIds.map((id) => id.trim().toLowerCase()).filter(Boolean));
  const id = themeId.trim().toLowerCase();
  if (ids.has(id) || ids.has(`theme_${id}`)) return true;
  if (id === "crazy_cat_lady") return false;
  const plan = input.plan.trim().toLowerCase();
  return plan === "plus" || plan === "pro" || plan === "family" || plan === "business";
}
