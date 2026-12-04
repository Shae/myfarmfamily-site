import type { Metadata } from "next";
import Link from "next/link";
import { BrandButton } from "@/components/BrandMark";
import { FarmIcon } from "@/components/FarmIcon";
import { ThemeBar } from "@/components/play/Play";
import { FEATURES, HEADLINE } from "@/lib/marketing";
import { PLAY_STORE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Your farm family",
  description:
    "Your fur babies, your green thumb, and your quiet place. My Farm Family keeps the care for the animals and plants you love, and it keeps growing with you.",
  openGraph: { images: ["/og.png"] },
};

const ICONS: Record<string, string> = {
  animals: "dog",
  garden: "seedling",
  harvest: "basket",
  breeding: "clipboard",
  transfers: "transfers",
  customize: "settings",
  family: "sitter",
  kids: "person",
  supplies: "sack",
  money: "payments",
  places: "home",
  cloud: "cloud",
  calendar: "calendar",
  messages: "messages",
  gallery: "gallery",
};

export default function HomePage() {
  return (
    <div data-screen="home">
      <section className="story story-hero">
        <div className="story-copy">
          <p className="kicker">My Farm Family</p>
          <h1 className="serif">{HEADLINE}</h1>
          <p className="lede">
            This is your farm family. The animals you wake up for, the plants you fuss over, and the place you come home
            to. We bundled the care for all of it, and we keep adding on.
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
        <div className="hero-marks" aria-hidden="true">
          <FarmIcon name="dog" size={72} />
          <FarmIcon name="seedling" size={72} />
          <FarmIcon name="barn" size={72} />
        </div>
      </section>
      <section className="story">
        <div className="story-copy wide">
          <p className="kicker">The family</p>
          <h2 className="serif">What you love, looked after</h2>
          <p>
            Fur babies at 6am. The tomato you waited on. The barn when the day is finally still. Each piece has its own
            page. This one is just the door.
          </p>
        </div>
        <div className="feature-grid">
          {FEATURES.map((feature) => (
            <article key={feature.slug} className="card feature-tile">
              <FarmIcon name={ICONS[feature.slug] ?? "more"} size={36} />
              <h2 className="serif mt-2 text-2xl">
                <Link href={`/features/${feature.slug}/`}>{feature.title}</Link>
              </h2>
              <p>{feature.forYou}</p>
              {feature.slug === "animals" ? (
                <p className="mb-0">
                  <Link href="/learn/animals/">How animals work</Link>
                </p>
              ) : null}
              {feature.slug === "garden" ? (
                <p className="mb-0">
                  <Link href="/learn/garden/">How the garden works</Link>
                </p>
              ) : null}
              {feature.slug === "places" ? (
                <p className="mb-0">
                  <Link href="/learn/places/">How places and nested areas work</Link>
                </p>
              ) : null}
            </article>
          ))}
        </div>
        <p className="story-copy">
          <Link href="/features/more/">Smaller tools</Link>
          {" · "}
          <Link href="/wishes/">You wished, we built it</Link>
        </p>
      </section>
      <section className="story">
        <div className="story-copy">
          <p className="kicker">Your colors</p>
          <h2 className="serif">The same looks as the app</h2>
          <p>Tap one. The page wears that color set. The full customizer, including the dashboard order, is on its own page.</p>
          <p>
            <Link href="/features/customize/">Colors, layout, and your logo</Link>
          </p>
        </div>
        <ThemeBar />
      </section>
    </div>
  );
}
