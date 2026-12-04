import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FeatureView } from "@/components/FeatureView";
import { FEATURES, featureBySlug } from "@/lib/marketing";
import { loadPlanCatalog } from "@/lib/plan-catalog";

export function generateStaticParams() {
  return FEATURES.map((feature) => ({ slug: feature.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const feature = featureBySlug(slug);
  if (!feature) return { title: "Feature" };
  return {
    title: feature.title,
    description: feature.description,
    openGraph: { title: feature.title, description: feature.description, images: ["/og.png"] },
  };
}

export default async function FeaturePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const feature = featureBySlug(slug);
  if (!feature) notFound();
  const catalog = feature.slug === "cloud" ? await loadPlanCatalog() : null;
  return <FeatureView feature={feature} catalog={catalog} />;
}
