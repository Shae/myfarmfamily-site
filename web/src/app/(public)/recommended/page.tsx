import type { Metadata } from "next";
import items from "../../../../content/affiliates.json";
import site from "../../../../content/site.json";
import { CardMark } from "@/components/CardMark";
import { amazonUrl } from "@/lib/ics";

export const metadata: Metadata = {
  title: "Recommended",
  description: "Gear we'd reach for ourselves, for pets, flocks, and farm animals. Some links are affiliate links.",
};

export default function RecommendedPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10" data-screen="recommended">
      <h1 className="serif text-5xl text-barn">Gear we&apos;d reach for</h1>
      <p>
        A short list of the things that make daily care a little easier. Each link opens a search rather than a single
        product, so you can choose the size and style that fit your animals.
      </p>
      <aside className="card border border-barn/30" aria-label="Affiliate disclosure">
        <h2 className="serif mt-0 text-xl">Affiliate disclosure</h2>
        <p className="mb-0">{site.disclosureLong}</p>
      </aside>
      <div className="mt-6 space-y-4">
        {items.map((item) => (
          <a
            key={item.id}
            className="card card-go"
            href={amazonUrl(item.search, site.amazonAssociateTag)}
            rel="sponsored nofollow noopener noreferrer"
          >
            <CardMark />
            <h2 className="serif mt-0 text-2xl">{item.title}</h2>
            <p>{item.blurb}</p>
            <p className="mb-0 text-sm text-muted">Prices change. Check the listing. We don&apos;t show a price here.</p>
            <p className="mb-0">Search Amazon for {item.title.toLowerCase()}</p>
          </a>
        ))}
      </div>
      <p className="text-sm">{site.disclosureShort}</p>
    </div>
  );
}
