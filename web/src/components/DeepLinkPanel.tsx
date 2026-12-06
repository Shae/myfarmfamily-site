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
          <p>This page opens links from the mobile app, like a transfer, an invite, or a gift. Open the link in the My Farm Family mobile app and it will take you straight there, or head back home to look around.</p>
        </article>
      );
    }
    return (
      <article data-screen="not-found">
        <h1 className="serif text-4xl text-barn">We couldn&apos;t find that page</h1>
        <p>
          It may have moved, or the link may be missing a piece. Head back <a href="/">home</a> and we&apos;ll help you find your way.
        </p>
      </article>
    );
  }

  return (
    <article data-screen="deeplink">
      <h1 className="serif text-4xl text-barn">{link.title}: open in My Farm Family</h1>
      <p>This link opens in the My Farm Family mobile app.</p>
      <p>
        <a className="btn" href={link.appUrl}>
          Open in My Farm Family
        </a>
      </p>
      <p>New to My Farm Family?</p>
      <p>
        <BrandButton brand="play" label="Get it on Google Play" href={PLAY_STORE_URL} />
      </p>
      <p className="card">
        Open this link in the My Farm Family mobile app to review and accept it. Transfers can arrive by QR code, as an offer in the mobile app, or as an email link like this one, and they all lead to the same welcome screen.
      </p>
    </article>
  );
}
