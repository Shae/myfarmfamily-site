import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
};

// Rewrites are for `next dev` only. The static export uses public/_redirects on Cloudflare.
if (process.env.NODE_ENV === "development") {
  nextConfig.rewrites = async () => [
    { source: "/app/animals/:id", destination: "/app/animal" },
    { source: "/g/:id", destination: "/links" },
    { source: "/t/:id", destination: "/links" },
    { source: "/i/:id", destination: "/links" },
    { source: "/p/:id", destination: "/links" },
  ];
}

export default nextConfig;
