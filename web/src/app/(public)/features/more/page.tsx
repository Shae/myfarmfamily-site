import type { Metadata } from "next";
import Link from "next/link";
import { BrandButton } from "@/components/BrandMark";
import { MINOR_TOOLS } from "@/lib/marketing";
import { PLAY_STORE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Smaller tools",
  description: "Fact of the day, the dose calculator, Identify, supply scans, text size, and mini maps.",
};

export default function MinorFeaturesPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10" data-screen="features-more">
      <p className="m-0 text-sm text-muted">
        <Link href="/features/">Features</Link>
      </p>
      <h1 className="serif text-4xl text-barn">Smaller tools</h1>
      <p>These sit beside the big parts of the farm. They are in the app, not a separate product.</p>
      {MINOR_TOOLS.map((tool) => (
        <article key={tool.title} className="card">
          <h2 className="serif mt-0 text-2xl">{tool.title}</h2>
          <p className="mb-0">{tool.body}</p>
        </article>
      ))}
      <BrandButton brand="play" label="Get it on Google Play" href={PLAY_STORE_URL} />
    </div>
  );
}
