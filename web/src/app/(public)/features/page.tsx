import type { Metadata } from "next";
import Link from "next/link";
import { Tilt } from "@/components/play/Play";
import { FEATURES } from "@/lib/marketing";

export const metadata: Metadata = {
  title: "Features",
  description: "Every piece of the farm family: the animals, the garden, the harvest, and the people who help.",
};

export default function FeaturesPage() {
  return (
    <div className="story" data-screen="features">
      <div className="story-copy wide">
        <h1 className="serif text-4xl md:text-5xl">Everything you love, looked after</h1>
        <p className="lede">
          One line for what it does for you. The rest of the page is the day it shows up, and how it actually works.
        </p>
      </div>
      <div className="feature-grid">
        {FEATURES.map((feature) => (
          <Tilt key={feature.slug}>
            <article className="card">
              <h2 className="serif mt-0 text-2xl">
                <Link href={`/features/${feature.slug}/`}>{feature.title}</Link>
              </h2>
              <p className="mb-0">{feature.forYou}</p>
            </article>
          </Tilt>
        ))}
      </div>
      <div className="story-copy wide">
        <h2 className="serif text-3xl">Long guides</h2>
        <p>
          <Link href="/learn/animals/">Animals in the app</Link>
          {" · "}
          <Link href="/learn/garden/">Garden in the app</Link>
          {" · "}
          <Link href="/learn/places/">Places and nested areas</Link>
        </p>
      </div>
      <p className="story-copy">
        <Link href="/features/more/">Smaller tools</Link>
        {" · "}
        <Link href="/wishes/">You wished, we built it</Link>
      </p>
    </div>
  );
}
