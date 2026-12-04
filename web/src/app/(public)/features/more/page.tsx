import type { Metadata } from "next";
import Link from "next/link";
import { BrandButton } from "@/components/BrandMark";
import { DoseDemo, FactDeck } from "@/components/play/Play";
import { MINOR_TOOLS } from "@/lib/marketing";
import { PLAY_STORE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Smaller tools",
  description: "Fact of the day, the dose calculator, Identify, supply scans, text size, and mini maps.",
};

export default function MinorFeaturesPage() {
  return (
    <div className="story" data-screen="features-more">
      <div className="story-copy">
        <p className="m-0 text-sm">
          <Link href="/features/">Features</Link>
        </p>
        <h1 className="serif text-4xl">The small things that still matter</h1>
        <p>They sit beside the big parts of the family. They are in the app, not a separate product.</p>
      </div>
      <div className="story-split">
        <article className="card">
          <h2 className="serif mt-0 text-2xl">{MINOR_TOOLS[0].title}</h2>
          <p>{MINOR_TOOLS[0].forYou}</p>
          <FactDeck />
        </article>
        <article className="card">
          <h2 className="serif mt-0 text-2xl">{MINOR_TOOLS[1].title}</h2>
          <p>{MINOR_TOOLS[1].forYou}</p>
          <DoseDemo />
        </article>
      </div>
      {MINOR_TOOLS.slice(2).map((tool) => (
        <article key={tool.title} className="card story-copy">
          <h2 className="serif mt-0 text-2xl">{tool.title}</h2>
          <p>{tool.forYou}</p>
          <p className="mb-0">{tool.body}</p>
        </article>
      ))}
      <BrandButton brand="play" label="Get it on Google Play" href={PLAY_STORE_URL} />
    </div>
  );
}
