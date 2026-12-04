import type { Metadata } from "next";
import Link from "next/link";
import { Guide, GuideSection } from "@/components/Guide";
import { NestedRings } from "@/components/play/NestedRings";

export const metadata: Metadata = {
  title: "Places and nested areas",
  description:
    "Places, mapped areas, areas nested up to four levels, who lives where, and how Today counts roll up.",
};

const TOC = [
  { id: "place", label: "A Place" },
  { id: "mapped", label: "Mapped area" },
  { id: "nesting", label: "Nested areas" },
  { id: "housing", label: "Who lives where" },
  { id: "supplies", label: "Supplies" },
  { id: "access", label: "Access" },
  { id: "rings", label: "Today rings" },
];

export default function PlacesGuidePage() {
  return (
    <Guide
      kicker="places-guide"
      title="Places, areas, and how Today adds up"
      lede="A Place is the property. Areas are the spots inside it, and an Area can hold more Areas. This page is the long version, including the nested count the dashboard uses."
      toc={TOC}
    >
      <GuideSection id="place" title="A Place">
        <p>
          Places are whole properties: your farm, home, or another property. Each holds the address, hours, and people
          for that spot. Most people keep the name Home, or use the farm&apos;s name. Areas cannot exist until a Place
          does. The Place owner adds and edits Areas. People it is shared with can see them. Kids never add or change
          Places or Areas.
        </p>
      </GuideSection>
      <GuideSection id="mapped" title="The mapped area">
        <p>
          A mapped area is an Area drawn on the Place property map. On the Area, that row opens the map focused on it.
          If it is not drawn yet, you pick an existing mapped area at this Place or draw a new one. Every mapped area
          already linked to an Area is skipped in that picker. Mini maps on Places are part of Plus.
        </p>
      </GuideSection>
      <GuideSection id="nesting" title="Nested areas">
        <p>
          An Area sits inside a Place, and an Area can sit inside another Area. The app allows four levels, counting the
          top Area. A fifth level is rejected. The path reads top first, with a › between names, as in Home › Barn ›
          Stall. You cannot put an Area inside itself or inside one of its own sub-areas.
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
      <GuideSection id="supplies" title="Supplies at the Place">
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
          bottom is open keys on the account: family, vet, sitter, and general. A timed key ends on its own.
        </p>
        <p>
          <Link href="/features/family/">Family and seats</Link>
          {" · "}
          <Link href="/features/places/">The shorter Places feature page</Link>
        </p>
      </GuideSection>
      <GuideSection id="rings" title="How the Today rings add up">
        <p>
          The dashboard Care and Meds rings count every slot on today&apos;s board, one per animal, plus Events for
          today&apos;s appointments. Skipped counts as done. Snoozed items are left out. That is why a roll-up counts
          each animal, not each Area as a single check.
        </p>
        <p>
          An animal&apos;s slot sits in the one Area they live in. A parent Area&apos;s total is those animals plus the
          animals in every sub-area, the same set Log for all uses. Checking the task in the stall moves the stall, the
          barn, and the dashboard Care ring, because it is the same slot counted at each level.
        </p>
        <p>Events stay on the dashboard. They are not nested inside Areas.</p>
        <NestedRings />
      </GuideSection>
    </Guide>
  );
}
