import type { Metadata } from "next";
import Link from "next/link";
import { Guide, GuideSection } from "@/components/Guide";
import { NestedRings } from "@/components/play/NestedRings";

export const metadata: Metadata = {
  title: "My Farm Family Places",
  description:
    "My Farm Family Places: mapped areas, areas nested up to four levels, who lives where, and how the Dashboard counts roll up.",
};

const TOC = [
  { id: "place", label: "A Place" },
  { id: "mapped", label: "Mapped area" },
  { id: "nesting", label: "Nested areas" },
  { id: "housing", label: "Who lives where" },
  { id: "supplies", label: "Supplies" },
  { id: "access", label: "Access" },
  { id: "rings", label: "Dials" },
  { id: "rehome", label: "Handing over a Place" },
];

export default function PlacesGuidePage() {
  return (
    <Guide
      kicker="places-guide"
      title="My Farm Family Places"
      lede="A Place is the property. Areas are the spots inside it, and an Area can hold more Areas. This page is the long version, including the nested count the dashboard uses."
      toc={TOC}
    >
      <GuideSection id="place" title="A Place">
        <p>
          Places are whole properties: your farm, home, or another property. Each holds the address, hours, and people
          for that spot. Most people keep the name Home, or use the farm&apos;s name. Areas cannot exist until a Place
          does. The Place owner adds and edits Areas. People it is shared with can see them.
        </p>
      </GuideSection>
      <GuideSection id="mapped" title="The mapped area">
        <p>
          A mapped area is an Area drawn on the Place property map. On the Area, that row opens the map focused on it.
          If it is not drawn yet, you pick an existing mapped area at this Place or draw a new one. Every mapped area
          already linked to an Area is skipped in that picker.
        </p>
      </GuideSection>
      <GuideSection id="nesting" title="Nested areas">
        <p>
          A barn can hold a wing, a wing can hold an aisle, and an aisle can hold a stall. Areas nest four levels deep
          under a Place, and each path reads the way you&apos;d say it out loud: Farm › Barn › Wing › Aisle › Stall. To
          nest an Area, choose its parent under Inside. You cannot put an Area inside itself or inside one of its own
          sub-areas.
        </p>
        <p>
          The tutorial walks the same idea: the farm is the Place and the barn is an Area; stalls nest in the barn; at
          home a room is an Area and the tank sits in that room; a garden Area holds each bed.
        </p>
        <p>
          Sub-areas are the Areas inside this one. Deleting an Area sends its animals back to just the Place, and its
          sub-areas move up one level. Logs stay.
        </p>
      </GuideSection>
      <GuideSection id="housing" title="Who lives where">
        <p>
          An animal is in one Area at a time. Move animals checks who lives in this Area only. It does not reassign the
          animals that live in a sub-area. Log for all is the other direction: it includes the animals in this Area and
          in its sub-areas, and it saves one entry for each animal you can log for, tagged with this Area.
        </p>
        <p>
          Plantings name an Area too. A garden bed is that kind of Area. Supplies are kept at the Place, and the low
          list and shopping list on the dashboard are for the Places you can see.
        </p>
      </GuideSection>
      <GuideSection id="supplies" title="MFF Supplies at the Place">
        <p>
          Supplies live at a Place. The dashboard line is how many are running low and how many are on the shopping
          list, across the Places you can see supplies for. Checking them off is the shopping list. A feeding or a med
          can draw the amount down as you log.
        </p>
        <p>
          <Link href="/features/supplies/">Supplies</Link>
        </p>
      </GuideSection>
      <GuideSection id="access" title="Access on the Place">
        <p>
          The Places and Access card lists each Place. Access under the name is who can help there. Available at the
          bottom is open keys on the account: Family, Vet, Pet Sitter, and General. You choose who holds a key, what it covers, and when it ends.
        </p>
        <p>
          <Link href="/features/family/">Family and keys</Link>
          {" · "}
          <Link href="/features/places/">The shorter Places feature page</Link>
        </p>
      </GuideSection>
      <GuideSection id="rings" title="How the dials add up">
        <p>
          Each animal&apos;s chores live in the one Area where they live, so a single feeding counts at every level
          above it. Tick the feeding in the stall, and the stall, the wing, the barn, the farm, and your dashboard all
          move together, because it&apos;s the same chore seen from each height. The counts for meds, events, alerts,
          harvest, breeding, and money follow the same rule.
        </p>
        <p>
          You can set a care schedule on an Area itself, like &quot;water the greenhouse&quot; or &quot;muck out the
          barn,&quot; and it rolls up into that Area on the Dashboard right alongside the animals.
        </p>
        <NestedRings />
      </GuideSection>
      <GuideSection id="rehome" title="Handing over a Place">
        <p>
          When it&apos;s time to pass a property on, choose Rehome this Place from the Place&apos;s menu. You pick the
          animals, or the whole Place, and you can tick Also give them the Place itself. On What to include, the
          thumbnail and banner come with each pet. Meds, med photos, the schedule, care logs, health records, and
          documents start on, and you turn off any you want to hold back. Private documents are ticked one by one.
          Notes start as all, or you choose none or pick. Extra gallery photos stay back until you tick each one.
          Your Home Place stays with you, and you can still send its animals.
        </p>
        <p>
          <Link href="/features/transfers/">Pet transfers</Link>
        </p>
      </GuideSection>
    </Guide>
  );
}
