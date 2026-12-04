import Link from "next/link";
import { BrandButton } from "@/components/BrandMark";
import { FeatureDemo } from "@/components/play/AppBoards";
import { Reveal, Tilt } from "@/components/play/Play";
import type { Feature } from "@/lib/marketing";
import { PLAY_STORE_URL } from "@/lib/site";

export function FeatureView({ feature }: { feature: Feature }) {
  return (
    <article className="feature-page" data-screen={`feature-${feature.slug}`}>
      <header className="story">
        <div className="story-copy">
          <p className="m-0 text-sm">
            <Link href="/features/">Features</Link>
          </p>
          <h1 className="serif text-4xl md:text-5xl">{feature.title}</h1>
          <p className="lede">{feature.forYou}</p>
          {feature.slug === "animals" ? (
            <p>
              <Link href="/learn/animals/">The full animals guide</Link>
            </p>
          ) : null}
          {feature.slug === "garden" ? (
            <p>
              <Link href="/learn/garden/">The full garden guide</Link>
            </p>
          ) : null}
          {feature.slug === "places" ? (
            <p>
              <Link href="/learn/places/">Places, nested areas, and Today rings</Link>
            </p>
          ) : null}
        </div>
      </header>
      <div className="story">
        <div className="demo-frame">
          <FeatureDemo feature={feature} />
        </div>
      </div>
      <Reveal className="story">
        <div className="story-copy">
          <h2 className="serif text-3xl">A day it shows up</h2>
          {feature.scenes.map((scene) => (
            <p key={scene}>{scene}</p>
          ))}
        </div>
      </Reveal>
      <Reveal className="story story-tint">
        <div className="story-copy">
          <h2 className="serif text-3xl">How it works</h2>
          <ol>
            {feature.how.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      </Reveal>
      {feature.sections.map((section) => (
        <Reveal key={section.title} className="story">
          <Tilt>
            <div className="card">
              <h2 className="serif mt-0 text-2xl">{section.title}</h2>
              <p className="mb-0">{section.body}</p>
            </div>
          </Tilt>
        </Reveal>
      ))}
      <Reveal className="story">
        <div className="story-copy">
          <h2 className="serif text-3xl">Questions</h2>
          {feature.faqs.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
          <div className="mt-6 flex flex-wrap gap-3">
            <BrandButton brand="play" label="Get it on Google Play" href={PLAY_STORE_URL} />
            <Link className="btn alt" href="/app/">
              Log in
            </Link>
          </div>
          <p className="text-sm text-muted">On a phone, get the app. On a computer, log in with Cloud or higher.</p>
        </div>
      </Reveal>
    </article>
  );
}
