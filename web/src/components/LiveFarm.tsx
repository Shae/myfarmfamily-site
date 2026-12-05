"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { watchFarm } from "@/lib/live-sync";
import { readPreview } from "@/lib/preview";
import { loadSessionUserId } from "@/lib/queries";

/** Keep the open pages in step with the phone. Realtime plus a refetch when the tab is focused. */
export function LiveFarm() {
  const client = useQueryClient();
  useEffect(() => {
    if (readPreview()) return;
    let stop = () => {};
    let gone = false;
    void loadSessionUserId().then((id) => {
      if (gone) return;
      stop = watchFarm(
        id ?? "",
        () => {
          void client.invalidateQueries();
        },
        (feedbackId) => {
          void client.invalidateQueries({ queryKey: ["feedback-replies", feedbackId] });
        },
      );
    });
    return () => {
      gone = true;
      stop();
    };
  }, [client]);
  return null;
}
