import type { Metadata } from "next";
import Link from "next/link";
import { CardMark } from "@/components/CardMark";
import { WISHES } from "@/lib/marketing";

export const metadata: Metadata = {
  title: "You wished, we built it",
  description: "The wishes people share with us, and the part of My Farm Family that answers each one.",
};

export default function WishesPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10" data-screen="wishes">
      <h1 className="serif text-4xl text-barn">You wished, we built it</h1>
      <p>
        So many parts of My Farm Family began as a wish, the kind you say out loud in the barn at the end of a long
        day. Here are some of the ones we hear most, written the way people say them, along with the part of the app
        that answers each one. Got a wish of your own? We&apos;d love to hear it.
      </p>
      {WISHES.map((item) => (
        <Link key={item.wish} className="card card-go mb-4" href={item.href}>
          <CardMark />
          <h2 className="serif mt-0 text-2xl">{item.wish}</h2>
          <p>{item.answer}</p>
          <p className="mb-0">See how it works</p>
        </Link>
      ))}
    </div>
  );
}
