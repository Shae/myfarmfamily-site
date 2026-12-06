import { FarmSection } from "@/components/FarmSections";
import { DRAWER, DRAWER_ACCOUNT, DRAWER_FEEDBACK } from "@/lib/nav";

const SLUGS = [...DRAWER, ...DRAWER_FEEDBACK, ...DRAWER_ACCOUNT]
  .map((item) => item.href)
  .filter((href) => href.includes("/app/section/"))
  .map((href) => href.split("/").filter(Boolean).pop() ?? "");

export function generateStaticParams() {
  return [...new Set([...SLUGS, "places", "stork", "garden-calendar", "season-planner", "season-builder", "bed-designer", "property-map"])].filter(Boolean).map((slug) => ({ slug }));
}

export default async function SectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <FarmSection slug={slug} />;
}
