import { EDGE_BLOCK, ringCrossesEdge, type BedShape } from "./bed-shape";

/** Spacing / crowding / avoid / companion. Port of BedRules.java. */

export const DEFAULT_SPACING_R_IN = 6;
export const AVOID_MIN_IN = 36;
export const CROWD_OK = 1;
export const CROWD_LIGHT = 0.85;
export const CROWD_WARN = 0.6;

export type Crowd = "OK" | "LIGHT" | "WARN" | "BAD";
export type RuleKind = "CROWD" | "EDGE" | "AVOID" | "COMPANION";

export type RulePlant = {
  id: string;
  typeId: string;
  name: string;
  commonName: string;
  starterId: string;
  x: number;
  y: number;
  spacingR: number;
  companionKeys: string[];
  avoidKeys: string[];
};

export type RuleIssue = {
  kind: RuleKind;
  aId: string;
  bId: string;
  aName: string;
  bName: string;
  ratio: number;
  message: string;
};

export type RuleGlow = { error: boolean; success: boolean };

export type RuleResult = {
  issues: RuleIssue[];
  glows: Map<string, RuleGlow>;
  warnCount: number;
  avoidCount: number;
  crowdCount: number;
  edgeCount: number;
};

export function emptyRuleResult(): RuleResult {
  return { issues: [], glows: new Map(), warnCount: 0, avoidCount: 0, crowdCount: 0, edgeCount: 0 };
}

export function avoidR(plant: RulePlant): number {
  return Math.max(AVOID_MIN_IN, 2 * plant.spacingR);
}

export function spacingRadius(overrideInRow: number | null, inRowIn: number | null, spreadMaxIn: number | null): number {
  let inRow = 0;
  if (overrideInRow != null && overrideInRow > 0) inRow = overrideInRow;
  else if (inRowIn != null && inRowIn > 0) inRow = inRowIn;
  if (inRow > 0) return inRow / 2;
  if (spreadMaxIn != null && spreadMaxIn > 0) return spreadMaxIn / 2;
  return DEFAULT_SPACING_R_IN;
}

export function avoidRadius(spacingR: number): number {
  return Math.max(AVOID_MIN_IN, 2 * Math.max(0, spacingR));
}

export function crowd(actual: number, required: number): Crowd {
  if (required <= 0) return "OK";
  const ratio = actual / required;
  if (ratio >= CROWD_OK) return "OK";
  if (ratio >= CROWD_LIGHT) return "LIGHT";
  if (ratio >= CROWD_WARN) return "WARN";
  return "BAD";
}

export class RuleHash {
  cell = AVOID_MIN_IN;
  buckets = new Map<string, number[]>();
  plants: RulePlant[] = [];
  keys: string[] = [];
  nearCopy: number[] = [];
  nearN = 0;

  rebuild(next: RulePlant[]): void {
    this.plants = [...next];
    this.buckets.clear();
    let largest = AVOID_MIN_IN;
    for (const p of this.plants) largest = Math.max(largest, avoidR(p));
    this.cell = Math.max(8, largest);
    this.keys = [];
    this.plants.forEach((p, i) => {
      const key = cellKey(p.x, p.y, this.cell);
      this.keys[i] = key;
      const bucket = this.buckets.get(key) ?? [];
      bucket.push(i);
      this.buckets.set(key, bucket);
    });
  }

  relocate(index: number): void {
    if (index < 0 || index >= this.plants.length) return;
    const p = this.plants[index];
    const next = cellKey(p.x, p.y, this.cell);
    const old = this.keys[index];
    if (old === next) return;
    const oldBucket = this.buckets.get(old);
    if (oldBucket) this.buckets.set(old, oldBucket.filter((k) => k !== index));
    const bucket = this.buckets.get(next) ?? [];
    bucket.push(index);
    this.buckets.set(next, bucket);
    this.keys[index] = next;
  }

  neighbors(index: number): void {
    this.nearCopy = [];
    if (index < 0 || index >= this.plants.length) {
      this.nearN = 0;
      return;
    }
    const p = this.plants[index];
    const cx = Math.floor(p.x / this.cell);
    const cy = Math.floor(p.y / this.cell);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        const bucket = this.buckets.get(`${cx + dx},${cy + dy}`);
        if (!bucket) continue;
        for (const j of bucket) if (j !== index) this.nearCopy.push(j);
      }
    }
    this.nearN = this.nearCopy.length;
  }
}

export function fullRecheck(plants: RulePlant[], shape: BedShape | null, scaled: boolean): RuleResult {
  const hash = new RuleHash();
  hash.rebuild(plants);
  const out = emptyRuleResult();
  if (!scaled) return out;
  for (let i = 0; i < plants.length; i += 1) checkOne(hash, i, shape, out, true);
  tally(out);
  return out;
}

export function recheckMoved(hash: RuleHash, movedIndex: number, shape: BedShape | null, scaled: boolean): RuleResult {
  const out = emptyRuleResult();
  recheckInto(hash, movedIndex, shape, scaled, out);
  return out;
}

