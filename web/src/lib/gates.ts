export type HouseholdSnapshot = {
  plan?: string | null;
  effective_plan?: string | null;
  cloud_sync?: boolean | null;
  role?: string | null;
  head_display_name?: string | null;
  can_manage?: boolean | null;
};

export type ProfileSnapshot = {
  is_child?: boolean | null;
  age_confirmed_at?: string | null;
};

export type PlanSnapshot = {
  plan?: string | null;
  title?: string | null;
  cloud_sync?: boolean | null;
};

export type WebBlock = "age" | "kid" | "free" | null;

/**
 * Phase 1 does not write. Age confirmation stays in the app
 * (`confirm_age_13plus` updates profiles). A missing timestamp blocks the web.
 * Cloud access requires both server flags. A free plan has cloud_sync false,
 * so the person sees an explanation instead of an empty farm.
 * A child who is not a manager is app-only. Heads and co-heads are managers
 * even when we still read is_child, matching family_is_manager.
 */
export function webBlockReason(
  profile: ProfileSnapshot | null,
  household: HouseholdSnapshot | null,
  plan: PlanSnapshot | null,
): WebBlock {
  if (!profile?.age_confirmed_at) return "age";
  if (profile.is_child === true && household?.can_manage !== true) return "kid";
  const sync = household?.cloud_sync === true && plan?.cloud_sync === true;
  if (!sync) return "free";
  return null;
}
