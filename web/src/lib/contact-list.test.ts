import assert from "node:assert/strict";
import test from "node:test";
import { contactList, contactMeta } from "./contact-list";

const rows = [
  { id: "kim", name: "Dr. Kim", meta: "Vet", favorite: false, type: "", search: "dr. kim valley vet" },
  { id: "ada", name: "Ada", meta: "Family", favorite: true, type: "family", search: "ada" },
];

test("favorites sit under a Favorites header, then the rest", () => {
  const items = contactList(rows, "", "all");
  assert.deepEqual(
    items.map((item) => (item.kind === "header" ? item.title : item.item.name)),
    ["Favorites", "Ada", "Dr. Kim"],
  );
});

test("a type filter and a search both narrow the list", () => {
  assert.equal(contactList(rows, "", "family").length, 2);
  assert.equal(contactList(rows, "valley", "all").filter((item) => item.kind === "row").length, 1);
  assert.equal(contactMeta({ type: "", relation: "vet", pending: false }), "Vet");
  assert.equal(contactMeta({ type: "Clinic", relation: "vet", pending: true }), "Pending");
});
