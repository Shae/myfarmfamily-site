import type { Metadata } from "next";
import Link from "next/link";
import { BrandButton } from "@/components/BrandMark";
import { CareRingDemo, FarmScene, FeatureRail, PlantSheetDemo, Reveal, StorkDemo, ThemeBar } from "@/components/play/Play";
import { HEADLINE } from "@/lib/marketing";
import { PLAY_STORE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Your farm family",
  description:
    "Your fur babies, your green thumb, and your quiet place. My Farm Family keeps the care for the animals and plants you love, and it keeps growing with you.",
  openGraph: { images: ["/og.png"] },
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
        <FarmScene />
      </section>

      <ThemeBar />

      <Reveal className="story story-tint">
        <div className="story-split">
          <div className="story-copy">
            <p className="kicker">Your fur babies</p>
            <h2 className="serif">The 6am feeding is an act of love</h2>
            <p>
              It is still dark. The goats want hay. The dog is waiting on the pill you swore you would not forget. That
              morning used to live in three notes. Here it is one family, and checking a task fills the day's ring.
            </p>
            <p>
              <Link href="/features/animals/">Animals, care, and schedules</Link>
            </p>
          </div>
          <CareRingDemo />
        </div>
      </Reveal>

      <Reveal className="story">
        <div className="story-split story-flip">
          <div className="story-copy">
            <p className="kicker">Your green thumb</p>
            <h2 className="serif">The tomato that finally came in</h2>
            <p>
              You checked it every evening. A houseplant on the sill counts too, and so does a greenhouse. The plant
              side of the family sits beside the animals who share the yard, with sun and days to harvest on the same
              sheet.
            </p>
            <p>
              <Link href="/features/garden/">Garden</Link>
              {" · "}
              <Link href="/features/harvest/">Harvest</Link>
            </p>
          </div>
          <PlantSheetDemo />
        </div>
      </Reveal>

      <Reveal className="story story-quiet">
        <div className="story-copy">
          <p className="kicker">Your quiet place</p>
          <h2 className="serif">The barn when the day is finally still</h2>
          <p>
            Home, or the farm's own name. A pasture, a coop, a pen inside a barn. This is the place of peace, and it
            knows who is allowed to help there. You do not have to call it a farm for it to be yours.
          </p>
          <p>
            <Link href="/features/places/">Places and Access</Link>
          </p>
        </div>
      </Reveal>

      <Reveal className="story story-tint">
        <div className="story-split">
          <div className="story-copy">
            <p className="kicker">All of it, together</p>
            <h2 className="serif">One family, not three apps</h2>
            <p>
              The litter you waited months for. The weekend you hand the dog to a sitter without a three-page note. The
              puppy who leaves with her whole history attached. The frost night and the vet visit, on the same day.
            </p>
            <p>
              <Link href="/features/breeding/">Stork Watch</Link>
              {" · "}
              <Link href="/features/family/">Family and seats</Link>
              {" · "}
              <Link href="/features/transfers/">Pet transfers</Link>
            </p>
          </div>
          <StorkDemo />
        </div>
      </Reveal>

      <Reveal className="story">
        <div className="story-copy wide">
          <p className="kicker">And we keep adding on</p>
          <h2 className="serif">The family already holds more than the morning</h2>
          <p>
            Harvest, supplies, money, messages, photos, the colors of your place. They are already here. The phone app
            is on Google Play. The App Store is on the way. When the family needs another piece, it shows up here too.
          </p>
        </div>
        <FeatureRail />
        <p className="story-copy">
          <Link href="/features/">Every piece</Link>
          {" · "}
          <Link href="/features/more/">Smaller tools, including the fact card and the dose math</Link>
        </p>
      </Reveal>
    </div>
  );
}
