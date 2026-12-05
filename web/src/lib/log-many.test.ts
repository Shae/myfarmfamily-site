import assert from "node:assert/strict";
import test from "node:test";
import { bulkCapMessage, bulkReason, bulkReasonLabel } from "./log-many";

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
