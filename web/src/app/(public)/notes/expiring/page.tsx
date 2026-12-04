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
      <h1 className="serif text-5xl text-barn">Notes being removed</h1>
      <p>
        Some of your notes haven&apos;t been touched in a while, and the app is giving you a gentle heads-up. Notes that
        have sat quiet for about two years are flagged a month ahead, and if an account has been still for nearly a
        year, you&apos;ll hear before anything is removed. Open My Farm Family and tap <b>Keep</b> or <b>Keep all</b>.
        That restarts the clock, and the notes you still want stay right where they are.
      </p>
      <p>
        <a className="btn" href="myfarmfamily://notes/expiring">
          Open in the app
        </a>
      </p>
      <p>
        New to My Farm Family?{" "}
        <a className="btn alt" href={PLAY_STORE_URL}>
          Get the app
        </a>
      </p>
    </article>
  );
}
