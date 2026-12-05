import assert from "node:assert/strict";
import test from "node:test";
import { breedingCardRow, breedingCardRows } from "./farm-records";

const today = new Date(2025, 11, 4);

test("breeding card lines match the app", () => {
  assert.equal(
    breedingCardRow({ status: "confirmed", female_name: "Daisy", due_start: "2026-02-12", due_end: "2026-02-19" }, today)?.line,
    "Due Feb 12 · 70d",
  );
  assert.equal(
    breedingCardRow({ status: "confirmed", due_start: "2025-12-04", due_end: "2025-12-11" }, today)?.line,
    "Due Dec 4 · now",
  );
  assert.equal(breedingCardRow({ status: "confirmed" }, today)?.line, "Due date not set");
  assert.equal(
    breedingCardRow({ status: "delivered", outcome_date: "2025-11-20" }, today)?.line,
    "Delivered Nov 20 · close when ready",
  );
  assert.equal(breedingCardRow({ status: "delivered" }, today)?.line, "Delivered");
  assert.equal(
    breedingCardRow({ status: "possible", bred_start: "2025-11-01" }, today)?.line,
    "Unconfirmed · bred Nov 1",
  );
  assert.equal(breedingCardRow({ status: "possible" }, today)?.line, "Unconfirmed");
});

test("overdue is measured from due_end, and closed or failed rows stay off", () => {
  const late = breedingCardRow(
    { status: "confirmed", due_start: "2025-11-01", due_end: "2025-11-20" },
    today,
  );
  assert.equal(late?.kind, "overdue");
  assert.equal(late?.line, "Overdue 14d");
  assert.equal(late?.days, 14);
  assert.equal(breedingCardRow({ status: "lost", due_start: "2025-11-01", due_end: "2025-11-20" }, today), null);
  assert.equal(breedingCardRow({ status: "delivered", closed_on: "2025-11-21", outcome_date: "2025-11-20" }, today), null);
  assert.equal(breedingCardRow({ status: "confirmed", took: "no", due_start: "2026-02-12" }, today), null);
  assert.equal(breedingCardRow({ status: "possible", deleted_at: "2025-12-01" }, today), null);
});

test("breeding rows sort overdue first, then the app kind order, dates ascending", () => {
  const rows = breedingCardRows(
    [
      { id: "late-soon", female_name: "Soon", status: "confirmed", due_start: "2025-11-20", due_end: "2025-12-01" },
      { id: "late-long", female_name: "Long", status: "confirmed", due_start: "2025-10-01", due_end: "2025-11-01" },
      { id: "due-later", female_name: "Later", status: "confirmed", due_start: "2026-03-01", due_end: "2026-03-08" },
      { id: "due-sooner", female_name: "Sooner", status: "confirmed", due_start: "2026-01-02", due_end: "2026-01-09" },
      { id: "bred", female_name: "Bred", status: "possible", bred_start: "2025-11-02" },
      { id: "born", female_name: "Born", status: "delivered", outcome_date: "2025-11-30" },
    ],
    today,
  );
  assert.deepEqual(
    rows.map((row) => row.id),
    ["late-long", "late-soon", "due-sooner", "due-later", "bred", "born"],
  );
});
