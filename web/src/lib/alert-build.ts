import type { AlertLine } from "./dashboard";

export type AlertInput = {
  overdue: AlertLine[];
  accessEnding: number;
  unread: number;
  transfers: number;
  gifts: number;
  invites: number;
  support: number;
  storagePct: number | null;
  outOfSlots: boolean;
  planEndsDays: number | null;
  breedingDue: number;
  harvestDue: number;
  seedLow: number;
};

/** Eleven alert sources, one line per kind. Hidden kinds come from local settings. */
export function collectAlerts(input: AlertInput, hidden: string[] = []): AlertLine[] {
  const lines: AlertLine[] = [...input.overdue];
  push(lines, "access", input.accessEnding, "Access ending", "access");
  push(lines, "unread", input.unread, "Unread messages", "contacts");
  push(lines, "transfer", input.transfers, "Transfers", "access");
  push(lines, "gift", input.gifts, "Gifts", "payments");
  push(lines, "invite", input.invites, "Invites", "person");
  push(lines, "support", input.support, "Support", "info");
  if (input.storagePct != null && input.storagePct >= 90) {
    lines.push({ text: `Storage ${Math.round(input.storagePct)}%`, count: 1, icon: "cloud" });
  }
  if (input.outOfSlots) lines.push({ text: "Out of animal slots", count: 1, icon: "barn" });
  if (input.planEndsDays != null && input.planEndsDays <= 7) {
    lines.push({ text: "Plan ends soon", count: 1, icon: "calendar" });
  }
  push(lines, "breeding", input.breedingDue, "Breeding due", "heart");
  push(lines, "harvest", input.harvestDue, "Harvest due", "basket");
  push(lines, "seed", input.seedLow, "Seed running low", "seedling");
  return lines.filter((line) => !hidden.includes(line.icon));
}

function push(lines: AlertLine[], _kind: string, count: number, text: string, icon: string) {
  if (count > 0) lines.push({ text, count, icon });
}
