import type { Metadata } from "next";
import "@fontsource/nunito/400.css";
import "@fontsource/nunito/700.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://myfarmfamily.org"),
  title: {
    default: "My Farm Family – pet & farm animal care",
    template: "%s · My Farm Family",
  },
  description:
    "Care, meds, harvest and supplies for pets and farm animals. Works offline, syncs when you're back, and shares with family, sitters and vets.",
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
