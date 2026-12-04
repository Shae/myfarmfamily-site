import Link from "next/link";
import { BrandButton } from "@/components/BrandMark";
import { PLAY_STORE_URL } from "@/lib/site";
import type { Feature } from "@/lib/marketing";

export function FeatureView({ feature }: { feature: Feature }) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-10" data-screen={`feature-${feature.slug}`}>
      <p className="m-0 text-sm text-muted">
        <Link href="/features/">Features</Link>
      </p>
      <h1 className="serif text-4xl text-barn md:text-5xl">{feature.title}</h1>
      <p className="text-lg">{feature.summary}</p>
      <FeatureMock kind={feature.mock} />
      <h2 className="serif text-2xl text-barn">The problem</h2>
      <p>{feature.problem}</p>
      <h2 className="serif text-2xl text-barn">How it works</h2>
      <ol>
        {feature.how.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap gap-3">
        <BrandButton brand="play" label="Get it on Google Play" href={PLAY_STORE_URL} />
        <Link className="btn alt" href="/app/">
          Log in
        </Link>
      </div>
      <p className="text-sm text-muted">On a phone, get the app. On a computer, log in with Cloud or higher.</p>
    </article>
  );
}

function FeatureMock({ kind }: { kind: Feature["mock"] }) {
  return (
    <div className="feature-mock" aria-hidden="true">
      {kind === "today" ? <TodayMock /> : null}
      {kind === "garden" ? <Rows title="My Garden" rows={["Roma tomato · 70–80 days", "Sugar snap pea · cool season"]} /> : null}
      {kind === "harvest" ? <Rows title="Harvest" rows={["Eggs · 42 this week", "Milk · Bella · 9.5 gal"]} /> : null}
      {kind === "stork" ? <Rows title="Stork Watch" rows={["Daisy · Expecting", "Due window · 18 days to go"]} /> : null}
      {kind === "transfer" ? <Rows title="Transfers" rows={["Daisy · ready to send", "History goes with her"]} /> : null}
      {kind === "theme" ? <ThemeMock /> : null}
      {kind === "family" ? <Rows title="Available keys" rows={["Family 2", "Sitter 1"]} /> : null}
      {kind === "supplies" ? <Rows title="Supplies" rows={["Low supply: 1 item", "Shopping list: 3 items"]} /> : null}
      {kind === "money" ? <Rows title="Money This Month" rows={["Spent $12.00", "Sales $18.00", "Net $6.00"]} /> : null}
      {kind === "places" ? <Rows title="Places and Access" rows={["Home", "Barn · 2 Areas"]} /> : null}
      {kind === "cloud" ? <Rows title="Plans" rows={["Free · short cloud copy", "Cloud · the website can open the farm"]} /> : null}
      {kind === "calendar" ? <Rows title="Today" rows={["Care 2 / 4", "Events 1 / 1"]} /> : null}
      {kind === "messages" ? <Rows title="Messages" rows={["Invite from the home farm", "Transfer ready to accept"]} /> : null}
      {kind === "gallery" ? <Rows title="My Gallery" rows={["Lambs · April", "Shared with family"]} /> : null}
    </div>
  );
}

function TodayMock() {
  return (
    <div className="feature-card">
      <strong>Today&apos;s progress</strong>
      <div className="mt-3 flex gap-4">
        {[
          ["Care", "2 / 4"],
          ["Meds", "0 / 1"],
          ["Events", "1 / 1"],
        ].map(([label, count]) => (
          <div key={label} className="text-center">
            <div className="feature-ring">{count}</div>
            <div className="text-sm">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Rows({ title, rows }: { title: string; rows: string[] }) {
  return (
    <div className="feature-card">
      <strong>{title}</strong>
      <ul className="mb-0 mt-2 pl-5">
        {rows.map((row) => (
          <li key={row}>{row}</li>
        ))}
      </ul>
    </div>
  );
}

function ThemeMock() {
  return (
    <div className="feature-card">
      <strong>Look</strong>
      <div className="mt-3 flex gap-2">
        {["#134636", "#6a3228", "#1d4e89", "#5e35b1"].map((color) => (
          <span key={color} className="inline-block h-8 w-8 rounded-full" style={{ background: color }} />
        ))}
      </div>
    </div>
  );
}
