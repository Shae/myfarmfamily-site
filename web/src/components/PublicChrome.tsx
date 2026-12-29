import Link from "next/link";
import { BrandButton } from "@/components/BrandMark";
import { PLAY_STORE_URL, SUPPORT_EMAIL } from "@/lib/site";

const NAV = [
  { href: "/features/", label: "Features" },
  { href: "/learn/animals/", label: "MFF Animals" },
  { href: "/learn/garden/", label: "MFF Garden" },
  { href: "/learn/places/", label: "MFF Places" },
  { href: "/wishes/", label: "Wishes" },
  { href: "/events/", label: "Events" },
  { href: "/recommended/", label: "Recommended" },
  { href: "/support/", label: "Support" },
  { href: "/privacy/", label: "Privacy" },
  { href: "/app/", label: "Log in" },
];

export function PublicChrome({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header className="site-header">
        <div className="mff-container flex flex-wrap items-center justify-between gap-3 py-4">
          <Link href="/" className="serif text-xl font-semibold tracking-tight text-barn no-underline">
            My Farm Family
          </Link>
          <nav className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Site">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} className="no-underline">
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main id="content" className="mff-container">
        {children}
      </main>
      <footer className="mff-container py-10 text-center text-sm text-muted">
        <p>
          © 2026 My Farm Family · <Link href="/wishes/">You wished, we built it</Link> ·{" "}
          <Link href="/privacy/">Privacy</Link> · <Link href="/terms/">Terms</Link> ·{" "}
          <Link href="/refunds/">Refunds</Link> · <Link href="/delete-account/">Delete account</Link> ·{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </p>
        <p className="mt-2">
          <BrandButton brand="play" label="Get it on Google Play" href={PLAY_STORE_URL} />
        </p>
      </footer>
    </>
  );
}
