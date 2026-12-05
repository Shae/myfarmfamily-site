import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { contactLink } from "./contact-list";
import { writeAddresses, writeChannels } from "./contact-channels";

/** Live public.contacts columns. import_* is allowed as a prefix. connect_status is not a column. */
const CONTACT_COLUMNS = new Set([
  "id",
  "user_id",
  "name",
  "type",
  "relation",
  "account_number",
  "phone",
  "email",
  "address",
  "company",
  "doc_name",
  "notes",
  "photo_path",
  "card_photo_path",
  "geo_lat",
  "geo_lng",
  "linked_user_id",
  "created_at",
  "updated_at",
  "first_name",
  "last_name",
  "middle_name",
  "name_prefix",
  "name_suffix",
  "nickname",
  "job_title",
  "department",
  "phones",
  "emails",
  "addresses",
  "websites",
  "birthday",
]);

test("every contacts select uses only live columns", () => {
  const root = new URL("../", import.meta.url);
  const misses: string[] = [];
  for (const file of walk(root.pathname)) {
    const source = readFileSync(file, "utf8");
    const patterns = [/read\(\s*"contacts"\s*,\s*"([^"]+)"/g, /\.from\(\s*["']contacts["']\s*\)[\s\S]{0,240}?\.select\(\s*["']([^"']+)["']/g];
    for (const pattern of patterns) {
      for (const match of source.matchAll(pattern)) {
        const columns = match[1].split(",").map((column) => column.trim()).filter(Boolean);
        if (columns.includes("*")) misses.push(`${file}: *`);
        for (const column of columns) {
          const name = column.split(".").pop() ?? column;
          if (!CONTACT_COLUMNS.has(name) && !name.startsWith("import_")) misses.push(`${file}: ${name}`);
        }
      }
    }
  }
  assert.deepEqual(misses, []);
});

test("a linked account is connected, and a pending request for that account stays pending", () => {
  assert.equal(contactLink("", []), "");
  assert.equal(contactLink("friend", []), "connected");
  assert.equal(contactLink("friend", [{ fromUser: "me", toUser: "friend", status: "pending" }]), "pending");
  assert.equal(contactLink("friend", [{ fromUser: "me", toUser: "friend", status: "accepted" }]), "connected");
});

test("phones and addresses match ContactChannels shapes", () => {
  assert.deepEqual(writeChannels([{ label: "cell", value: "555" }]), [{ label: "mobile", value: "555" }]);
  const address = writeAddresses([{ label: "home", street: "1 Barn Rd", street2: "", city: "Town", region: "OR", postal: "97000", country: "" }])[0];
  assert.equal(address.label, "home");
  assert.equal(address.street, "1 Barn Rd");
  assert.equal(address.formatted, "1 Barn Rd, Town, OR 97000");
});

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(path));
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) out.push(path);
  }
  return out;
}
