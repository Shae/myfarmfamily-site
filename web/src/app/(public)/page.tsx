import type { Metadata } from "next";
import Link from "next/link";
import { BrandButton } from "@/components/BrandMark";
import { FEATURES, WISHES } from "@/lib/marketing";
import { PLAY_STORE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Pets and plants, one farm",
  description:
    "My Farm Family runs the whole mini farm: animals and plants together, from one pet and a house plant to a hundred sheep and a greenhouse.",
  openGraph: { images: ["/og.png"] },
};

export default function HomePage() {
  return (
    <div data-screen="home">
      <section className="border-b border-[#134636]/15 bg-[#fffaf3]">
        <div className="mx-auto grid max-w-5xl gap-8 px-5 py-12 md:grid-cols-[1.3fr_0.7fr] md:py-16">
          <div>
            <p className="m-0 text-sm font-bold uppercase tracking-[0.14em] text-muted">A farm that scales with you</p>
            <h1 className="serif mt-2 text-4xl leading-tight text-barn md:text-6xl">Pets and plants, on the same farm</h1>
            <p className="max-w-xl text-lg">
              My Farm Family is for running a mini farm. That might be one pet and a house plant, or a hundred sheep
              and a greenhouse. Care, garden, harvest, breeding, and the people who help all live together, and it
              grows when you do.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <BrandButton brand="play" label="Get it on Google Play" href={PLAY_STORE_URL} />
              <BrandButton brand="apple" label="App Store coming soon" disabled />
              <Link className="btn alt" href="/app/">
                Log in
              </Link>
            </div>
            <p className="text-sm text-muted">On a phone, get the app. On a computer, log in with Cloud or higher.</p>
          </div>
          <aside className="card self-start" aria-label="A morning on a small farm">
            <p className="m-0 text-xs font-bold uppercase tracking-wide text-muted">One morning</p>
            <ol className="mb-0 mt-3 space-y-3 p-0">
              {[
                ["Animals", "Hay for the goats, then the dog's meds"],
                ["Garden", "Water the tomatoes before the frost note"],
                ["Harvest", "Eggs from the hens, logged for the week"],
              ].map(([time, task]) => (
                <li key={time} className="list-none border-l-4 border-[#134636] pl-3">
                  <div className="text-xs font-bold text-muted">{time}</div>
                  <div className="serif text-xl">{task}</div>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </section>
      <section className="mx-auto max-w-5xl px-5 py-8">
        <h2 className="serif text-3xl text-barn">What the farm includes</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {FEATURES.slice(0, 6).map((feature) => (
            <article key={feature.slug} className="card">
              <h3 className="serif mt-0 text-xl">
                <Link href={`/features/${feature.slug}/`}>{feature.title}</Link>
              </h3>
              <p className="mb-0">{feature.problem}</p>
            </article>
          ))}
        </div>
        <p>
          <Link href="/features/">All features</Link>
        </p>
      </section>
      <section className="mx-auto max-w-5xl px-5 pb-10">
        <h2 className="serif text-3xl text-barn">You wished, we built it</h2>
        <p>Wishes and feature requests. Not reviews, and not quotes from a named person.</p>
        <div className="grid gap-4 md:grid-cols-3">
          {WISHES.slice(0, 3).map((item) => (
            <article key={item.wish} className="card">
              <h3 className="serif mt-0 text-xl">{item.wish}</h3>
              <p>{item.answer}</p>
              <p className="mb-0">
                <Link href={item.href}>See it</Link>
              </p>
            </article>
          ))}
        </div>
        <p>
          <Link href="/wishes/">Every wish</Link>
        </p>
      </section>
    </div>
  );
}
