import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { animalBucket, filterAnimals } from "./animals";
import { parseDeepLink } from "./deeplink";
import { webBlockReason } from "./gates";
import { buildCareLogRow, careLogsEnabled } from "./care-log";
import { amazonUrl, calendarToIcs, googleCalendarUrl, icsEscape } from "./ics";
import { isPhoneSized } from "./phone";
import { occurrences, repeatLabel } from "./recurrence";
import { parseRrule } from "./rrule";
import { READ_RPCS } from "./supabase";
import { buildDashboard, careCheckRows, dialCenterText, emptyStallFaces, formatBytes, gardenCells, signedMoney, stallTypeCells, visibleDashboardCards } from "./dashboard";
import { TYPE_GLYPHS } from "../components/type-glyphs";
import { animalGlyph, factGlyph, plantGlyph } from "./type-icons";
import { COPY, suppliesLow } from "./dashboard-copy";
import { eventsDoneCount, openSeatCounts, planIsMine, todayDials, type DialPlan } from "./today-board";
import { motionFromProbe, SENSOR_FEATURES } from "./motion";
import { chooseTheme, themeById, THEMES } from "./theme";
import { parseLayout, visibleCards } from "./layout";
import { parseEventsRing, parseUserPrefs } from "./prefs";
import { tokensFromSeeds } from "./theme/seeds";
import { parsePlanCatalog, planTable, priceLabel, type PlanRow } from "./plan-catalog";

const utc = "UTC";

/** AnimalTypeIcons.BY_TYPE at 415d6522. */
const ANIMAL_TYPE_IDS = [
  "angelfish-marine", "aquatic-snail", "barb", "basslet-dottyback", "bee-ant-wasp", "beetle", "betta",
  "butterfly-moth", "butterflyfish", "caecilian", "canary", "cat", "catfish", "cattle", "cephalopod",
  "chicken", "chinchilla", "cichlid-african", "cichlid-american", "clownfish", "crab", "crayfish",
  "crocodilian", "crow-jay-magpie", "cyprinid-other", "damselfish", "danio-rasbora", "deer", "degu",
  "dog", "donkey", "duck", "ferret", "finch", "freshwater-shrimp", "frog-toad", "gerbil", "goat",
  "goby-blenny", "goldfish", "goose", "gourami", "grouse-ptarmigan", "guinea-pig", "guineafowl",
  "hamster", "hedgehog", "hermit-crab", "horse", "insect-feeder", "jellyfish-anemone-coral", "killifish",
  "koi", "land-snail", "livebearer", "lizard", "llama-camelid", "loach", "mantis-stick-insect", "mouse",
  "parrot", "partridge-francolin", "peafowl", "pheasant", "pig", "pigeon", "pigeon-dove", "poultry-other",
  "pufferfish", "quail", "rabbit", "rabbit-wild-hare", "rainbowfish", "rat", "ratite", "salamander-newt",
  "saltwater-shrimp", "sea-snail-nudibranch", "sea-star-urchin", "sheep", "snake", "softbill-songbird",
  "spider-other", "squirrel", "starling-myna", "sugar-glider", "swan", "tang", "tarantula", "tetra",
  "toucan-hornbill", "turkey", "turtle-tortoise", "water-buffalo", "wrasse",
];

test("assetlinks matches the live GitHub Pages file", () => {
  const live = readFileSync(new URL("../../../.well-known/assetlinks.json", import.meta.url));
  const web = readFileSync(new URL("../../public/.well-known/assetlinks.json", import.meta.url));
  assert.deepEqual(web, live);
  const headers = readFileSync(new URL("../../public/_headers", import.meta.url), "utf8");
  assert.match(headers, /\/\.well-known\/assetlinks\.json\n {2}Content-Type: application\/json/);
  const redirects = readFileSync(new URL("../../public/_redirects", import.meta.url), "utf8");
  const rules = redirects
    .split("\n")
    .filter((line) => line.trim() && !line.trim().startsWith("#"));
  assert.equal(rules.some((line) => /assetlinks/i.test(line)), false);
});

