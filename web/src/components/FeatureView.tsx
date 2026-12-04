import Link from "next/link";
import { BrandButton } from "@/components/BrandMark";
import { FeatureDemo } from "@/components/play/AppBoards";
import { Reveal, Tilt } from "@/components/play/Play";
import { type Feature } from "@/lib/marketing";
import { planTable, type PlanCatalog } from "@/lib/plan-catalog";
import { PLAY_STORE_URL } from "@/lib/site";
import { Rich } from "@/components/Rich";
import { AppShot } from "@/components/AppShot";

export function FeatureView({ feature, catalog }: { feature: Feature; catalog: PlanCatalog | null }) {
  return (
    <article className="feature-page" data-screen={`feature-${feature.slug}`}>
      <header className="story">
        <div className="story-copy">
          <p className="m-0 text-sm">
            <Link href="/features/">Features</Link>
          </p>
          <h1 className="serif text-4xl md:text-5xl">{feature.title}</h1>
          <p className="lede">
            <Rich text={feature.forYou} />
          </p>
          {feature.slug === "animals" ? (
            <p>
              <Link href="/learn/animals/">Take the full tour of the animal side</Link>
            </p>
          ) : null}
          {feature.slug === "garden" ? (
            <p>
              <Link href="/learn/garden/">Take the full tour of the garden</Link>
            </p>
          ) : null}
          {feature.slug === "places" ? (
            <p>
              <Link href="/learn/places/">How Places, nested Areas, and Today rings work</Link>
            </p>
          ) : null}
        </div>
      </header>
      <div className="story">
        <div className="demo-frame">
          <FeatureDemo feature={feature} />
        </div>
        <AppShot id={`feature-${feature.slug}`} caption={`${feature.title} in the app`} />
      </div>
      <Reveal className="story">
        <div className="story-copy">
          <h2 className="serif text-3xl">How it fits your day</h2>
          {feature.scenes.map((scene) => (
            <p key={scene}>
              <Rich text={scene} />
            </p>
          ))}
        </div>
      </Reveal>
      <Reveal className="story story-tint">
        <div className="story-copy">
          <h2 className="serif text-3xl">How it works</h2>
          <ol>
            {feature.how.map((step) => (
              <li key={step}>
                <Rich text={step} />
              </li>
            ))}
          </ol>
        </div>
      </Reveal>
      {feature.sections.map((section) => (
        <Reveal key={section.title} className="story">
          <Tilt>
            <div className="card">
              <h2 className="serif mt-0 text-2xl">{section.title}</h2>
              <p className="mb-0">
                <Rich text={section.body} />
              </p>
            </div>
          </Tilt>
        </Reveal>
      ))}
      <Reveal className="story">
        <div className="story-copy">
          {feature.slug === "cloud" ? <PlanTable catalog={catalog} /> : null}
          <h2 className="serif text-3xl">Questions, answered</h2>
          {feature.faqs.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>
                <Rich text={item.a} />
              </p>
            </details>
          ))}
          <div className="mt-6 flex flex-wrap gap-3">
            <BrandButton brand="play" label="Get it on Google Play" href={PLAY_STORE_URL} />
            <Link className="btn alt" href="/app/">
              Log in
            </Link>
          </div>
          <p className="text-sm text-muted">Get the app on your phone. On a computer, log in on the web with a Cloud plan or higher.</p>
        </div>
      </Reveal>
    </article>
  );
}

function PlanTable({ catalog }: { catalog: PlanCatalog | null }) {
  const table = planTable(catalog);
  return (
    <div className="story-copy">
      <h2 className="serif text-3xl">Plans, month by month</h2>
      {table.heads.length === 0 ? <p>{table.note}</p> : null}
      {table.heads.length > 0 ? (
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th />
                {table.heads.map((head) => (
                  <th key={head}>{head}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row.label}>
                  <th>{row.label}</th>
                  {row.cells.map((cell, index) => (
                    <td key={table.heads[index]}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {table.heads.length > 0 ? <p className="text-sm text-muted">{table.note}</p> : null}
    </div>
  );
}