export function recheckInto(hash: RuleHash, movedIndex: number, shape: BedShape | null, scaled: boolean, out: RuleResult): void {
  if (!scaled || movedIndex < 0 || movedIndex >= hash.plants.length) return;
  checkOne(hash, movedIndex, shape, out, false);
  tally(out);
}

export function recheckMany(hash: RuleHash, moved: number[], shape: BedShape | null, scaled: boolean): RuleResult {
  const out = emptyRuleResult();
  if (!scaled) return out;
  for (const index of moved) if (index >= 0 && index < hash.plants.length) checkOne(hash, index, shape, out, true);
  tally(out);
  return out;
}

export function glowFor(result: RuleResult, plantId: string): RuleGlow {
  return result.glows.get(plantId) ?? { error: false, success: false };
}

export function ruleSummary(result: RuleResult): string {
  if (result.warnCount <= 0) return "No spacing warnings";
  return `${result.warnCount} warning${result.warnCount === 1 ? "" : "s"}`;
}

function checkOne(hash: RuleHash, index: number, shape: BedShape | null, out: RuleResult, uniquePairs: boolean): void {
  const a = hash.plants[index];
  const glow = glowOf(out, a.id);
  if (shape && shape.edgeRule === EDGE_BLOCK && ringCrossesEdge(shape, a.x, a.y, a.spacingR)) {
    out.issues.push({ kind: "EDGE", aId: a.id, bId: "", aName: a.name, bName: "", ratio: 1, message: `${a.name} over the edge` });
    glow.error = true;
  }
  hash.neighbors(index);
  for (let n = 0; n < hash.nearN; n += 1) {
    const j = hash.nearCopy[n];
    const b = hash.plants[j];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const need = a.spacingR + b.spacingR;
    const band = crowd(d, need);
    const reportPair = !uniquePairs || index < j;
    if (band === "WARN" || band === "BAD" || band === "LIGHT") {
      if (reportPair) {
        const ratio = need <= 0 ? 1 : d / need;
        out.issues.push({
          kind: "CROWD",
          aId: a.id,
          bId: b.id,
          aName: a.name,
          bName: b.name,
          ratio,
          message: crowdMessage(a, b, ratio),
        });
      }
      if (band === "WARN" || band === "BAD") {
        glow.error = true;
        glowOf(out, b.id).error = true;
      }
    }
    const avoid = Math.max(avoidR(a), avoidR(b));
    if (d <= avoid && avoids(a, b)) {
      if (reportPair) {
        out.issues.push({
          kind: "AVOID",
          aId: a.id,
          bId: b.id,
          aName: a.name,
          bName: b.name,
          ratio: 1,
          message: `${a.name} and ${b.name}: keep apart`,
        });
      }
      glow.error = true;
      glowOf(out, b.id).error = true;
    } else if (d <= avoid && companions(a, b)) {
      if (reportPair) {
        out.issues.push({
          kind: "COMPANION",
          aId: a.id,
          bId: b.id,
          aName: a.name,
          bName: b.name,
          ratio: 1,
          message: `${a.name} likes ${b.name}`,
        });
      }
      if (!glow.error) glow.success = true;
      const bg = glowOf(out, b.id);
      if (!bg.error) bg.success = true;
    }
  }
  if (glow.error) glow.success = false;
}

function crowdMessage(a: RulePlant, b: RulePlant, ratio: number): string {
  const pct = Math.round(ratio * 100);
  if (a.name.toLowerCase() === b.name.toLowerCase()) return `${a.name} crowded (${pct}%)`;
  return `${a.name} and ${b.name} crowded (${pct}%)`;
}

function avoids(a: RulePlant, b: RulePlant): boolean {
  return hits(a.avoidKeys, b) || hits(b.avoidKeys, a);
}

function companions(a: RulePlant, b: RulePlant): boolean {
  return hits(a.companionKeys, b) || hits(b.companionKeys, a);
}

function hits(keys: string[], other: RulePlant): boolean {
  for (const key of keys) {
    if (!key) continue;
    if (key === other.starterId || key === other.typeId || key.toLowerCase() === other.commonName.toLowerCase() || key.toLowerCase() === other.name.toLowerCase()) {
      return true;
    }
  }
  return false;
}

function glowOf(out: RuleResult, id: string): RuleGlow {
  let g = out.glows.get(id);
  if (!g) {
    g = { error: false, success: false };
    out.glows.set(id, g);
  }
  return g;
}

function tally(out: RuleResult): void {
  out.avoidCount = 0;
  out.crowdCount = 0;
  out.edgeCount = 0;
  for (const issue of out.issues) {
    if (issue.kind === "AVOID") out.avoidCount += 1;
    else if (issue.kind === "CROWD") out.crowdCount += 1;
    else if (issue.kind === "EDGE") out.edgeCount += 1;
  }
  out.warnCount = out.avoidCount + out.crowdCount + out.edgeCount;
}

function cellKey(x: number, y: number, cell: number): string {
  return `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
}