test("phase 1 RPC allowlist is read-only", () => {
  assert.deepEqual([...READ_RPCS], ["household_get", "plan_status", "family_powers", "keys_mine"]);
  assert.equal(READ_RPCS.includes("confirm_age_13plus" as never), false);
});

test("gates: age, kids, free, and cloud", () => {
  assert.equal(webBlockReason({ age_confirmed_at: null, is_child: false }, { cloud_sync: true }, { cloud_sync: true }), "age");
  assert.equal(
    webBlockReason({ age_confirmed_at: "2026-01-01", is_child: true }, { cloud_sync: true, can_manage: false }, { cloud_sync: true }),
    "kid",
  );
  assert.equal(
    webBlockReason({ age_confirmed_at: "2026-01-01", is_child: true }, { cloud_sync: true, can_manage: true }, { cloud_sync: true }),
    null,
  );
  assert.equal(
    webBlockReason({ age_confirmed_at: "2026-01-01", is_child: false }, { cloud_sync: false }, { cloud_sync: false }),
    "free",
  );
  assert.equal(
    webBlockReason({ age_confirmed_at: "2026-01-01", is_child: false }, { cloud_sync: true }, { cloud_sync: false }),
    null,
  );
  assert.equal(
    webBlockReason(
      { age_confirmed_at: "2026-01-01", is_child: true, is_staff: true },
      { cloud_sync: true, can_manage: false },
      { cloud_sync: true },
    ),
    null,
  );
  assert.equal(
    webBlockReason({ age_confirmed_at: "2026-01-01", is_child: false }, { cloud_sync: true }, { cloud_sync: true }),
    null,
  );
});

