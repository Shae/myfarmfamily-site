import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(new URL("../components/ConfirmDelete.tsx", import.meta.url), "utf8");

test("the shared delete confirm uses an outlined danger Delete and a Cancel that only closes", () => {
  assert.match(component, /className="btn danger"/);
  assert.match(component, /action = "Delete"/);
  assert.match(component, /\{action\}/);
  assert.match(component, /className="btn ghost"[\s\S]*onClick=\{onClose\}[\s\S]*>\s*Cancel\s*</);
  assert.equal(/className="btn"/.test(component), false);
});

test("messages, contacts, money, and calendar deletes go through ConfirmDelete", () => {
  const files = ["PeopleScreens.tsx", "MoneyScreen.tsx", "MoneyForms.tsx", "CalendarView.tsx"];
  for (const file of files) {
    const source = readFileSync(new URL(`../components/${file}`, import.meta.url), "utf8");
    assert.match(source, /ConfirmDelete/, file);
  }
  const people = readFileSync(new URL("../components/PeopleScreens.tsx", import.meta.url), "utf8");
  const moneyScreen = readFileSync(new URL("../components/MoneyScreen.tsx", import.meta.url), "utf8");
  const moneyForms = readFileSync(new URL("../components/MoneyForms.tsx", import.meta.url), "utf8");
  const money = `${moneyScreen}\n${moneyForms}`;
  const calendar = readFileSync(new URL("../components/CalendarView.tsx", import.meta.url), "utf8");
  assert.equal((people.match(/<ConfirmDelete/g) ?? []).length >= 2, true);
  assert.equal((moneyScreen.match(/<ConfirmDelete/g) ?? []).length >= 1, true);
  assert.equal((moneyForms.match(/<ConfirmDelete/g) ?? []).length >= 2, true);
  assert.match(calendar, /title="Delete event"/);
  assert.match(people, /Delete this message\?/);
  assert.match(people, /title="Delete contact"/);
  assert.match(moneyForms, /Delete this cost\?/);
  assert.match(money, /Delete this sale\?/);
});
