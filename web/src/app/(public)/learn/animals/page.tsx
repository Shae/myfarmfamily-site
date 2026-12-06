import type { Metadata } from "next";
import Link from "next/link";
import { Guide, GuideSection } from "@/components/Guide";
import { TodayDemo } from "@/components/play/AppBoards";

export const metadata: Metadata = {
  title: "My Farm Family Animals",
  description:
    "My Farm Family Animals: the pet page, logs, schedules, pedigree, and Today's progress.",
};

const TOC = [
  { id: "profile", label: "Profile" },
  { id: "pet-page", label: "Pet page" },
  { id: "today", label: "Today's Progress Card" },
  { id: "logs", label: "Logs" },
  { id: "schedules", label: "Schedules" },
  { id: "health", label: "Health, weight, and documents" },
  { id: "pedigree", label: "Family tree" },
  { id: "access", label: "Who has access" },
  { id: "records", label: "Records you can share" },
  { id: "place", label: "Where they live" },
];

export default function AnimalsGuidePage() {
  return (
    <Guide
      kicker="animals-guide"
      title="My Farm Family Animals"
      lede="This is the long version of the animal side. The phone shows the same pieces. This page is where a link from the app can land when someone wants the whole picture."
      toc={TOC}
    >
      <GuideSection id="profile" title="The profile">
        <p>
          An animal has a name, kind, type, common name, scientific name, breed, sex, birthday, weight, and head count.
          Status covers archived and deceased. Photos have a thumb and a display path. There is a pet code, an owner
          name, and a flag for an ePet or a stub. Extra notes live in profile fields. Care facts are separate: feeding
          notes, quirks, and anything a Pet Sitter should know.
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
          Who has access lists Owner, Family, Pet Sitter, and Vet. The owner keeps the animal. A key shows the date it
          ends, and you can end it sooner. Today&apos;s Progress Card on the animal shows how many of today&apos;s items are done. Recent is the latest logs.
          Photos and an empty line when there are none yet. The tiles are care schedule, meds, health, weight, harvest,
          expenses, documents, records, and place.
        </p>
        <p>
          <Link href="/features/animals/">The shorter Animals feature page</Link>
        </p>
      </GuideSection>
      <GuideSection id="today" title="Today's Progress Card on the animal and on the Dashboard">
        <p>
          On the Dashboard, the Farm dial gathers every animal&apos;s care, meds, and appointments into one picture of
          your morning, and it fills as anyone who helps logs their part. When your Pet Sitter feeds the dog, the log reads
          &quot;Logged by Sam,&quot; and your dial fills too. Turn on Mine only to see just the chores assigned to you.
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
          monthly, yearly, once, custom, or after it is done. A scheduled action shows on the Dashboard. You can set a time or
          leave it with no set time. If missed, the choices are skip it, still do it, mark as missed, just drop off, or
          keep until given. Medication times are set in Meds. Past logs stay if you remove the action.
        </p>
      </GuideSection>
      <GuideSection id="health" title="Health, weight, and documents">
        <p>
          Health records keep every vaccine, vet visit, test, and procedure, each with the date given, a next due date,
          and an optional reminder. There&apos;s room for a written health history too.
        </p>
        <p>
          Weight shows a trend line with an arrow that tells you at a glance whether they&apos;re up or down since last
          time. Enter it in pounds and ounces, kilograms and grams, or a simple decimal. That same weight feeds the
          Dosage calculator.
        </p>
        <p>
          Documents hold vet records, registrations, health certificates, Coggins, receipts, and insurance papers. Give
          each an expiry date and the app reminds you 30 days ahead and again at 7. Mark anything sensitive as Private
          so it stays private when you share.
        </p>
      </GuideSection>
      <GuideSection id="pedigree" title="Family tree">
        <p>
          Pedigree lists parents and offspring. Add pet can record birthday and origin parents. Mom and Dad use the
          same who-is-this picker. Family tree has unknown cards when a parent is not in the mobile app. Log breeding is for
          a female. Logging one mother and father stays free. The pregnancy card, checks, and due window are Stork
          Watch.
        </p>
        <p>
          <Link href="/features/breeding/">Stork Watch</Link>
        </p>
      </GuideSection>
      <GuideSection id="access" title="Who has access">
        <p>
          The Who has access card lists everyone who helps with this animal, each with a badge: Owner, Family, Pet Sitter,
          or Vet. You choose the animals, the time, and the permissions. A timed key shows the date it ends. Tap Give access to add someone.
        </p>
        <p>
          Each person sees only what you allowed on their key. You might allow a vet health, meds, and documents. You might allow a Pet Sitter
          the care schedule and logs. Everything they add carries their name.
        </p>
        <p>
          <Link href="/features/family/">Family and keys</Link>
        </p>
      </GuideSection>
      <GuideSection id="records" title="Records you can share">
        <p>
          Pet record (PDF) turns everything you&apos;ve kept into one clean file that a buyer, a vet, or a new Pet Sitter
          can read in a minute. Share buyer copy leaves out your private notes and costs. Report builds an activity
          summary for any stretch of dates, including a Pet Sitter visit summary for when you get home.
        </p>
        <p>
          When an animal moves on, Rehome sends them to their new family with the records you choose. If two records
          turn out to be the same animal, Merge with another pet brings them together.
        </p>
        <p>
          <Link href="/features/transfers/">Pet transfers</Link>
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
