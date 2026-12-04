import Link from "next/link";
import { PLAY_STORE_URL } from "@/lib/site";

const GROUPS = [
  {
    title: "Everyday care",
    cards: [
      ["Care logs and Today", "Feeding, grooming, cleaning and anything else your animals need, with a Today list that shows what's done and what's still waiting."],
      ["Medications and health records", "Track meds, doses and reminders, plus vaccines, vet visits, tests and procedures with their next due dates."],
      ["Calendar", "Care, meds, appointments and events together in one agenda, so nothing sneaks up on you."],
      ["Kind and breed, with Identify photo", "Pick the kind of animal, then the breed. Not sure? Snap a photo and Identify suggests what it might be. You choose the answer."],
    ],
  },
  {
    title: "Places and Areas",
    cards: [
      ["Places", "Group animals by where they live: home, the farm, a friend's barn. Each Place has its own animals, people and supplies."],
      ["Areas inside Places", "Coops, pastures, stalls, tanks, and Areas inside Areas. Move animals in and out, and log care for everyone in an Area at once."],
    ],
  },
  {
    title: "Supplies and shopping",
    cards: [
      ["Supplies on hand", "See what you have at each Place, how many days it should last, and when it's running low. Restock when you buy more, log what you use, and count to set things right."],
      ["Scan to add", "Scan a barcode or read the label with your camera to fill in the details. When you set up feeding or a med, pick it right from your supplies so the amount goes down as you log."],
      ["Shopping list", "Add what you need with quick picks from your supplies and things you've bought before, check them off at the store, and restock in a tap."],
    ],
  },
];

export default function HomePage() {
  return (
    <div data-screen="home">
      <section className="border-b border-[#1f4d32]/10 bg-[#fffaf3]">
        <div className="mx-auto grid max-w-5xl gap-8 px-5 py-12 md:grid-cols-[1.3fr_0.7fr] md:py-16">
          <div>
            <p className="m-0 text-sm uppercase tracking-[0.18em] text-moss">Pets and farm animals · Cloud plan on a computer</p>
            <h1 className="serif mt-2 text-5xl leading-tight text-barn md:text-6xl">Care for every animal in the family</h1>
            <p className="max-w-xl text-lg">
              My Farm Family is for looking after pets and farm animals, from dogs and cats to chickens, goats,
              bees and horses. Keep their care, health, harvest and supplies in one place, and share the work with
              the people who help.
            </p>
            <div className="flex flex-wrap gap-3">
              <a className="btn" href={PLAY_STORE_URL}>
                Get it on Google Play
              </a>
              <Link className="btn alt" href="/app/">
                Log in
              </Link>
            </div>
            <p className="text-sm text-muted">On a phone, get it on Google Play. App Store coming soon. On a computer, log in with Cloud or higher.</p>
          </div>
          <aside className="card self-start" aria-label="A sample of a morning on the farm">
            <p className="m-0 text-xs uppercase tracking-wide text-moss">A morning, illustrated</p>
            <ol className="mb-0 mt-3 space-y-3 p-0">
              {[
                ["7:00", "Hay for the goats"],
                ["7:20", "Eggs from the orchard hens"],
                ["8:00", "CDT reminder, next due in the fall"],
              ].map(([time, task]) => (
                <li key={time} className="list-none border-l-4 border-leaf pl-3">
                  <div className="text-xs text-muted">{time}</div>
                  <div className="serif text-xl">{task}</div>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </section>
      {GROUPS.map((group) => (
        <section key={group.title} className="mx-auto max-w-5xl px-5 py-8">
          <h2 className="serif text-3xl text-barn">{group.title}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {group.cards.map(([title, body]) => (
              <article key={title} className="card">
                <h3 className="serif mt-0 text-xl">{title}</h3>
                <p className="mb-0">{body}</p>
              </article>
            ))}
          </div>
        </section>
      ))}
      <section className="mx-auto max-w-5xl px-5 pb-4">
        <h2 className="serif text-3xl text-barn">Harvest and production</h2>
        <article className="card">
          <h3 className="serif mt-0 text-xl">Eggs, milk, honey, meat and fiber</h3>
          <p className="mb-0">Log what your animals give you, see it add up over time, and print simple reports. Track costs and sales too, if you like.</p>
        </article>
        <h2 className="serif text-3xl text-barn">Works offline</h2>
        <article className="card">
          <h3 className="serif mt-0 text-xl">Saves on your phone first</h3>
          <p className="mb-0">Out in the barn with no signal? Your changes save on your phone right away and sync to your account when you&apos;re back online.</p>
        </article>
        <h2 className="serif text-3xl text-barn">Better together</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {[
            ["Family plan and seats", "Share the work across the household. Each person gets their own seat with the access you choose."],
            ["Sitters and vets", "Give a sitter or vet timed access to just the animals and records they need. It turns off on its own when the time is up."],
            ["Rehome and Welcome Home", "When an animal moves to a new family, send its history along with it. The new family welcomes it home with everything they need to know."],
            ["Shared galleries", "Share photos of your animals with the people who love them too."],
          ].map(([title, body]) => (
            <article key={title} className="card">
              <h3 className="serif mt-0 text-xl">{title}</h3>
              <p className="mb-0">{body}</p>
            </article>
          ))}
        </div>
        <p className="mt-8">
          <Link href="/events/">See public events</Link>
          {" · "}
          <Link href="/recommended/">Gear we recommend</Link>
        </p>
      </section>
    </div>
  );
}
