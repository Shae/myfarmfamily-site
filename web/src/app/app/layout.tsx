import type { Metadata } from "next";
import { AppGate } from "@/components/AppGate";

export const metadata: Metadata = {
  title: "Your farm",
  robots: { index: false, follow: false },
};

export default function LoggedInLayout({ children }: { children: React.ReactNode }) {
  return <AppGate>{children}</AppGate>;
}
