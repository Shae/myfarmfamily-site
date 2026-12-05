import { CROWD_LIGHT, CROWD_WARN, type RuleIssue, type RuleKind, type RuleResult } from "./bed-rules";

export type WarningLine = {
  kind: RuleKind;
  message: string;
  aId: string;
  bId: string;
  ids: string[];
  ratio: number;
  severity: number;
};

type CrowdBin = { same: boolean; nameA: string; nameB: string; ids: string[]; ratio: number; aId: string; bId: string };

export function warningCount(lines: WarningLine[] | null | undefined): number {
  return lines?.length ?? 0;
}

export function warningPanel(result: RuleResult | null): WarningLine[] {
  if (!result) return [];
  const out: WarningLine[] = [];
  const crowds = new Map<string, CrowdBin>();
  for (const issue of result.issues) {
    if (issue.kind === "COMPANION") continue;
    if (issue.kind === "CROWD") {
      addCrowd(crowds, issue);
      continue;
    }
    const line: WarningLine = {
      kind: issue.kind,
      aId: issue.aId,
      bId: issue.bId,
      ratio: issue.ratio,
      ids: [issue.aId],
      message: issue.message,
      severity: 250,
    };
    if (issue.bId) line.ids.push(issue.bId);
    if (issue.kind === "AVOID") {
      line.message = `${issue.aName} and ${issue.bName}: keep apart`;
      line.severity = 400;
    }
    out.push(line);
  }
  for (const bin of crowds.values()) out.push(crowdLine(bin));
  out.sort((a, b) => b.severity - a.severity || a.ratio - b.ratio || a.message.localeCompare(b.message, undefined, { sensitivity: "base" }));
  return out;
}

function addCrowd(crowds: Map<string, CrowdBin>, issue: RuleIssue): void {
  const a = issue.aName || "Plant";
  const b = issue.bName || a;
  const same = a.toLowerCase() === b.toLowerCase();
  const key = same ? `same:${a.toLowerCase()}` : pairKey(issue.aId, issue.bId);
  let bin = crowds.get(key);
  if (!bin) {
    bin = { same, nameA: a, nameB: b, ids: [], ratio: 1, aId: issue.aId, bId: issue.bId };
    crowds.set(key, bin);
  }
  addId(bin.ids, issue.aId);
  addId(bin.ids, issue.bId);
  if (issue.ratio < bin.ratio) bin.ratio = issue.ratio;
  bin.aId = issue.aId;
  bin.bId = issue.bId;
}

function crowdLine(bin: CrowdBin): WarningLine {
  const n = bin.ids.length;
  const pct = Math.round(bin.ratio * 100);
  const message = bin.same
    ? n >= 3
      ? `${bin.nameA} x${n} crowded (${pct}%)`
      : `${bin.nameA} crowded (${pct}%)`
    : `${bin.nameA} and ${bin.nameB} crowded (${pct}%)`;
  let severity = 100;
  if (bin.ratio < CROWD_WARN) severity = 300;
  else if (bin.ratio < CROWD_LIGHT) severity = 200;
  return { kind: "CROWD", message, aId: bin.aId, bId: bin.bId, ids: [...bin.ids], ratio: bin.ratio, severity };
}

function addId(ids: string[], id: string): void {
  if (id && !ids.includes(id)) ids.push(id);
}

function pairKey(a: string, b: string): string {
  return a <= b ? `${a}|${b}` : `${b}|${a}`;
}
