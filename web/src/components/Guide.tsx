import type { ReactNode } from "react";
import Link from "next/link";
import { AppShot } from "@/components/AppShot";

export function Guide({
  kicker,
  title,
  lede,
  toc,
  children,
}: {
  kicker: string;
  title: string;
  lede: string;
  toc: { id: string; label: string }[];
  children: ReactNode;
}) {
  return (
    <article className="story guide" data-screen={kicker}>
      <div className="story-copy wide">
        <p className="m-0 text-sm">
          <Link href="/features/">Features</Link>
        </p>
        <h1 className="serif text-4xl md:text-5xl">{title}</h1>
        <p className="lede">{lede}</p>
        <AppShot id={kicker} caption={`${title} in the app`} />
        <nav className="toc" aria-label="On this page">
          {toc.map((item) => (
            <a key={item.id} href={`#${item.id}`}>
              {item.label}
            </a>
          ))}
        </nav>
        {children}
      </div>
    </article>
  );
}

export function GuideSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="guide-section">
      <h2 className="serif text-3xl">{title}</h2>
      {children}
    </section>
  );
}
