import { ComingSoon } from "@/components/ComingSoon";
import { ThemePicker } from "@/components/ThemePicker";
import { COMING_SOON, comingSoonBySlug } from "@/lib/nav";

export function generateStaticParams() {
  return COMING_SOON.map((item) => ({
    slug: item.href.split("/").filter(Boolean).pop() ?? item.id,
  }));
}

export default async function SectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug === "settings") return <ThemePicker />;
  const item = comingSoonBySlug(slug);
  return <ComingSoon title={item?.label ?? "Coming soon"} />;
}
