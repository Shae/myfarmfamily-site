import assert from "node:assert/strict";
import test from "node:test";
import {
  applyCheck,
  breedingWatching,
  canClose,
  candidates,
  daysPregnant,
  defaultRecheck,
  dueMid,
  gestation,
  progress,
  restoreRowState,
  returnToHeat,
  rowStateDiffers,
  rowStateOf,
  ultrasoundWindows,
  type BreedingLike,
} from "./stork-watch";

function row(id: string, bred: string, dueStart: string, dueEnd: string, gest: number): BreedingLike {
  return {
    id,
    female_pet_id: "7",
    bred_start: bred,
    due_start: dueStart,
    due_end: dueEnd,
    gestation_days: gest,
    status: "possible",
  };
}

test("progress counts day stage and countdown", () => {
  const b = row("a", "2026-01-01", "2026-05-26", "2026-06-05", 150);
  const p = progress(b, "2026-03-16");
  assert.equal(p.day, 74);
  assert.equal(p.total, 150);
  assert.equal(p.stage, "mid");
  assert.equal(p.pill, "possible");
  assert.equal(p.due, "2026-05-31");
  assert.equal(p.toGo, 76);
  assert.equal(p.percent, 49);
  assert.equal(p.total > 0, true);
});

test("stages move through due soon and overdue", () => {
  const b = row("a", "2026-01-01", "2026-05-26", "2026-06-05", 150);
  b.status = "confirmed";
  assert.equal(progress(b, "2026-01-20").stage, "early");
  assert.equal(progress(b, "2026-01-20").pill, "expecting");
  assert.equal(progress(b, "2026-04-20").stage, "late");
  assert.equal(progress(b, "2026-05-20").stage, "due_soon");
  assert.equal(progress(b, "2026-05-20").pill, "due_soon");
  assert.equal(progress(b, "2026-06-08").stage, "overdue");
  assert.ok(progress(b, "2026-06-08").toGo < 0);
});

test("delivered and open pills", () => {
  const b = row("a", "2026-01-01", "2026-05-26", "2026-06-05", 150);
  b.status = "delivered";
  assert.equal(progress(b, "2026-06-01").pill, "delivered");
  assert.equal(canClose(b), true);
  assert.equal(breedingWatching(b), true);
  b.closed_on = "2026-06-10";
  assert.equal(canClose(b), false);
  assert.equal(breedingWatching(b), false);
  const lost = row("b", "2026-01-01", "", "", 0);
  lost.status = "lost";
  assert.equal(progress(lost, "2026-02-01").pill, "open");
  assert.equal(breedingWatching(lost), false);
});

test("unknown gestation still counts days", () => {
  const b = row("a", "2026-01-01", "", "", 0);
  const p = progress(b, "2026-01-11");
  assert.equal(p.total > 0, false);
  assert.equal(p.day, 10);
  assert.equal(p.stage, "unknown");
});

test("due mid and gestation fallback", () => {
  const b = row("a", "2026-01-01", "2026-03-01", "2026-03-11", 0);
  assert.equal(dueMid(b), "2026-03-06");
  assert.equal(gestation(b), 64);
  b.due_end = "";
  assert.equal(dueMid(b), "2026-03-01");
});

test("return to heat and ultrasound by type", () => {
  assert.deepEqual(returnToHeat({ type: "Cattle" }), [18, 24]);
  assert.deepEqual(returnToHeat({ type: "Sheep" }), [14, 20]);
  assert.equal(returnToHeat({ type: "Dog" }), null);
  assert.equal(ultrasoundWindows({ type: "Cattle" }).length, 1);
  assert.equal(ultrasoundWindows({ type: "Cattle" })[0].from, 30);
  assert.equal(ultrasoundWindows({ type: "Horse" }).length, 3);
});

