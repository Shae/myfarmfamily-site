import type { MetadataRoute } from "next";
import { FEATURES } from "@/lib/marketing";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/features/",
    "/features/more/",
    "/learn/animals/",
    "/learn/garden/",
    "/learn/places/",
    "/wishes/",
    "/events/",
    "/recommended/",
    "/support/",
    "/privacy/",
    "/terms/",
    "/refunds/",
    "/delete-account/",
    "/contact/",
    ...FEATURES.map((feature) => `/features/${feature.slug}/`),
  ];
  return paths.map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: "weekly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
