export function DraftBanner() {
  return (
    <p className="draft-banner" role="status">
      Draft for review. Not yet in effect.
    </p>
  );
}

export function AskShae({ children }: { children: React.ReactNode }) {
  return <mark className="ask-shae">{children}</mark>;
}

export function PolicyUpdated() {
  return (
    <p>
      <i>Last updated December 29, 2026 (draft)</i>
    </p>
  );
}
