import assert from "node:assert/strict";
import test from "node:test";
import { postDueIfNeeded, recurringPostedKey } from "./recurring-post";

test("posting due recurring costs runs once and skips the same local day", async () => {
  const store = new Map<string, string>();
  const key = recurringPostedKey("account-1");
  let calls = 0;
  const first = await postDueIfNeeded({
    userId: "account-1",
    online: true,
    today: "2026-12-06",
    stored: store.get(key) ?? null,
    post: async () => {
      calls += 1;
      return true;
    },
    save: (day) => store.set(key, day),
  });
  const second = await postDueIfNeeded({
    userId: "account-1",
    online: true,
    today: "2026-12-06",
    stored: store.get(key) ?? null,
    post: async () => {
      calls += 1;
      return true;
    },
    save: (day) => store.set(key, day),
  });
  assert.equal(first, "posted");
  assert.equal(second, "skipped");
  assert.equal(calls, 1);
  assert.equal(store.get(key), "2026-12-06");
  assert.equal(key, "mff.recurring.posted.account-1");
});

test("the next local day posts again", async () => {
  const store = new Map<string, string>([["mff.recurring.posted.account-1", "2026-12-06"]]);
  let calls = 0;
  const result = await postDueIfNeeded({
    userId: "account-1",
    online: true,
    today: "2026-12-07",
    stored: store.get("mff.recurring.posted.account-1") ?? null,
    post: async () => {
      calls += 1;
      return true;
    },
    save: (day) => store.set("mff.recurring.posted.account-1", day),
  });
  assert.equal(result, "posted");
  assert.equal(calls, 1);
  assert.equal(store.get("mff.recurring.posted.account-1"), "2026-12-07");
});

test("a failed post leaves the day unset so the next open can retry", async () => {
  const store = new Map<string, string>();
  const failed = await postDueIfNeeded({
    userId: "account-1",
    online: true,
    today: "2026-12-06",
    stored: null,
    post: async () => false,
    save: (day) => store.set("day", day),
  });
  const thrown = await postDueIfNeeded({
    userId: "account-1",
    online: true,
    today: "2026-12-06",
    stored: null,
    post: async () => {
      throw new Error("offline");
    },
    save: (day) => store.set("day", day),
    debug: () => undefined,
  });
  assert.equal(failed, "failed");
  assert.equal(thrown, "failed");
  assert.equal(store.size, 0);
});

test("offline and signed-out opens do not post", async () => {
  let calls = 0;
  const post = async () => {
    calls += 1;
    return true;
  };
  assert.equal(await postDueIfNeeded({ userId: "account-1", online: false, today: "2026-12-06", stored: null, post, save: () => undefined }), "skipped");
  assert.equal(await postDueIfNeeded({ userId: "", online: true, today: "2026-12-06", stored: null, post, save: () => undefined }), "skipped");
  assert.equal(calls, 0);
});
