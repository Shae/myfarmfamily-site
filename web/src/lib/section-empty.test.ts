import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { galleryEmptyLine, photoViewerCount, transferEmptyLine } from "./section-empty";

test("gallery empty lines match the app, and My shared has none", () => {
  assert.equal(galleryEmptyLine("mine"), "No photos yet.");
  assert.equal(galleryEmptyLine("with"), "No one has shared a gallery with you yet.");
  assert.equal(galleryEmptyLine("shared"), "");
});

test("transfer empty lines match the app", () => {
  assert.equal(transferEmptyLine("pending"), "No transfers waiting.");
  assert.equal(transferEmptyLine("history"), "No transfers yet.");
});

test("photo viewer count uses the app's unpluralized string", () => {
  assert.equal(photoViewerCount(0), "0 photo viewers");
  assert.equal(photoViewerCount(1), "1 photo viewers");
  assert.equal(photoViewerCount(4), "4 photo viewers");
  assert.equal(photoViewerCount(2.9), "2 photo viewers");
  assert.equal(photoViewerCount(-3), "0 photo viewers");
  assert.equal(photoViewerCount(Number.NaN), "0 photo viewers");
});

test("Access, Gallery, and Transfers render those lines", () => {
  const access = readFileSync(new URL("../components/KeysScreen.tsx", import.meta.url), "utf8");
  const people = readFileSync(new URL("../components/PeopleScreens.tsx", import.meta.url), "utf8");
  assert.match(access, /photoViewerCount\(viewers\.data\.count\)/);
  assert.match(access, /loadPhotoViewerCount/);
  assert.match(access, /FarmIcon name="gallery"/);
  assert.match(access, /\/app\/section\/gallery\/\?tab=shared/);
  assert.match(access, /People who can see only the photos you share\. No key needed\./);
  assert.match(people, /galleryEmptyLine\("mine"\)/);
  assert.match(people, /galleryEmptyLine\("with"\)/);
  assert.match(people, /galleryEmptyLine\("shared"\)/);
  assert.match(people, /transferEmptyLine\(tab\)/);
  assert.doesNotMatch(people, /text="No photos yet\."/);
  assert.doesNotMatch(people, /text="No one has shared a gallery with you yet\."/);
});
