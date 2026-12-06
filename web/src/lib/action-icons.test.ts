import assert from "node:assert/strict";
import test from "node:test";
import { hasActionIcon } from "../components/FarmIcon";
import { ACTION_ICON_KEYS, defaultKey, harvestDefault, kindLabel } from "./action-icons";

test("every ActionIcons key has its own glyph", () => {
  const missing = ACTION_ICON_KEYS.filter((key) => !hasActionIcon(key));
  assert.deepEqual(missing, []);
  assert.equal(defaultKey("bath"), "bath");
  assert.equal(defaultKey("stall clean"), "pitchfork");
  assert.equal(defaultKey("play"), "tennis_ball");
  assert.equal(defaultKey("litter"), "litter_box");
  assert.equal(defaultKey("nail"), "nail_clipper");
  assert.equal(defaultKey("harvest"), "harvest_basket");
  assert.equal(defaultKey("vet"), "stethoscope");
  assert.equal(defaultKey("vaccination"), "syringe");
  assert.equal(defaultKey("birthday"), "birthday");
  assert.equal(defaultKey("water change"), "tank_water_bucket");
  assert.equal(harvestDefault("eggs"), "eggs_three");
  assert.equal(defaultKey("eggs"), "eggs_three");
  assert.equal(hasActionIcon("eggs_three"), true);
  assert.equal(kindLabel("feed"), "Feed");
  assert.equal(kindLabel("pest check"), "Pest check");
  assert.equal(hasActionIcon("scale"), true);
  assert.equal(hasActionIcon("weight"), true);
  assert.equal(hasActionIcon("health"), true);
});
