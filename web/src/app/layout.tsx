import type { Metadata } from "next";
import Script from "next/script";
import "@fontsource/nunito/400.css";
import "@fontsource/nunito/700.css";
import { AuthCodeForward } from "@/components/AuthCodeForward";
import { visitorThemeBootScript } from "@/lib/visitor-theme";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://myfarmfamily.org"),
  title: {
    default: "My Farm Family – pet & farm animal care",
    template: "%s · My Farm Family",
  },
  description:
    "Your fur babies, your green thumb, and your quiet place. My Farm Family keeps the care for the animals and plants you love.",
  openGraph: {
    title: "My Farm Family",
    description: "Your farm family. The animals, the garden, and the place you come home to.",
    images: ["/og.png"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Script id="visitor-theme" strategy="beforeInteractive">
          {visitorThemeBootScript()}
        </Script>
        <AuthCodeForward />
        {children}
      </body>
    </html>
  );
}
