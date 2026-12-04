"use client";

import { useEffect, useState } from "react";
import { BrandButton } from "@/components/BrandMark";
import { parseDeepLink, type DeepLink } from "@/lib/deeplink";
import { PLAY_STORE_URL } from "@/lib/site";

export function DeepLinkPanel({ mode }: { mode: "always" | "fallback" }) {
  const [link, setLink] = useState<DeepLink | null | undefined>(undefined);

  useEffect(() => {
    const parsed = parseDeepLink(window.location.pathname);
    setLink(parsed);
    if (!parsed?.autoOpen) return;
    const timer = window.setTimeout(() => {
      window.location.href = parsed.appUrl;
    }, 300);
    return () => window.clearTimeout(timer);
  }, []);

  if (link === undefined) {
    return <p className="text-muted">One moment…</p>;
  }

  if (!link) {
    if (mode === "always") {
      return (
        <article>
          <h1 className="serif text-4xl text-barn">Open in My Farm Family</h1>
          <p>This page is for links the app sends. Open the message on your phone, or go back home.</p>
        </article>
      );
    }
    return (
      <article data-screen="not-found">
        <h1 className="serif text-4xl text-barn">Page not found</h1>
        <p>
          Sorry, that page doesn&apos;t exist. <a href="/">Go home</a>.
        </p>
      </article>
    );
  }

  return (
    <article data-screen="deeplink">
      <h1 className="serif text-4xl text-barn">{link.title} – Open in My Farm Family</h1>
      <p>This link is meant to open in the My Farm Family app.</p>
      <p>
        <a className="btn" href={link.appUrl}>
          Open in My Farm Family
        </a>
      </p>
      <p>Don&apos;t have the app?</p>
      <p>
        <BrandButton brand="play" label="Get it on Google Play" href={PLAY_STORE_URL} />
      </p>
      <p className="card">
        Open the app to accept. A transfer can arrive as a message, an email link, or a QR code. On a
        computer, the website can&apos;t accept gifts, transfers, or invites yet.
      </p>
    </article>
  );
}
