import type { ReactNode } from "react";

/** Official four-color Google G. Guidelines: the mark stays intact and unstretched. */
export function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.3 4.2-4.1 5.6l6.3 5.3C40.2 35.7 44 30.4 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  );
}

/** Play triangle used on the Get it on Google Play badge. */
export function PlayMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#34A853" d="M3.5 2.8v18.4c0 .7.8 1.1 1.4.7l10.2-6.1-3.5-3.5L3.5 2.8z" />
      <path fill="#FBBC04" d="M16.6 15.8 5 22.7c-.6.4-1.4 0-1.4-.7l8.1-9.5 5 3.3z" />
      <path fill="#4285F4" d="M20.4 10.7 16.6 8.2l-3.5 3.8 3.5 3.8 3.8-2.4c.8-.5.8-1.7 0-2.7z" />
      <path fill="#EA4335" d="M3.5 2.8 11.6 12l5-3.8L4.9 1.9c-.6-.4-1.4.1-1.4.9z" />
    </svg>
  );
}

export function AppleMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.9-3.5.9s-1.8-.8-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.3 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7 2-.1 2.9-2.3c.7-1 1.2-2 1.5-3.1-3.9-1.5-3.8-5.5-3.8-5.6zM14.7 6.5c.6-.8 1.1-1.9.9-3-.9 0-2 .6-2.6 1.4-.6.7-1.1 1.8-.9 2.9 1 .1 2-.5 2.6-1.3z"
      />
    </svg>
  );
}

const MARKS = {
  google: GoogleMark,
  play: PlayMark,
  apple: AppleMark,
} as const;

export type BrandId = keyof typeof MARKS;

/** A sign-in or store action with its brand mark to the left of the label. */
export function BrandButton({
  brand,
  label,
  href,
  onClick,
  disabled,
}: {
  brand: BrandId;
  label: string;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const Mark = MARKS[brand];
  const inner: ReactNode = (
    <>
      <Mark />
      <span>{label}</span>
    </>
  );
  const className = brand === "google" ? "brand-btn brand-btn-google" : "brand-btn";
  if (href && !disabled) {
    return (
      <a className={className} href={href}>
        {inner}
      </a>
    );
  }
  return (
    <button type="button" className={className} onClick={onClick} disabled={disabled} aria-disabled={disabled || undefined}>
      {inner}
    </button>
  );
}
