/**
 * Animals list ownership. AnimalListFilter.sharedWithMe (AnimalListFilter.java
 * at 415d6522) is true when cloudShareRole is non-empty. That role is
 * pet_shares.role, not a column on pets.
 *
 * SharePreset.roleFor maps the Family preset to viewer, so a role check alone
 * would call a Family-preset pet "shared". On the Family plan those pets count
 * as your own (KeyScope.householdOrOwn, SharePreset.FAMILY).
 */

export type ShareMark = {
  role?: string | null;
  preset?: string | null;
};

export function sharedWithMe(share: ShareMark | null | undefined, familyPlan: boolean): boolean {
  if (!share) return false;
  const preset = (share.preset ?? "").trim().toLowerCase();
  if (familyPlan && preset === "family") return false;
  return (share.role ?? "").trim().length > 0;
}
