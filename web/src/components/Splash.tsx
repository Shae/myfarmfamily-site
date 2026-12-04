/** Matches activity_splash: full-bleed farmSplash, the mark centered, then a fade. */
export function Splash({ label = "My Farm Family" }: { label?: string }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "var(--mff-splash)" }}
      data-screen="splash"
      role="status"
      aria-live="polite"
    >
      <img src="/logo-splash.png" alt={label} className="max-h-[80vh] max-w-[80vw] object-contain" />
    </div>
  );
}
