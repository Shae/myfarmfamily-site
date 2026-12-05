import assert from "node:assert/strict";
import test from "node:test";
import { hasActionIcon } from "../components/FarmIcon";
import { BULK_ACTIONS, bulkActionIcon, bulkCapMessage, bulkReason, bulkReasonLabel } from "./log-many";

test("bulk reasons and caps match the app copy", () => {
  assert.equal(bulkReason({ deceased: true, archived: false }, true), "gone");
  assert.equal(bulkReason({ deceased: false, archived: true }, true), "archived");
  assert.equal(bulkReason({ deceased: false, archived: false }, false), "view");
  assert.equal(bulkReason({ deceased: false, archived: false }, true), null);
  assert.equal(bulkReasonLabel("gone"), "No longer with you");
  assert.equal(bulkCapMessage(501, 1), "Choose 500 animals or fewer.");
  assert.equal(bulkCapMessage(10, 11), "Choose 10 actions or fewer.");
  assert.equal(bulkCapMessage(200, 8), "This would write more than 1,500 logs. Uncheck some animals or actions.");
  assert.equal(bulkCapMessage(2, 2), "");
});

test("each log-for-many action maps to its own care icon", () => {
  const expected: Record<string, string> = {
    walk: "dog_walk",
    feed: "food_bowl",
    water: "water_bowl",
    clean: "broom",
    check: "clipboard",
    med: "pill_bottle",
    note: "clipboard",
    brush: "brush",
    treat: "bone",
    exercise: "kettlebell",
  };
  const icons = BULK_ACTIONS.map((action) => bulkActionIcon(action.kind));
  assert.deepEqual(
    BULK_ACTIONS.map((action) => [action.kind, bulkActionIcon(action.kind)]),
    Object.entries(expected),
  );
  const fresh = ["note", "brush", "treat", "exercise"].map((kind) => bulkActionIcon(kind));
  assert.equal(new Set(fresh).size, fresh.length);
  for (const icon of icons) {
    assert.notEqual(icon, "calendar");
    assert.equal(hasActionIcon(icon), true);
  }
  const counts = new Map<string, number>();
  for (const icon of icons) counts.set(icon, (counts.get(icon) ?? 0) + 1);
  assert.deepEqual(
    [...counts.entries()].filter(([, count]) => count > 1),
    [["clipboard", 2]],
  );
});
