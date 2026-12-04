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
  is_staff?: boolean | null;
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
 * Cloud access follows the same server flags the phone uses: plan_status.cloud_sync
 * (plan_tiers for the effective plan, including a Family household) or
 * household_get.cloud_sync (private.cloud_sync_enabled, which is also true for
 * a test account). profiles.plan is not the gate. A child who is not a manager
 * and not staff stays on the phone. Staff keep the web when the server says
 * they sync, even if profiles.is_child is still set.
 */
export function webBlockReason(
  profile: ProfileSnapshot | null,
  household: HouseholdSnapshot | null,
  plan: PlanSnapshot | null,
): WebBlock {
  if (!profile?.age_confirmed_at) return "age";
  const entitled = plan?.cloud_sync === true || household?.cloud_sync === true;
  if (profile.is_child === true && household?.can_manage !== true && profile.is_staff !== true) return "kid";
  if (!entitled) return "free";
  return null;
}
