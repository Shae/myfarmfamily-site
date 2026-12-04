import type { Metadata } from "next";
import Link from "next/link";
import { Guide, GuideSection } from "@/components/Guide";
import { GardenDemo } from "@/components/play/AppBoards";

export const metadata: Metadata = {
  title: "My Farm Family Garden",
  description:
    "My Farm Family Garden: plant types, plantings, beds and mapped areas, frost dates, Dashboard tasks, pet toxicity, and harvest.",
};

const TOC = [
  { id: "types", label: "Plant types" },
  { id: "plantings", label: "Plantings" },
  { id: "season", label: "Build my season" },
  { id: "beds", label: "Beds and the map" },
  { id: "calendar", label: "MFF Calendar and frost" },
  { id: "today", label: "MFF Garden on the Dashboard" },
  { id: "toxicity", label: "Toxic to pets" },
  { id: "harvest", label: "MFF Harvest" },
];

export default function GardenGuidePage() {
  return (
    <Guide
      kicker="garden-guide"
      title="My Farm Family Garden"
      lede="Plants live in the same family as the animals. This page is the long version of what MFF Garden actually does."
      toc={TOC}
    >
      <GuideSection id="types" title="Plant types">
        <p>
          A plant type comes from the plant library, or you start blank. You can name a variety, or skip it and keep
          just the type. There is a card name for the short label on My Garden. Archive frees a plant type slot. Reset
          to library puts one field back. The list shows how many plant types you are using of the ones you have.
        </p>
        <p>
          Stock on hand is seeds, bulbs, starts, and other stock for that type, used when you plant. The info sheet
          holds sun, days, and the rest of the type&apos;s fields.
        </p>
      </GuideSection>
      <GuideSection id="plantings" title="Plantings">
        <p>
          A planting is one sowing or bed of a type, tracked on its own with a timeline. Stages include sown and
          sprouted. You can mark one as already growing. Each planting can name its Area. Upcoming care and calendar
          tasks for plantings of a type show as current schedules.
        </p>
        <GardenDemo />
      </GuideSection>
      <GuideSection id="season" title="Build my season">
        <p>
          Build my season turns a winter afternoon with a seed catalog into a full season plan. Open it from the
          Calendar or the My Garden card. Pick plants from your seed rack, choose whether they&apos;re headed for the
          outside garden or a grow room, and choose your methods: seed it there, plant a start, or start inside and
          move it out later.
        </p>
        <p>
          Then decide how to plan. Use what I have works from the stock in your seed box, and Plan freely lets you
          dream. The chart shows your frost dates, daylight hours, and a good-to-plant window for each crop, and the
          planner gently warns you when a date falls outside it, while still leaving the choice to you.
        </p>
        <p>
          When you&apos;re ready, every planting is created at once, with Undo if you change your mind. Place in beds
          opens the bed designer with a tray of plants waiting to be tucked in, and the Need list shows any seeds or
          starts you&apos;re short, soonest first, so you can add them to your shopping list.
        </p>
      </GuideSection>
      <GuideSection id="beds" title="Beds, growing method, and the map">
        <p>
          An Area can be marked used for growing. Growing method is how plants grow there: soil, container, raised bed,
          greenhouse, indoor, or hydroponic. Plantings show that method until a per-planting override exists. Indoor
          plantings skip frost dates.
        </p>
        <p>
          A mapped area is an Area drawn on the Place property map. The Area screen can open the map focused on it, pick
          an existing mapped area, or draw a new one. The garden calendar can filter to one Area. Gardens in the Areas
          tutorial are a garden Area with a bed inside it, so you can log for everything in that bed at once.
        </p>
        <p>
          <Link href="/learn/places/#mapped">Mapped areas</Link>
        </p>
      </GuideSection>
      <GuideSection id="calendar" title="MFF Calendar and frost">
        <p>
          Frost dates live on the Location: last spring frost and first fall frost, looked up from a zip or typed. Dates
          you edit are kept. The garden calendar groups plantings by plant. One bar per planting covers indoor start,
          transplant, sow outdoors, growing, harvest, and bloom. Tap a bar to open it. Tap a type window to start a
          planting on that date. Perennials show a harvest season instead of sow dates. A sow or transplant date can
          sit in a frost window. You can still plant.
        </p>
      </GuideSection>
      <GuideSection id="today" title="MFF Garden on the Dashboard">
        <p>
          Garden tasks on the Dashboard come from the type sheet&apos;s care, calendar windows, and frost. Kinds include sprout,
          harvest opens, start indoors, transplant, sow, harden off, and frost. When two or more plantings in the same
          Area share a care kind, they become one Area task, titled with the Area name. A frost warning within seven
          days becomes one protect-this-area task, skipped for microgreens and for indoor growing. Done today comes
          from a log with that planting, or that Area when the task is an Area task. Those garden items are their own
          part of Today&apos;s Progress Card, separate from pet care, and they still sit on the Dashboard.
        </p>
      </GuideSection>
      <GuideSection id="toxicity" title="Toxic to pets">
        <p>
          A plant type row can show the label Toxic to pets. That mark is on the plant itself, next to the animals who
          share the yard. The app does not turn that label into a medical warning beyond the words on the row.
        </p>
      </GuideSection>
      <GuideSection id="harvest" title="MFF Harvest">
        <p>
          Harvest reminders are who, item, look, and all-day. An Area can log a harvest from that Area. If the animals
          there make something that is not tracked yet, the Area says to add it on the Harvest screen first. Production
          on a pet is this week or this month, with a log button.
        </p>
        <p>
          <Link href="/features/harvest/">Harvest</Link>
          {" · "}
          <Link href="/features/garden/">The shorter Garden feature page</Link>
        </p>
      </GuideSection>
    </Guide>
  );
}
