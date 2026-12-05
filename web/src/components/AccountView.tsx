"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { formatBytes, formatDay, planTitle, titleCaseToken } from "@/lib/format";
import { loadHousehold, loadPlan, loadProfile, loadSessionUserId } from "@/lib/queries";
import { PLAY_STORE_URL } from "@/lib/site";
import { QueryState } from "./QueryState";
import { readDb } from "@/lib/supabase";
import { readPreview, withPreview } from "@/lib/preview";

const PRODUCTS: Record<string, string> = {
  plan_cloud: "Cloud Backed Account",
  plan_plus: "Plus plan",
  plan_family: "Family plan",
  plan_business: "Business plan",
  family_seat_monthly: "Extra family key",
  storage_addon_monthly: "Storage add-on",
};

export function AccountView() {
  const user = useQuery({ queryKey: ["user"], queryFn: loadSessionUserId });
  const profile = useQuery({
    queryKey: ["profile", user.data],
    queryFn: () => loadProfile(user.data || ""),
    enabled: Boolean(user.data),
  });
  const household = useQuery({ queryKey: ["household"], queryFn: loadHousehold });
  const plan = useQuery({ queryKey: ["plan"], queryFn: loadPlan });
  const seats = household.data?.family_seats;
  const storage = household.data?.storage;
  const used = storage?.bytes_used ?? 0;
  const cap = storage?.capacity_bytes ?? plan.data?.storage_bytes ?? 0;
  const pct = cap > 0 ? Math.min(100, Math.round((used / cap) * 100)) : 0;

  return (
    <div data-screen="account">
      <h1 className="mt-0 text-3xl font-bold">Account</h1>
      <p>
        <a href="/">Public home</a>
        {" · "}
        <button type="button" className="btn" onClick={() => void logOut()}>
          Log out
        </button>
      </p>
      <p className="text-muted">Plan, storage, and keys. Purchases stay in the My Farm Family app.</p>
      <p>
        <Link href={withPreview("/app/section/places/")}>Places</Link>
      </p>
      <QueryState query={household} label="your account" />
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <h2 className="serif mt-0 text-2xl">Plan</h2>
          <p className="m-0 text-3xl">{planTitle(plan.data?.plan ?? household.data?.plan, plan.data?.title)}</p>
          <p className="text-sm text-muted">
            Effective plan: {planTitle(household.data?.effective_plan)}
            {household.data?.role === "member" ? " · Family member" : ""}
            {household.data?.role === "head" && seats?.household_active ? " · You run this household" : ""}
          </p>
          {household.data?.head_display_name && household.data.role === "member" ? (
            <p>Household of {household.data.head_display_name}.</p>
          ) : null}
          <p>
            {plan.data?.pet_unlimited ? "Unlimited animals" : plan.data ? `${plan.data.pet_slots} animal slots` : null}
            {plan.data?.household ? " · Family household" : ""}
          </p>
          <p className="mb-0">
            <a href={PLAY_STORE_URL}>Manage the plan on a phone</a>
          </p>
        </section>
        <section className="card">
          <h2 className="serif mt-0 text-2xl">Storage</h2>
          <p className="m-0">
            {formatBytes(used)} of {formatBytes(cap)}
          </p>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--mff-track)]" aria-hidden>
            <div className="h-full bg-leaf" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-sm text-muted">
            {storage?.pool_role === "member" ? "This meter is the household pool." : "This meter is your account."}
            {storage?.own_bytes_used != null && storage.own_bytes_used !== used
              ? ` Yours: ${formatBytes(storage.own_bytes_used)}.`
              : ""}
          </p>
        </section>
        <section className="card">
          <h2 className="serif mt-0 text-2xl">Family keys</h2>
          {seats?.household_active ? (
            <p>
              {seats.included ?? 0} included
              {seats.extra_active ? ` · ${seats.extra_active} extra` : ""}
              {seats.paused_members ? ` · ${seats.paused_members} paused` : ""}
              {seats.total != null ? ` · ${seats.total} total` : ""}
            </p>
          ) : (
            <p>Family keys come with the Family plan. This account isn't running a household right now.</p>
          )}
          <p className="mb-0 text-sm text-muted">Member number {profile.data?.member_number ?? "—"}</p>
        </section>
        <section className="card">
          <h2 className="serif mt-0 text-2xl">Subscriptions</h2>
          {(household.data?.subscriptions ?? []).length === 0 ? <p>No active subscription on the server.</p> : null}
          <ul className="m-0 list-none p-0">
            {(household.data?.subscriptions ?? []).map((sub) => (
              <li key={sub.subscription_id ?? sub.product_id} className="mb-2">
                <strong>{PRODUCTS[sub.product_id ?? ""] ?? titleCaseToken(sub.product_id ?? "Subscription")}</strong>
                <div className="text-sm text-muted">
                  {titleCaseToken(sub.status ?? "active")}
                  {sub.quantity && sub.quantity > 1 ? ` · ${sub.quantity}` : ""}
                  {sub.current_period_end ? ` · Renews ${formatDay(sub.current_period_end)}` : ""}
                  {sub.source ? ` · ${titleCaseToken(sub.source)}` : ""}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

async function logOut() {
  if (readPreview()) {
    window.sessionStorage.removeItem("mff_preview");
    window.location.href = "/";
    return;
  }
  await readDb().auth.signOut();
  window.location.href = "/";
}
