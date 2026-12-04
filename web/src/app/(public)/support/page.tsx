import type { Metadata } from "next";
import { SupportBody } from "@/components/SupportBody";

export const metadata: Metadata = {
  title: "Support",
  description: "Questions, wishes, or a hand with your account. Write to us any time.",
};

export default function SupportPage() {
  return <SupportBody />;
}
