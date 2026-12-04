import type { Metadata } from "next";
import Link from "next/link";
import { Guide, GuideSection } from "@/components/Guide";
import { TodayDemo } from "@/components/play/AppBoards";

export const metadata: Metadata = {
  title: "Animals in the app",
  description:
    "What the animal side of My Farm Family holds: the pet page, logs, schedules, pedigree, and Today's progress.",
};

const TOC = [
  { id: "profile", label: "Profile" },
  { id: "pet-page", label: "Pet page" },
  { id: "today", label: "Today" },
  { id: "logs", label: "Logs" },
  { id: "schedules", label: "Schedules" },
  { id: "pedigree", label: "Pedigree" },
  { id: "place", label: "Where they live" },
];

export default function AnimalsGuidePage() {
  return (
    <Guide
      kicker="animals-guide"
      title="Animals, the way the app holds them"
      lede="This is the long version of the animal side. The phone shows the same pieces. This page is where a link from the app can land when someone wants the whole picture."
      toc={TOC}
    >
      <GuideSection id="profile" title="The profile">
        <p>
          An animal has a name, kind, type, common name, scientific name, breed, sex, birthday, weight, and head count.
          Status covers archived and deceased. Photos have a thumb and a display path. There is a pet code, an owner
          name, and a flag for an ePet or a stub. Extra notes live in profile fields. Care facts are separate: feeding
          notes, quirks, and anything a sitter should know.
        </p>
        <p>
          The About lines on the pet page read age, sex, whether they can reproduce, breed, weight, head count, notes,
          and status. Can reproduce is yes, no, or unknown for mammals. Non-mammals stay breeding-eligible. An animal
          group tag is what drives those species rules.
        </p>
      </GuideSection>
      <GuideSection id="pet-page" title="The pet page">
        <p>
          Cards is the simple everyday view. Tiles is the detailed dashboard you can arrange. The info sheet says the
          screen is for care, logs, pregnancy, and pedigree. Log care with +. Open a card or tile for that section. The
          menu covers rehome, access, archive, move, and delete when you are allowed to.
        </p>
        <p>
          Who has access lists owner, family, sitter, and vet, with full access for the owner and an until-date when a
          key expires. Today on the pet shows how many of today&apos;s items are done. Recent is the latest logs.
          Photos and an empty line when there are none yet. The tiles are care schedule, meds, health, weight, harvest,
          expenses, documents, records, and place.
        </p>
        <p>
          <Link href="/features/animals/">The shorter Animals feature page</Link>
        </p>
      </GuideSection>
      <GuideSection id="today" title="Today on the animal and on the dashboard">
        <p>
          Today&apos;s progress on the dashboard is three rings: Care, Meds, and Events. The count is every care and med
          slot on today&apos;s board, one per pet, plus today&apos;s appointments. Skipped sits in done. Snoozed items
          are left out. A log counts when its action is given or skipped.
        </p>
        <TodayDemo />
      </GuideSection>
      <GuideSection id="logs" title="Logs">
        <p>
          Care logs, medications, health records, weight, harvest, notes, photos, and documents each have their own
          place on the pet. A care log stores the kind, the title, when it happened, and whether it was given or
          skipped. Log for many writes one row that covers several animals. Recent on the pet page is newest first.
          Nothing logged yet is the empty line.
        </p>
      </GuideSection>
      <GuideSection id="schedules" title="Schedules">
        <p>
          A care action can sit on the pet with no schedule, so you log it any time. Or it is scheduled: daily, weekly,
          monthly, yearly, once, custom, or after it is done. A scheduled action shows on Today. You can set a time or
          leave it with no set time. If missed, the choices are skip it, still do it, mark as missed, just drop off, or
          keep until given. Medication times are set in Meds. Past logs stay if you remove the action.
        </p>
      </GuideSection>
      <GuideSection id="pedigree" title="Pedigree">
        <p>
          Pedigree lists parents and offspring. Add pet can record birthday and origin parents. Mom and Dad use the
          same who-is-this picker. Family tree has unknown cards when a parent is not on the phone. Log breeding is for
          a female. Logging one mother and father stays free. The pregnancy card, checks, and due window are Stork
          Watch.
        </p>
        <p>
          <Link href="/features/breeding/">Stork Watch</Link>
        </p>
      </GuideSection>
      <GuideSection id="place" title="Where they live">
        <p>
          An animal is at one Place and, if you set it, one Area. The Place line on the pet opens that spot. Areas
          nest, and logging for a whole Area is covered on the Places guide.
        </p>
        <p>
          <Link href="/learn/places/#housing">Housing and nested areas</Link>
        </p>
      </GuideSection>
    </Guide>
  );
}
