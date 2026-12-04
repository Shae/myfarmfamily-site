import type { Metadata } from "next";
import events from "../../../../content/events.json";
import { EventsBoard } from "@/components/EventsBoard";
import type { IcsEvent } from "@/lib/ics";

export const metadata: Metadata = {
  title: "Events",
  description: "Public events for My Farm Family. Add them to Google Calendar or download an .ics file.",
};

export default function EventsPage() {
  const list = events as IcsEvent[];
  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <h1 className="serif text-5xl text-barn">Events</h1>
      <p>
        Farm and community dates published with the site. The samples below are placeholders. Real dates replace
        them in the site&apos;s event file.
      </p>
      <EventsBoard events={list} />
    </div>
  );
}
