import type { Metadata } from "next";
import { SupportBody } from "@/components/SupportBody";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch with the people behind My Farm Family.",
};

export default function ContactPage() {
  return <SupportBody />;
}
