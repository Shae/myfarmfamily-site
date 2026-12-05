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

type OverdueTodo = {
  status: string;
  dialKey: string;
  kind: string;
  name: string;
  petId: string | null;
  petName: string;
};

/**
 * AlertBuild.lines() from the server board. Care and meds only, status overdue.
 * One task names the plan. Several for the same pet become one "N alerts" line.
 */
export function overdueAlertLines(todos: readonly OverdueTodo[]): AlertLine[] {
  const groups = new Map<string, { name: string; tasks: string[]; icon: string }>();
  for (const todo of todos) {
    if (todo.status !== "overdue") continue;
    if (todo.dialKey !== "care" && todo.dialKey !== "meds") continue;
    const kind = todo.kind.trim().toLowerCase();
    if (kind.includes("harvest") || kind.includes("garden")) continue;
    const key = (todo.petId ?? "").trim() || todo.petName.trim() || "farm";
    const group = groups.get(key) ?? { name: todo.petName.trim(), tasks: [], icon: kind || "calendar" };
    group.tasks.push(todo.name.trim() || "Care");
    groups.set(key, group);
  }
  const lines: AlertLine[] = [];
  for (const group of groups.values()) {
    if (group.tasks.length === 1) {
      const task = group.tasks[0];
      lines.push({
        text: group.name ? `${group.name}'s ${task} is overdue` : `${task} is overdue`,
        count: 1,
        icon: group.icon,
      });
    } else {
      lines.push({
        text: group.name ? `${group.name}: ${group.tasks.length} alerts` : `${group.tasks.length} alerts`,
        count: group.tasks.length,
        icon: group.icon,
      });
    }
  }
  return lines;
}