test("phone screen uses mobile data, a phone UA, or a narrow window", () => {
  assert.equal(isPhoneSized({ width: 1280, userAgent: "Mozilla/5.0", uaDataMobile: false }), false);
  assert.equal(isPhoneSized({ width: 390, userAgent: "Mozilla/5.0", uaDataMobile: false }), true);
  assert.equal(isPhoneSized({ width: 900, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", uaDataMobile: null }), true);
  assert.equal(isPhoneSized({ width: 844, userAgent: "Mozilla/5.0", uaDataMobile: true }), true);
});

test("animal buckets match the phone lists", () => {
  const rows = [
    { id: "a", name: "Ada", status: "active", archived: false, deceased: false, is_stub: false, server_purged_at: null, merged_into: null },
    { id: "b", name: "Bea", status: "active", archived: true, deceased: true, is_stub: false, server_purged_at: null, merged_into: null },
    { id: "c", name: "Cy", status: "removed", archived: true, deceased: false, is_stub: false, server_purged_at: null, merged_into: null, purge_at: 0, farm_id: "home" },
    { id: "d", name: "Dee", status: "transferred", archived: false, deceased: false, is_stub: false, server_purged_at: null, merged_into: null },
    { id: "e", name: "Gone", status: "active", archived: false, deceased: false, is_stub: false, server_purged_at: "2026-01-01", merged_into: null },
    { id: "f", name: "Fay", status: "removed", archived: true, is_stub: false, server_purged_at: null, merged_into: null, purge_at: 50, farm_id: "home" },
    { id: "g", name: "Gus", status: "active", archived: false, is_stub: true, server_purged_at: null, merged_into: null },
  ];
  assert.deepEqual(filterAnimals(rows, "active", "home").map((row) => row.id), ["a", "g"]);
  assert.deepEqual(filterAnimals(rows, "former", "home").map((row) => row.id), ["b"]);
  assert.deepEqual(filterAnimals(rows, "trash", "home").map((row) => row.id), ["f"]);
  assert.equal(animalBucket(rows[2], "home"), null);
  assert.equal(animalBucket(rows[3], "home"), null);
  assert.equal(animalBucket(rows[4], "home"), null);
  assert.equal(animalBucket(rows[5], "barn"), null);
});

test("deep links match the live 404 and the Android schemes", () => {
  assert.equal(parseDeepLink("/g/abc/")?.appUrl, "myfarmfamily://gift/abc");
  assert.equal(parseDeepLink("/t/abc")?.title, "Pet transfer");
  assert.equal(parseDeepLink("/i/abc")?.appUrl, "myfarmfamily://invite/abc");
  assert.equal(parseDeepLink("/p/pet-1")?.appUrl, "myfarmfamily://pet/pet-1");
  assert.equal(parseDeepLink("/notes/expiring")?.appUrl, "myfarmfamily://notes/expiring");
  assert.equal(parseDeepLink("/privacy"), null);
});

test("rrule subset and occurrences", () => {
  const parsed = parseRrule("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20260131T080000Z");
  assert.equal(parsed.repeat, "weekly");
  assert.equal(parsed.interval, 2);
  assert.equal(parsed.weekdays, 1 | 4);
  const daily = occurrences(
    { start: new Date("2026-01-01T08:00:00Z"), repeat: "daily", interval: 2, weekdays: 0, timeZone: utc },
    new Date("2026-01-01T00:00:00Z"),
    new Date("2026-01-06T00:00:00Z"),
    10,
  ).map((date) => date.toISOString());
  assert.deepEqual(daily, ["2026-01-01T08:00:00.000Z", "2026-01-03T08:00:00.000Z", "2026-01-05T08:00:00.000Z"]);
  const weekly = occurrences(
    { start: new Date("2026-01-05T08:00:00Z"), repeat: "weekly", interval: 1, weekdays: 1 | 4, timeZone: utc },
    new Date("2026-01-05T00:00:00Z"),
    new Date("2026-01-12T00:00:00Z"),
    10,
  ).map((date) => date.toISOString());
  assert.deepEqual(weekly, ["2026-01-05T08:00:00.000Z", "2026-01-07T08:00:00.000Z"]);
  const month = occurrences(
    { start: new Date("2026-01-31T08:00:00Z"), repeat: "monthly", interval: 1, weekdays: 0, timeZone: utc },
    new Date("2026-01-01T00:00:00Z"),
    new Date("2026-04-01T00:00:00Z"),
    10,
  ).map((date) => date.toISOString());
  assert.deepEqual(month, ["2026-01-31T08:00:00.000Z", "2026-02-28T08:00:00.000Z", "2026-03-31T08:00:00.000Z"]);
  assert.equal(repeatLabel({ repeat: "daily", interval: 1, weekdays: 0 }), "Every day");
  assert.match(repeatLabel({ repeat: "after", interval: 3, weekdays: 0, afterUnit: "day" }), /3 days after/);
});

test("ics escapes text and builds a google link", () => {
  const ics = calendarToIcs([
    {
      id: "one",
      title: "Hay, grain; note",
      summary: "Line\nTwo",
      startsAt: "2026-12-12T15:00:00Z",
      endsAt: "2026-12-12T16:00:00Z",
      location: "Barn",
    },
  ]);
  assert.match(ics, /SUMMARY:Hay\\, grain\\; note/);
  assert.match(ics, /DESCRIPTION:Line\\nTwo/);
  assert.match(ics, /DTSTART:20261212T150000Z/);
  const url = googleCalendarUrl({
    id: "day",
    title: "Market",
    startsAt: "2026-12-19",
    endsAt: "2026-12-19",
    allDay: true,
  });
  assert.match(url, /dates=20261219%2F20261220/);
  assert.equal(icsEscape("a,b"), "a\\,b");
});

test("care logs send with the signed-in session unless the flag is 0", () => {
  const previous = process.env.NEXT_PUBLIC_CARE_LOGS;
  delete process.env.NEXT_PUBLIC_CARE_LOGS;
  assert.equal(careLogsEnabled(), true);
  process.env.NEXT_PUBLIC_CARE_LOGS = "0";
  assert.equal(careLogsEnabled(), false);
  process.env.NEXT_PUBLIC_CARE_LOGS = "1";
  assert.equal(careLogsEnabled(), true);
  if (previous === undefined) delete process.env.NEXT_PUBLIC_CARE_LOGS;
  else process.env.NEXT_PUBLIC_CARE_LOGS = previous;
  const row = buildCareLogRow(
    {
      petId: "pet-1",
      kind: "feed",
      title: "Morning hay",
      planCloudId: "plan-1",
      action: "given",
      happenedAt: "2026-12-04T13:00:00.000Z",
      dueAt: "2026-12-04T12:00:00.000Z",
    },
    "11111111-1111-4111-8111-111111111111",
  );
  assert.equal(row.id, "11111111-1111-4111-8111-111111111111");
  assert.equal(row.pet_id, "pet-1");
  assert.equal(row.kind, "feed");
  assert.equal(row.body, "Morning hay");
  assert.deepEqual(row.data, { action: "given", plan_id: "plan-1", due_at: "2026-12-04T12:00:00.000Z" });
  assert.equal("user_id" in row, false);
});

test("themes come from the app catalog and unknown ids fall back to Jungle", () => {
  assert.equal(THEMES.length, 32);
  assert.equal(themeById("jungle").page, "#e2dccd");
  assert.equal(themeById("jungle").card, "#fbf8f0");
  assert.equal(themeById("jungle").bar, "#134636");
  assert.equal(themeById("dark").factSurface, "#3a311e");
  assert.equal(themeById("no-such-theme").id, "jungle");
  assert.equal(chooseTheme({ themeId: null }).id, "jungle");
  assert.equal(chooseTheme({ themeId: "harvest" }).id, "harvest");
  assert.equal(chooseTheme({ themeId: "custom:11111111-1111-4111-8111-111111111111" }).id, "custom:11111111-1111-4111-8111-111111111111");
});

test("dashboard cards follow the phone default, and dials use done / total", () => {
  const cards = visibleDashboardCards();
  assert.deepEqual(cards.slice(0, 5), ["today", "today_logs", "random_fact", "alerts", "stalls"]);
  assert.equal(cards.includes("harvest"), false);
  assert.equal(cards.includes("breeding"), false);
  assert.equal(cards.includes("access"), false);
  assert.equal(cards.includes("supplies_summary"), true);
  assert.equal(dialCenterText(0, 24), "0 / 24");
  assert.equal(dialCenterText(100, 4), "99");
  assert.equal(signedMoney(25172, "spent"), "-$251.72");
  assert.equal(signedMoney(4200, "sales"), "+$42.00");
  assert.equal(signedMoney(4200 - 25172, "net"), "-$209.72");
  assert.equal(formatBytes(20 * 1024 * 1024 * 1024), "20.0 GB");
  const model = buildDashboard({
    now: new Date("2026-12-04T18:00:00Z"),
    timeZone: "UTC",
    family: false,
    petSlots: 3,
    petUnlimited: false,
    pets: [],
    plans: [],
    events: [],
    logs: [],
    places: [],
    openKeys: [],
    plantings: [],
    spentCents: 0,
    salesCents: 2500,
    supplyItems: 0,
    supplyLow: 0,
    supplyShopping: 0,
    suppliesKnown: true,
    storageUsed: null,
    storageCapacity: null,
    wallet: null,
    fact: null,
  });
  assert.equal(model.factGlyph, "fact");
  assert.equal(model.zooTitle, "My Zoo");
  assert.equal(model.gardenTitle, "My Garden");
  assert.equal(model.money?.sales, "+$25.00");
  assert.equal(model.money?.spent, "-$0.00");
  assert.equal(model.suppliesEmpty, true);
  const checks = careCheckRows(
    [{ id: "a", at: new Date("2026-12-04T12:00:00Z"), title: "Feed", detail: "Clover", color: "", source: "care", petId: "pet", planId: "plan", kind: "feed", allDay: true }],
    [{ id: "plan", pet_id: "pet", kind: "feed", title: "Feed", dosage: null, hour: null, minute: null, repeat: "daily", repeat_interval: 1, weekdays: 0, until_at: null, calendar_on: true, created_at: "2026-01-01", window_start: null, window_end: null, icon: "", color: "", times_per_period: 3, timed: false, if_missed: "still", after_unit: null, first_due: null, area_id: null, planting_id: null }],
    [
      { id: "log-1", petId: "pet", kind: "feed", body: "Feed", at: "2026-12-04T12:00:00Z", planId: "plan", action: "given", icon: "feed" },
      { id: "log-2", petId: "pet", kind: "feed", body: "Feed", at: "2026-12-04T13:00:00Z", planId: "plan", action: "given", icon: "feed" },
    ],
    new Date("2026-12-04T00:00:00Z"),
    new Date("2026-12-05T00:00:00Z"),
  );
  assert.equal(checks[0]?.slots, 3);
  assert.deepEqual(checks[0]?.doneIds, ["log-1", "log-2"]);
});

test("my zoo squares group active animals by type", () => {
  const row = (id: string, common: string, archived = false) => ({
    id,
    name: id,
    kind: common,
    type: common,
    common_name: common,
    status: "active",
    archived,
    deceased: false,
    is_stub: false,
    server_purged_at: null,
    merged_into: null,
  });
  const cells = stallTypeCells([row("a", "Goat"), row("b", "Goat"), row("c", "Dog"), row("d", "Goat", true)] as never);
  assert.deepEqual(
    cells.map((cell) => [cell.typeId, cell.count, cell.own, cell.bucket]),
    [
      ["Goat", 2, "mine", "own"],
      ["Dog", 1, "mine", "own"],
    ],
  );
});

test("zoo cells key on animal type id, then species, then type", () => {
  const cells = stallTypeCells(
    [
      { id: "a", animal_type_id: "guinea-pig", type: "Guinea pig", status: "active", archived: false, is_stub: false, server_purged_at: null, merged_into: null },
      { id: "b", species_id: "frog-toad", type: "Frog", status: "active", archived: false, is_stub: false, server_purged_at: null, merged_into: null },
    ] as never,
  );
  assert.equal(cells.find((cell) => cell.typeId === "guinea-pig")?.glyph, "type_guinea_pig");
  assert.equal(cells.find((cell) => cell.typeId === "frog-toad")?.glyph, "type_frog_toad");
});

test("animal and plant icons follow the app lookup", () => {
  assert.equal(animalGlyph("goat", "mammal"), "type_goat");
  assert.equal(animalGlyph("guinea-pig", ""), "type_guinea_pig");
  assert.equal(animalGlyph("frog-toad", ""), "type_frog_toad");
  assert.equal(animalGlyph("turtle-tortoise", ""), "type_turtle_tortoise");
  assert.equal(animalGlyph("ePet", ""), "epet");
  for (const id of ANIMAL_TYPE_IDS) {
    assert.equal(animalGlyph(id, "mammal"), `type_${id.replace(/-/g, "_")}`);
  }
  assert.equal(ANIMAL_TYPE_IDS.length, 95);
  assert.equal(animalGlyph("not-a-real-type", "bird"), "group_bird");
  assert.equal(factGlyph("goat", "mammal"), "type_goat");
  assert.equal(factGlyph(null, null), "fact");
  assert.equal(factGlyph("not-a-real-type", ""), "fact");
  assert.equal(factGlyph("", "bird"), "group_bird");
  assert.equal(plantGlyph("tomato"), "garden_tomato");
  assert.equal(plantGlyph("bean_lima"), "garden_lima_beans");
  assert.ok(Object.keys(TYPE_GLYPHS).filter((key) => key.startsWith("type_")).length >= 95);
  assert.ok(Object.keys(TYPE_GLYPHS).filter((key) => key.startsWith("garden_")).length >= 300);
});

test("empty stalls stop at 11 squares and a plus count", () => {
  assert.deepEqual(emptyStallFaces(0), { squares: 0, more: 0 });
  assert.deepEqual(emptyStallFaces(12), { squares: 12, more: 0 });
  assert.deepEqual(emptyStallFaces(13), { squares: 11, more: 2 });
});

test("garden cells keep every type unless planted only is on", () => {
  const cells = gardenCells(
    [
      { id: "tomato", name: "Tomato", icon: "tomato", tint: 3 },
      { id: "kale", name: "Kale", icon: "kale" },
    ],
    [{ label: "Window", typeId: "tomato", stage: "growing", count: 3 }],
  );
  assert.deepEqual(cells.map((cell) => [cell.id, cell.count]), [["tomato", 3], ["kale", 0]]);
  assert.equal(cells[0]?.tint, 3);
  const planted = gardenCells(
    [
      { id: "tomato", name: "Tomato", icon: "tomato" },
      { id: "kale", name: "Kale", icon: "kale" },
    ],
    [{ label: "Window", typeId: "tomato", stage: "growing", count: 3 }],
    { activeOnly: true },
  );
  assert.deepEqual(planted.map((cell) => cell.id), ["tomato"]);
});

test("pets in my care are their own zoo group", () => {
  const cells = stallTypeCells(
    [
      { id: "a", type: "cat", status: "active", archived: false, is_stub: false, server_purged_at: null, merged_into: null },
      { id: "b", type: "dog", status: "active", archived: false, is_stub: false, server_purged_at: null, merged_into: null },
    ] as never,
    { shares: [{ petId: "b", role: "sitter", preset: "sitter" }] },
  );
  assert.equal(cells.find((cell) => cell.typeId === "dog")?.bucket, "care");
  assert.equal(cells.find((cell) => cell.typeId === "dog")?.role, "sitter");
  assert.equal(cells.find((cell) => cell.typeId === "cat")?.own, "mine");
});

test("a family preset pet on the family plan counts as your own", () => {
  const cells = stallTypeCells(
    [
      { id: "a", type: "cat", status: "active", archived: false, is_stub: false, server_purged_at: null, merged_into: null },
      { id: "b", type: "dog", status: "active", archived: false, is_stub: false, server_purged_at: null, merged_into: null },
    ] as never,
    {
      family: true,
      shares: [
        { petId: "a", role: "viewer", preset: "family" },
        { petId: "b", role: "sitter", preset: "sitter" },
      ],
    },
  );
  assert.equal(cells.find((cell) => cell.typeId === "cat")?.bucket, "own");
  assert.equal(cells.find((cell) => cell.typeId === "cat")?.own, "all");
  assert.equal(cells.find((cell) => cell.typeId === "dog")?.bucket, "care");
});

test("a large farm matches the phone's today slot rules", () => {
  const start = new Date("2026-01-01T12:00:00Z");
  const now = new Date("2026-06-15T18:00:00Z");
  const plans: DialPlan[] = [];
  for (let i = 0; i < 20; i += 1) {
    plans.push({
      id: `care-${i}`,
      kind: "feed",
      hour: 7,
      repeat: "daily",
      interval: 1,
      weekdays: 0,
      until: null,
      start,
      timesPerPeriod: 1,
      petActive: true,
    });
  }
  for (let i = 0; i < 3; i += 1) {
    plans.push({
      id: `open-${i}`,
      kind: "water",
      hour: -1,
      repeat: "daily",
      interval: 1,
      weekdays: 0,
      until: null,
      start,
      timesPerPeriod: 2,
      petActive: true,
    });
  }
  for (let i = 0; i < 4; i += 1) {
    plans.push({
      id: `med-${i}`,
      kind: "med",
      hour: 8,
      repeat: "daily",
      interval: 1,
      weekdays: 0,
      until: null,
      start,
      timesPerPeriod: 3,
      petActive: true,
    });
  }
  plans.push({
    id: "wednesday",
    kind: "groom",
    hour: 9,
    repeat: "weekly",
    interval: 1,
    weekdays: 4,
    until: null,
    start,
    timesPerPeriod: 1,
    petActive: true,
  });
  plans.push({
    id: "former",
    kind: "feed",
    hour: 7,
    repeat: "daily",
    interval: 1,
    weekdays: 0,
    until: null,
    start,
    timesPerPeriod: 1,
    petActive: false,
  });
  plans.push({
    id: "eggs",
    kind: "harvest",
    hour: 7,
    repeat: "daily",
    interval: 1,
    weekdays: 0,
    until: null,
    start,
    timesPerPeriod: 1,
    petActive: true,
  });
  const logs = [0, 1, 2, 3, 4].map((i) => ({
    planId: `care-${i}`,
    at: new Date("2026-06-15T13:00:00Z"),
    action: "given",
  }));
  logs.push({ planId: "open-0", at: new Date("2026-06-15T14:00:00Z"), action: "skipped" });
  logs.push({ planId: "med-0", at: new Date("2026-06-15T14:00:00Z"), action: "snoozed" });
  const rings = todayDials(plans, logs, now, "UTC");
  assert.equal(rings.care.total, 26);
  assert.equal(rings.care.done, 6);
  assert.equal(rings.meds.total, 4);
  assert.equal(rings.meds.done, 0);
  assert.equal(eventsDoneCount(), null);
  assert.equal(planIsMine({ assigneeId: "user-1" }, "user-1"), true);
  assert.equal(planIsMine({ assigneeId: "user-1" }, "user-2"), false);
  assert.equal(planIsMine({}, "user-1"), true);
  assert.equal(planIsMine({ kidKeyId: "key-1" }, "key-1"), true);
  assert.deepEqual(openSeatCounts(false, { family: 4, vet: 0, sitter: 2, general: 0 }), [
    { kind: "sitter", available: 2 },
  ]);
  assert.equal(openSeatCounts(false, { family: 9, vet: 0, sitter: 0, general: 0 }).length, 0);
  assert.equal(COPY.info.today.startsWith("Today's progress."), true);
  assert.equal(suppliesLow(1), "Low supply: 1 item");
  const monday = new Date("2026-06-15T18:00:00Z");
  const sunday = new Date("2026-06-21T18:00:00Z");
  const weekly: DialPlan = {
    id: "week",
    kind: "water",
    hour: -1,
    repeat: "weekly",
    interval: 1,
    weekdays: 0,
    until: null,
    start,
    timesPerPeriod: 2,
    petActive: true,
  };
  assert.equal(todayDials([weekly], [], monday, "UTC").care.total, 0);
  assert.equal(todayDials([weekly], [], sunday, "UTC").care.total, 2);
  const monthly: DialPlan = {
    id: "month",
    kind: "groom",
    hour: 9,
    repeat: "monthly",
    interval: 1,
    weekdays: 0,
    until: null,
    start: new Date("2026-05-20T12:00:00Z"),
    timesPerPeriod: 1,
    petActive: true,
  };
  assert.equal(todayDials([monthly], [], monday, "UTC").care.total, 1);
  const soon: DialPlan = { ...monthly, id: "soon", start: new Date("2026-06-18T12:00:00Z") };
  assert.equal(todayDials([soon], [], monday, "UTC").care.total, 0);
});

test("prefs and the events dial use the server shapes", () => {
  const prefs = parseUserPrefs({
    v: 1,
    theme_id: "harvest",
    theme_updated_at: "2026-12-04T00:00:00Z",
    dashboard_layout: { v: 1, order: ["today", "harvest", "nope"], hidden: ["alerts"], logsUnderToday: true },
    dashboard_layout_updated_at: "2026-12-04T01:00:00Z",
  });
  assert.equal(prefs.themeId, "harvest");
  assert.equal(prefs.layout?.order[0], "today");
  assert.equal(prefs.layout?.order.includes("harvest"), true);
  assert.equal(prefs.layout?.hidden.includes("alerts"), true);
  assert.equal(prefs.layout?.order.includes("supplies_summary"), true);
  const shown = visibleCards(prefs.layout ?? parseLayout(null));
  assert.equal(shown.includes("alerts"), false);
  assert.equal(shown.includes("harvest"), true);
  assert.deepEqual(parseEventsRing({ done: 2, total: 5, tz: "America/Chicago" }), { done: 2, total: 5, tz: "America/Chicago" });
  assert.equal(parseEventsRing({ done: "no" }), null);
  const custom = tokensFromSeeds("custom:x", "Mine", {
    background: "#ffffff",
    cards: "#ffffff",
    bar: "#134636",
    primary: "#134636",
    accent: "#a98b43",
    text: "#1b241f",
  });
  assert.equal(custom.page, "#ffffff");
  assert.equal(custom.bar, "#134636");
  assert.equal(custom.fabIcon, "#ffffff");
});

test("motion is a sensor capability, and every tilt tile keeps its tap", () => {
  assert.equal(
    motionFromProbe({
      hasMotionEvent: true,
      hasOrientationEvent: true,
      permission: "unknown",
      sample: { x: null, y: null, z: null },
    }),
    false,
  );
  assert.equal(
    motionFromProbe({
      hasMotionEvent: true,
      hasOrientationEvent: false,
      permission: "granted",
      sample: { x: 0.2, y: 9.7, z: 0.4 },
    }),
    true,
  );
  assert.equal(SENSOR_FEATURES.length, 8);
  assert.equal(SENSOR_FEATURES.every((feature) => feature.withoutSensor.length > 0 && feature.tap.length > 0), true);
});

function samplePlan(partial: Partial<PlanRow> & Pick<PlanRow, "plan_id" | "display_name" | "sort_order">): PlanRow {
  return {
    monthly_cents: null,
    currency: "USD",
    yearly_cents: null,
    yearly_is_proposal: true,
    pet_slots: null,
    plant_slots: null,
    storage_bytes: null,
    history_days: null,
    included_family_keys: 0,
    included_general_keys: 0,
    identify_monthly: null,
    includes_unlocks: null,
    ...partial,
  };
}

test("plan table reads the catalog array and leaves prices blank when it is missing", () => {
  assert.equal(priceLabel(199), "$1.99/mo");
  assert.equal(priceLabel(0), "$0");
  const rows = parsePlanCatalog([
    samplePlan({
      plan_id: "free",
      display_name: "Free",
      sort_order: 0,
      monthly_cents: 0,
      yearly_is_proposal: false,
      pet_slots: 3,
      plant_slots: 12,
      storage_bytes: 52428800,
      history_days: 60,
      identify_monthly: 3,
      includes_unlocks: false,
    }),
    samplePlan({
      plan_id: "plus",
      display_name: "Plus",
      sort_order: 2,
      monthly_cents: 699,
      pet_slots: 15,
      storage_bytes: 5368709120,
      history_days: 365,
      identify_monthly: 50,
      includes_unlocks: true,
    }),
    samplePlan({
      plan_id: "business",
      display_name: "Business",
      sort_order: 4,
      monthly_cents: 4999,
      history_days: 3650,
      included_general_keys: 10,
      identify_monthly: 200,
      includes_unlocks: true,
    }),
  ]);
  const table = planTable(rows);
  assert.deepEqual(table.heads, ["Free", "Plus", "Business"]);
  assert.deepEqual(table.rows.find((row) => row.label === "Price")?.cells, ["$0", "$6.99/mo", "$49.99/mo"]);
  assert.deepEqual(table.rows.find((row) => row.label === "One-time unlocks")?.cells, [
    "Not included",
    "Included while subscribed",
    "Included while subscribed",
  ]);
  assert.deepEqual(table.rows.find((row) => row.label === "Identify uses a month")?.cells, ["3", "50", "200"]);
  assert.equal(table.rows.find((row) => row.label === "History")?.cells[2], "3650 days");
  assert.equal(table.rows.find((row) => row.label === "Animals")?.cells[2], "Unlimited");
  assert.equal(table.rows.find((row) => row.label === "Keys included")?.cells[2], "10 General keys");
  assert.equal(table.rows.some((row) => row.label === "Yearly price"), false);
  assert.equal(parsePlanCatalog({ tiers: [] }), null);
  assert.equal(planTable(null).rows.length, 0);
  assert.match(planTable(null).note, /left blank/);
});

test("affiliate links stay tagged and untagged cleanly", () => {
  assert.equal(amazonUrl("goat hay feeder", ""), "https://www.amazon.com/s?k=goat+hay+feeder");
  assert.match(amazonUrl("goat hay feeder", "mff-20"), /tag=mff-20/);
});
