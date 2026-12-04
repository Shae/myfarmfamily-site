import type { Metadata } from "next";
import { SupportBody } from "@/components/SupportBody";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact My Farm Family.",
};

export default function ContactPage() {
  return <SupportBody />;
}
