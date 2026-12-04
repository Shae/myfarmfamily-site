import assert from "node:assert/strict";
import test from "node:test";
import { createDocBody } from "./pet-docs";

test("a document create body matches the phone's pet-docs call", () => {
  const body = createDocBody({
    petId: "11111111-1111-4111-8111-111111111111",
    name: " Coggins ",
    docType: "coggins",
    mime: "application/pdf",
    size: 1200,
  });
  assert.equal("error" in body, false);
  if ("error" in body) return;
  assert.equal(body.action, "create");
  assert.equal(body.name, "Coggins");
  assert.equal(body.doc_type, "coggins");
  assert.equal(body.mime_type, "application/pdf");
  assert.equal(body.size_bytes, 1200);
  assert.equal(body.page_count, 1);
  assert.equal(body.with_thumb, false);
  assert.equal(body.is_private, false);
  assert.equal("error" in createDocBody({ petId: "p", name: "x", docType: "note", mime: "text/plain", size: 10 }), true);
});
