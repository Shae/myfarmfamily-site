"use client";

import { PlanTable } from "@/components/PlanTable";
import { BrandButton } from "@/components/BrandMark";
import { PLAY_STORE_URL } from "@/lib/site";

export type FreeAccountInfo = {
  name: string;
  memberNumber: string;
  planTitle: string;
  email: string;
  stored: string;
};

export function FreeAccount({ info }: { info: FreeAccountInfo }) {
  const name = info.name || "there";
  return (
    <article data-screen="free" className="mx-auto max-w-3xl">
      <p className="m-0 text-sm font-bold uppercase tracking-wide text-muted">My Farm Family</p>
      <h1 className="serif mt-2 text-4xl text-barn">Hello, {name}</h1>
      <p>
        This is your Free account. Your farm stays on your own phone, so there is nothing to sync to the web yet.
        Upgrade to Cloud or higher and start storing your records on our servers, and the same farm shows up here.
      </p>
      <dl className="card grid gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-muted">Name</dt>
          <dd className="m-0 font-bold">{info.name || "Not set yet"}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Member number</dt>
          <dd className="m-0 font-bold">{info.memberNumber || "Not set yet"}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Plan</dt>
          <dd className="m-0 font-bold">{info.planTitle || "Free"}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Email</dt>
          <dd className="m-0 font-bold">{info.email || "Not on this session"}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-sm text-muted">Stored on the server</dt>
          <dd className="m-0 font-bold">{info.stored}</dd>
        </div>
      </dl>
      <h2 className="serif text-3xl">Upgrade in the app</h2>
      <p>
        Open My Farm Family on your phone and upgrade there. Cloud, Plus, Family, and Business each add more than Free.
        After the phone starts keeping your farm on our servers, sign in here again.
      </p>
      <p className="flex flex-wrap items-center gap-2">
        <BrandButton brand="play" label="Get it on Google Play" href={PLAY_STORE_URL} />
        <BrandButton brand="apple" label="App Store coming soon" disabled />
      </p>
      <div className="card" data-slot="web-upgrade">
        <h3 className="mt-0">Upgrade</h3>
        <p>
          A web upgrade button will sit here. Stripe is not connected yet. When it is, web prices will be $0.99 to $1.29.
        </p>
        <button type="button" className="btn" disabled>
          Upgrade
        </button>
      </div>
      <PlanTable initial={null} />
    </article>
  );
}
