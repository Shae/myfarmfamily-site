import type { Metadata } from "next";
import Link from "next/link";
import { BrandButton } from "@/components/BrandMark";
import { CardMark } from "@/components/CardMark";
import { FarmIcon } from "@/components/FarmIcon";
import { TodayDemo } from "@/components/play/AppBoards";
import { ThemeBar } from "@/components/play/Play";
import { Rich } from "@/components/Rich";
import { FEATURES, HEADLINE_LINES } from "@/lib/marketing";
import { PLAY_STORE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Your farm family",
  description:
    "Your fur babies, your green thumb, and your quiet place, cared for together in one app. My Farm Family looks after the animals, plants, and places you love, from one cat and a fern to a hundred sheep and a greenhouse.",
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
        <figure className="home-banner">
          <img
            src="/banner-overlook.webp"
            alt="Sunset over a farm from a porch: a woman with a cat on her shoulder sits with a mug beside her dog, looking out over vegetable gardens toward a red barn, with sunflowers on the right."
            width={2172}
            height={724}
            fetchPriority="high"
          />
        </figure>
        <div className="story-copy">
          <p className="kicker">My Farm Family</p>
          <h1 className="serif hero-lines">
            {HEADLINE_LINES.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </h1>
          <p className="lede">
            The dog waiting by the door. The goats who heard the gate. The tomato you&apos;ve been coaxing along since
            April, and the porch where you finally sit down at dusk. My Farm Family holds all of it in one app, on your
            phone and on the web. It&apos;s as happy with one kitten and a windowsill basil as with a flock of sheep and a
            greenhouse, and it keeps growing right alongside you.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <BrandButton brand="play" label="Get it on Google Play" href={PLAY_STORE_URL} />
            <BrandButton brand="apple" label="App Store coming soon" disabled />
            <Link className="btn alt" href="/app/">
              Log in
            </Link>
          </div>
          <p className="text-sm text-muted">Get the My Farm Family mobile app. On a computer, log in on the web with any MFF Subscription.</p>
        </div>
        <div className="hero-marks" aria-hidden="true">
          <FarmIcon name="dog" size={72} />
          <FarmIcon name="seedling" size={72} />
          <FarmIcon name="barn" size={72} />
        </div>
      </section>
      <section className="story">
        <div className="story-copy wide">
          <h2 className="serif">Any size of family</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <article className="card">
              <h3 className="serif mt-0 text-2xl">One pet and a houseplant</h3>
              <p className="mb-0">
                Biscuit gets her heart pill at eight and her walk at six. The pothos on the bookshelf wants water on
                Sundays. Open the app and both are waiting on Today&apos;s Progress Card, with a gentle dial that fills as you go. That&apos;s
                the whole job, and it feels like a small kindness every morning.
              </p>
            </article>
            <article className="card">
              <h3 className="serif mt-0 text-2xl">A hundred sheep and a greenhouse</h3>
              <p className="mb-0">
                The flock lives in three pastures, the ram is due back in the barn on Friday, and the greenhouse is full
                of starts that need to go out after the last frost. Places, Areas, and one tap of Log for all keep the
                whole operation on a single screen, and a Pet Sitter key covers the weekend you finally take off.
              </p>
            </article>
          </div>
        </div>
      </section>
      <section className="story">
        <div className="story-copy wide">
          <p className="kicker">The family</p>
          <h2 className="serif">Everyone you love, looked after</h2>
          <p>
            Fur babies at six in the morning. The seedlings on the sill. The barn on a still winter evening. Each part
            of your farm family has its own corner of the app, and they all meet on the Dashboard, so nothing that
            depends on you slips through the cracks. Tap any card below to step inside.
          </p>
        </div>
        <div className="feature-grid">
          {FEATURES.map((feature) => (
            <article key={feature.slug} className="card feature-tile card-go">
              <CardMark />
              <FarmIcon name={ICONS[feature.slug] ?? "more"} size={36} />
              <h2 className="serif mt-2 text-2xl">
                <Link className="card-stretch" href={`/features/${feature.slug}/`}>
                  {feature.nav}
                </Link>
              </h2>
              <p>
                <Rich text={feature.forYou} />
              </p>
              {feature.slug === "animals" ? (
                <p className="card-aside mb-0">
                  <Link href="/learn/animals/">Take the full tour of the animal side</Link>
                </p>
              ) : null}
              {feature.slug === "garden" ? (
                <p className="card-aside mb-0">
                  <Link href="/learn/garden/">Take the full tour of MFF Garden</Link>
                </p>
              ) : null}
              {feature.slug === "places" ? (
                <p className="card-aside mb-0">
                  <Link href="/learn/places/">See how Places and nested Areas work</Link>
                </p>
              ) : null}
            </article>
          ))}
        </div>
        <p className="story-copy">
          <Link href="/features/more/">The little extras</Link>
          {" · "}
          <Link href="/wishes/">You wished, we built it</Link>
        </p>
      </section>
      <section className="story">
        <div className="story-copy">
          <p className="kicker">Every morning</p>
          <h2 className="serif">One dial for the animals, one for MFF Garden</h2>
          <p>
            Open the app and Today&apos;s Progress Card tells you exactly where you stand. The Farm dial counts the feedings, meds, and
            appointments due across every animal you care for. The MFF Garden dial counts the watering, the planting
            windows, and the frost nights for everything in the ground. Tick a circle and the dial fills. Miss one and
            it waits for you, kindly, until you&apos;ve decided what to do.
          </p>
          <p>
            When your partner feeds the hens before you&apos;re up, their log fills your dial too, signed with their
            name. You&apos;ll know it&apos;s done before your coffee is.
          </p>
        </div>
        <TodayDemo />
      </section>
      <section className="story">
        <div className="story-copy">
          <p className="kicker">Your colors</p>
          <h2 className="serif">Make it look like home</h2>
          <p>
            Tap a look and this page wears it, the same way the app does. Ten looks come free. Barn is a barn red bar
            on soft linen, Lake is calm lake blue on cool white, and Dark is there for the late check on the lambing
            pen. Build your own palette and put your farm&apos;s logo on every record you share.
          </p>
          <p>
            <Link href="/features/customize/">MFF Colors</Link>
          </p>
        </div>
        <ThemeBar />
      </section>
      <section className="story">
        <div className="story-copy">
          <p className="kicker">We keep adding on</p>
          <h2 className="serif">A family that keeps growing</h2>
          <p>
            My Farm Family began with the animals. My Farm Family Garden came next, then My Farm Family Harvest, and every season
            since has brought another piece people asked us for. Each one arrives inside the app you already know,
            right where you&apos;d expect to find it.
          </p>
          <p>Here&apos;s what&apos;s on the workbench now:</p>
          <ul>
            <li>
              <b>Care chat:</b> ask a question about your animal and get an answer shaped by its page.
            </li>
            <li>
              <b>Plant ID from a photo:</b> snap a leaf and find out what&apos;s growing.
            </li>
            <li>
              <b>New looks:</b> more color sets to dress up the app.
            </li>
            <li>
              <b>Business tools:</b> staff roles and the audit trail are coming with Business.
            </li>
            <li>
              <b>Bed layout history:</b> see this season&apos;s beds beside last year&apos;s.
            </li>
          </ul>
          <p>Have a wish of your own? Tell us. Plenty of what&apos;s in the app today began as a sentence just like yours.</p>
          <p>
            <Link href="/wishes/">You wished, we built it</Link>
            {" · "}
            <Link href="/support/">Send us a wish</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
