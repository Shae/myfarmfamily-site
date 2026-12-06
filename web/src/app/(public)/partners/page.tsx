import type { Metadata } from "next";
import { FarmIcon } from "@/components/FarmIcon";
import { SUPPORT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Partner with My Farm Family (coming soon)",
  description:
    "My Farm Family helps people care for every animal they keep, from the family dog to a backyard flock to a barn full of goats.",
};

export default function PartnersPage() {
  return (
    <article className="py-10" data-screen="partners">
      <div className="mb-8 grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        <img
          src="/logo-splash.png"
          alt="My Farm Family"
          width={256}
          height={256}
          className="partners-hero-art order-first lg:order-last"
        />
        <div>
          <h1 className="serif text-4xl text-barn md:text-5xl">Partner with My Farm Family (coming soon)</h1>
          <p className="lede">
            My Farm Family helps people care for every animal they keep, from the family dog to a backyard flock to a
            barn full of goats. Owners track feeding, meds and supplies in one place, so they know what they need
            before they run out.
          </p>
        </div>
      </div>

      <section className="card mb-4 flex items-center gap-3">
        <span className="partners-mark" aria-hidden="true">
          <FarmIcon name="storefront" size={28} />
        </span>
        <h2 className="serif m-0 text-2xl md:text-3xl">How partner links will work</h2>
      </section>
      <div className="mb-4 grid gap-4 md:grid-cols-2">
        <article className="card">
          <div className="mb-3 flex items-center gap-2" aria-hidden="true">
            <span className="partners-mark">
              <FarmIcon name="sack" size={28} />
            </span>
            <span className="partners-mark">
              <FarmIcon name="storefront" size={28} />
            </span>
          </div>
          <p className="mb-0">
            <b>Restocking supplies:</b> owners log their feed, bedding, treats and meds in Supplies, and the app
            estimates how many days are left. When something runs low, a &quot;Buy again&quot; option takes them
            straight to the right product at a partner store.
          </p>
        </article>
        <article className="card">
          <div className="partners-mark mb-3" aria-hidden="true">
            <FarmIcon name="gift" size={28} />
          </div>
          <p className="mb-0">
            <b>Gift shopping:</b> owners keep a wish list and tag each item with who it&apos;s for, like a new collar
            for Cooper or a heated waterer for the chicken coop. Friends and family can shop that list for birthdays
            and holidays, knowing exactly what will get used.
          </p>
        </article>
      </div>

      <section className="card mb-4">
        <div className="partners-mark mb-3" aria-hidden="true">
          <FarmIcon name="barn" size={28} />
        </div>
        <h2 className="serif mt-0 text-2xl md:text-3xl">Why partner with us</h2>
        <p className="mb-0">
          Our users are animal owners with real, repeat needs: the same food, the same supplies, every month. We only
          show products that fit what they already track, so links feel helpful, not like ads.
        </p>
      </section>

      <section className="card mb-4">
        <div className="partners-mark mb-3" aria-hidden="true">
          <FarmIcon name="messages" size={28} />
        </div>
        <h2 className="serif mt-0 text-2xl md:text-3xl">Coming soon</h2>
        <p className="mb-0">
          We&apos;re opening partnerships with pet and farm supply retailers. Interested? Contact us at{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
        </p>
      </section>

      <p className="mb-0 text-sm text-muted">
        My Farm Family may earn a commission on purchases made through partner links, at no extra cost to you.
      </p>
    </article>
  );
}
