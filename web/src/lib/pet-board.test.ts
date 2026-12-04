import assert from "node:assert/strict";
import test from "node:test";
import { secondCareButton, starterTiles, templateForKind } from "./pet-board";

test("a goat's starter board matches the app order", () => {
  assert.equal(templateForKind("Goat"), "goat");
  assert.equal(secondCareButton("goat"), "Water");
  const tiles = starterTiles({
    kind: "goat",
    owner: "",
    weight: "68 lb",
    meds: 0,
    notes: 0,
    noteLine: "",
    facts: "Hay, browse, and a measured grain ration.",
    todayDone: 0,
    todayTotal: 1,
  });
  assert.deepEqual(
    tiles.map((tile) => tile.title),
    ["Today", "Action buttons", "Id tag", "Owned by", "Tags", "Meds", "Weight", "Notes", "Care facts"],
  );
  assert.equal(tiles[0]?.value, "0 of 1");
  assert.equal(tiles[1]?.value, "Feed · Water");
  assert.equal(tiles[3]?.value, "You");
  assert.equal(tiles.at(-1)?.wide, true);
});

test("a dog gets the squeak toy and a walk button", () => {
  const tiles = starterTiles({
    kind: "Border collie dog",
    owner: "Shae",
    weight: "",
    meds: 2,
    notes: 1,
    noteLine: "Likes the creek",
    facts: "",
    todayDone: 0,
    todayTotal: 0,
  });
  assert.equal(tiles[1]?.value, "Feed · Walk");
  assert.equal(tiles[2]?.title, "Squeak toy");
  assert.equal(tiles[2]?.wide, true);
  assert.equal(tiles[3]?.value, "Shae");
  assert.equal(tiles.find((tile) => tile.id === "meds")?.value, "2");
});

test("a fish skips the weight tile", () => {
  const tiles = starterTiles({
    kind: "goldfish",
    owner: "",
    weight: "1 oz",
    meds: 0,
    notes: 0,
    noteLine: "",
    facts: "",
    todayDone: 0,
    todayTotal: 0,
  });
  assert.equal(tiles.some((tile) => tile.id === "weight"), false);
  assert.equal(tiles[1]?.value, "Feed · Water test");
  assert.equal(tiles[2]?.title, "Tank water");
});
