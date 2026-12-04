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
    "Pets and plants on one farm. Care, garden, harvest, breeding, supplies, and the people who help, from one pet and a house plant up to a full barn.",
  openGraph: {
    title: "My Farm Family",
    description: "Pets and plants, one farm. It scales with you.",
    images: ["/og.png"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
