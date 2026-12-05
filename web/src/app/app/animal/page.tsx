"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimalDetail } from "@/components/AnimalDetail";
import { withPreview } from "@/lib/preview";

/** Same id sources as AnimalDetail: /app/animals/:id or ?id=. An empty id never mounts the page. */
function petIdInUrl(): string {
  const match = window.location.pathname.match(/\/app\/animals\/([^/]+)/);
  const query = new URLSearchParams(window.location.search).get("id");
  return (match ? decodeURIComponent(match[1]) : query ?? "").trim();
}

export default function AnimalPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!petIdInUrl()) {
      router.replace(withPreview("/app/animals/"));
      return;
    }
    setReady(true);
  }, [router]);
  if (!ready) return null;
  return <AnimalDetail />;
}
