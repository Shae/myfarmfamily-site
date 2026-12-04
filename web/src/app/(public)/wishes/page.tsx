import type { Metadata } from "next";
import Link from "next/link";
import { WISHES } from "@/lib/marketing";

export const metadata: Metadata = {
  title: "You wished, we built it",
  description: "Feature requests people describe, and the part of My Farm Family that answers each one.",
};

export default function WishesPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10" data-screen="wishes">
      <h1 className="serif text-4xl text-barn">You wished, we built it</h1>
      <p>
        These are wishes and feature requests, written the way someone might say them. They are not reviews, and they
        are not quotes from a named person.
      </p>
      {WISHES.map((item) => (
        <article key={item.wish} className="card">
          <h2 className="serif mt-0 text-2xl">{item.wish}</h2>
          <p>{item.answer}</p>
          <p className="mb-0">
            <Link href={item.href}>See that feature</Link>
          </p>
        </article>
      ))}
    </div>
  );
}
