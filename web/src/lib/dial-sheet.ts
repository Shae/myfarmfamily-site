/**
 * DashboardTodoSheet.paintNow and canCreate (19ab78ea).
 * Log for many is the Care dial only, and only when kid mode allows LOG_MANY.
 * Add is Care (ADD_CARE), Meds (EDIT_MEDS), or Events (ADD_EVENT). Garden has no add.
 * A restricted kid keeps the KidFeature defaults, which leave all four off.
 * Adults, staff, and a kid who can manage the family are not restricted.
 */
export function kidSessionRestricted(
  profile: { is_child?: boolean | null; is_staff?: boolean | null } | null | undefined,
  powers: { can_manage?: boolean | null } | null | undefined,
): boolean {
  return profile?.is_child === true && powers?.can_manage !== true && profile.is_staff !== true;
}

export function showLogMany(dial: string, restricted: boolean): boolean {
  return dial === "care" && !restricted;
}

export function showDialAdd(dial: string, restricted: boolean): boolean {
  if (restricted) return false;
  return dial === "care" || dial === "meds" || dial === "events";
}

/** Content descriptions: dashboard_add_care, dashboard_add_med, dashboard_add_event. */
export function dialAddLabel(dial: string): string {
  if (dial === "meds") return "Add medication";
  if (dial === "events") return "Add appointment";
  return "Add care for Today";
}
