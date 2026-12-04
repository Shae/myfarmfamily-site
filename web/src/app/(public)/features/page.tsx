import type { Metadata } from "next";
import Link from "next/link";
import { CardMark } from "@/components/CardMark";
import { Tilt } from "@/components/play/Play";
import { FEATURES } from "@/lib/marketing";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Everything inside My Farm Family: the animals, the garden, the harvest, the people who help, and the places you all call home.",
};

export default function FeaturesPage() {
  return (
    <div className="story" data-screen="features">
      <div className="story-copy wide">
        <h1 className="serif text-4xl md:text-5xl">Everything you love, looked after</h1>
        <p className="lede">
          Every part of My Farm Family was built for the people who do the caring, whether that means a cat named
          Pickle or a working farm with three barns. Each card below opens a full page with real mornings, every
          screen explained, and the questions people ask most.
        </p>
      </div>
      <div className="feature-grid">
        {FEATURES.map((feature) => (
          <Tilt key={feature.slug}>
            <Link className="card card-go" href={`/features/${feature.slug}/`}>
              <CardMark />
              <h2 className="serif mt-0 text-2xl">{feature.nav}</h2>
              <p className="mb-0">{feature.forYou}</p>
            </Link>
          </Tilt>
        ))}
      </div>
      <div className="story-copy wide">
        <h2 className="serif text-3xl">The full tours</h2>
        <p>
          <Link href="/learn/animals/">The animal side, start to finish</Link>
          {" · "}
          <Link href="/learn/garden/">MFF Garden, start to finish</Link>
          {" · "}
          <Link href="/learn/places/">Places and nested Areas, start to finish</Link>
        </p>
      </div>
      <p className="story-copy">
        <Link href="/features/more/">The little extras</Link>
        {" · "}
        <Link href="/wishes/">You wished, we built it</Link>
      </p>
    </div>
  );
}