test("candidates find the cleanup bull breeding", () => {
  const ai = row("ai", "2026-01-01", "2026-10-08", "2026-10-18", 283);
  ai.method = "ai";
  const bull = row("bull", "2026-01-22", "2026-10-29", "2026-11-08", 283);
  const old = row("old", "2024-01-01", "", "", 283);
  const notTaken = row("nt", "2026-01-10", "", "", 283);
  notTaken.took = "no";
  const other = row("other", "2026-01-05", "", "", 283);
  other.female_pet_id = "99";
  const found = candidates(bull, [bull, ai, old, notTaken, other]);
  assert.equal(found.length, 2);
  assert.equal(found[0].id, "ai");
  assert.equal(found[1].id, "bull");
});

test("candidates of an ended hub are only itself", () => {
  const hub = row("a", "2026-01-01", "", "", 283);
  hub.status = "delivered";
  const next = row("b", "2026-02-01", "", "", 283);
  assert.equal(candidates(hub, [hub, next]).length, 1);
});

test("pregnant check confirms the single breeding", () => {
  const b = row("a", "2026-01-01", "", "", 150);
  const changed = applyCheck({ result: "pregnant", checked_on: "2026-02-10", count_seen: 2 }, [b]);
  assert.equal(changed.length, 1);
  assert.equal(b.status, "confirmed");
  assert.equal(b.confirmed_on, "2026-02-10");
  assert.equal(b.expected_count, 2);
  assert.equal(b.took ?? "", "");
  assert.equal(b.pregnancy_group_id ?? "", "");
});

test("pregnant check picks which breeding took", () => {
  const ai = row("ai", "2026-01-01", "", "", 283);
  const bull = row("bull", "2026-01-22", "", "", 283);
  const changed = applyCheck({ result: "pregnant", checked_on: "2026-03-01", took_breeding_id: "bull" }, [ai, bull]);
  assert.equal(changed.length, 2);
  assert.equal(bull.status, "confirmed");
  assert.equal(bull.took, "yes");
  assert.equal(ai.status, "lost");
  assert.equal(ai.took, "no");
  assert.equal(ai.outcome_date, "2026-03-01");
  assert.equal(ai.pregnancy_group_id, "ai");
  assert.equal(bull.pregnancy_group_id, "ai");
  assert.equal(breedingWatching(bull), true);
  assert.equal(breedingWatching(ai), false);
});

test("pregnant without a pick keeps both windows", () => {
  const ai = row("ai", "2026-01-01", "", "", 283);
  const bull = row("bull", "2026-01-22", "", "", 283);
  assert.equal(applyCheck({ result: "pregnant" }, [ai, bull]).length, 0);
  assert.equal(ai.status, "possible");
  assert.equal(bull.status, "possible");
});

test("open check ends every candidate and recheck changes nothing", () => {
  const ai = row("ai", "2026-01-01", "", "", 283);
  const bull = row("bull", "2026-01-22", "", "", 283);
  assert.equal(applyCheck({ result: "recheck" }, [ai, bull]).length, 0);
  assert.equal(applyCheck({ result: "open", checked_on: "2026-03-01" }, [ai, bull]).length, 2);
  assert.equal(ai.status, "lost");
  assert.equal(bull.status, "lost");
  assert.equal(bull.outcome_date, "2026-03-01");
});

test("days pregnant and default recheck", () => {
  const b = row("a", "2026-01-01", "", "", 150);
  assert.equal(daysPregnant(b, "2026-02-01"), 31);
  assert.equal(daysPregnant(row("b", "", "", "", 0), "2026-02-01"), 0);
  assert.equal(defaultRecheck("2026-02-01"), "2026-02-15");
});

test("row state restores what a check changed", () => {
  const b: BreedingLike = { id: "a", status: "possible" };
  const before = rowStateOf(b);
  applyCheck({ result: "pregnant", checked_on: "2026-11-01", count_seen: 3 }, [b]);
  assert.equal(b.status, "confirmed");
  assert.equal(rowStateDiffers(before, b), true);
  restoreRowState(before, b);
  assert.equal(b.status, "possible");
  assert.equal(b.confirmed_on, "");
  assert.equal(b.expected_count, 0);
  assert.equal(rowStateDiffers(before, b), false);
});
