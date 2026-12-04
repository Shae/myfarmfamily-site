"use client";

import { useEffect } from "react";
import { PLAY_STORE_URL } from "@/lib/site";

export default function ExpiringNotesPage() {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      window.location.href = "myfarmfamily://notes/expiring";
    }, 300);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <article className="mx-auto max-w-3xl px-5 py-10" data-screen="notes-expiring">
      <h1 className="serif text-5xl text-barn">Open My Farm Family</h1>
      <p>
        Some of your notes are scheduled to be removed. Open the My Farm Family app to see them and tap <b>Keep</b> on anything you still need.
      </p>
      <p>
        <a className="btn" href="myfarmfamily://notes/expiring">
          Open in the app
        </a>
      </p>
      <p>
        Don&apos;t have the app?{" "}
        <a className="btn alt" href={PLAY_STORE_URL}>
          Get the app
        </a>
      </p>
    </article>
  );
}
