"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { watchFarm } from "@/lib/live-sync";
import { readPreview } from "@/lib/preview";

/** Keep the open pages in step with the phone. Realtime plus a refetch when the tab is focused. */
export function LiveFarm() {
  const client = useQueryClient();
  useEffect(() => {
    if (readPreview()) return;
    return watchFarm(() => {
      void client.invalidateQueries();
    });
  }, [client]);
  return null;
}
