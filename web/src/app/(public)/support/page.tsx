import type { Metadata } from "next";
import { SupportBody } from "@/components/SupportBody";

export const metadata: Metadata = {
  title: "Support",
  description: "Contact My Farm Family support.",
};

export default function SupportPage() {
  return <SupportBody />;
}
