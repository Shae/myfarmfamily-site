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

/**
 * Eleven alert sources, one line per kind.
 * `enabled` is the AlertType ids the device still wants (SettingsStore.alertEnabled).
 * Omit it to keep every line. Kinds, not icons: AlertBuild.on().
 */
export function collectAlerts(input: AlertInput, enabled?: readonly string[]): AlertLine[] {
  const lines: AlertLine[] = input.overdue.map((line) => ({ ...line, kind: line.kind || "care_overdue" }));
  push(lines, "access_ending", input.accessEnding, "Access ending", "access");
  push(lines, "unread", input.unread, "Unread messages", "contacts");
  push(lines, "transfer", input.transfers, "Transfers", "access");
  push(lines, "gift_invite", input.gifts, "Gifts", "payments");
  push(lines, "gift_invite", input.invites, "Invites", "person");
  push(lines, "support_reply", input.support, "Support", "info");
  if (input.storagePct != null && input.storagePct >= 90) {
    lines.push({ text: `Storage ${Math.round(input.storagePct)}%`, count: 1, icon: "cloud", kind: "storage_full" });
  }
  if (input.outOfSlots) lines.push({ text: "Out of animal slots", count: 1, icon: "barn", kind: "slots_plan" });
  if (input.planEndsDays != null && input.planEndsDays <= 7) {
    lines.push({ text: "Plan ends soon", count: 1, icon: "calendar", kind: "slots_plan" });
  }
  push(lines, "breeding_due", input.breedingDue, "Breeding due", "heart");
  push(lines, "harvest_due", input.harvestDue, "Harvest due", "basket");
  push(lines, "garden_stock", input.seedLow, "Seed running low", "seedling");
  return enabled ? visibleAlerts(lines, enabled) : lines;
}

/** Drop a line whose AlertType id is turned off. */
export function visibleAlerts(lines: readonly AlertLine[], enabled: readonly string[]): AlertLine[] {
  const on = new Set(enabled);
  return lines.filter((line) => on.has(line.kind));
}

function push(lines: AlertLine[], kind: string, count: number, text: string, icon: string) {
  if (count > 0) lines.push({ text, count, icon, kind });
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
        kind: "care_overdue",
      });
    } else {
      lines.push({
        text: group.name ? `${group.name}: ${group.tasks.length} alerts` : `${group.tasks.length} alerts`,
        count: group.tasks.length,
        icon: group.icon,
        kind: "care_overdue",
      });
    }
  }
  return lines;
}
