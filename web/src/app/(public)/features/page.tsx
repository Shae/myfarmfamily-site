import type { Metadata } from "next";
import Link from "next/link";
import { FEATURES } from "@/lib/marketing";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Pets and plants in one farm: care, garden, harvest, Stork Watch, transfers, supplies, money, and the people who help.",
};

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-10" data-screen="features">
      <h1 className="serif text-4xl text-barn md:text-5xl">The whole farm</h1>
      <p className="max-w-2xl text-lg">
        My Farm Family is for the animals and the plants together. Start with one pet and a house plant, or run a
        hundred sheep and a greenhouse. The same farm grows with you.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {FEATURES.map((feature) => (
          <article key={feature.slug} className="card">
            <h2 className="serif mt-0 text-2xl">
              <Link href={`/features/${feature.slug}/`}>{feature.title}</Link>
            </h2>
            <p className="mb-0">{feature.summary}</p>
          </article>
        ))}
      </div>
      <p className="mt-8">
        <Link href="/features/more/">Smaller tools</Link>
        {" · "}
        <Link href="/wishes/">You wished, we built it</Link>
      </p>
    </div>
  );
}
