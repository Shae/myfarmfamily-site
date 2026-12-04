import type { Metadata } from "next";
import events from "../../../../content/events.json";
import { EventsBoard } from "@/components/EventsBoard";
import type { IcsEvent } from "@/lib/ics";

export const metadata: Metadata = {
  title: "Events",
  description:
    "Farm and community gatherings worth putting on your calendar. Add any of them to Google Calendar or download an .ics file.",
};

export default function EventsPage() {
  const list = events as IcsEvent[];
  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <h1 className="serif text-5xl text-barn">Events</h1>
      <p>
        Workshops, market days, and the kind of gatherings where you come home with a box of chicks you didn&apos;t
        plan on. Here&apos;s what&apos;s coming up. Add anything you like to Google Calendar, or download an .ics file.
      </p>
      <EventsBoard events={list} />
    </div>
  );
}
