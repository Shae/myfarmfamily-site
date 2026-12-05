import assert from "node:assert/strict";
import test from "node:test";
import { cardColumn, defaultLayout, moveCard, stackCards, visibleCards } from "./layout";

test("cards stay in their own column when one moves", () => {
  assert.equal(cardColumn("today"), 0);
  assert.equal(cardColumn("today_logs"), 1);
  const visible = visibleCards(defaultLayout());
  const [left, right] = stackCards(visible);
  assert.deepEqual(left, ["today", "random_fact", "stalls", "money", "account"]);
  assert.deepEqual(right, ["today_logs", "alerts", "garden", "locations", "supplies_summary"]);
  const moved = moveCard(defaultLayout(), "today", 1);
  assert.equal(moved.order[0], "random_fact");
  assert.equal(moved.order[moved.order.indexOf("today_logs")], "today_logs");
  assert.equal(stackCards(visibleCards(moved))[0][0], "random_fact");
  assert.deepEqual(stackCards(visibleCards(moved))[1], right);
});
