import { mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";

const outDir = "/opt/cursor/artifacts/mff";
mkdirSync(outDir, { recursive: true });
const chrome = "/usr/bin/google-chrome";
const pet = "11111111-1111-4111-8111-111111111111";

const shots = [
  ["export", "http://127.0.0.1:4321/", "home", "home"],
  ["export", "http://127.0.0.1:4321/events/", "events", "events"],
  ["export", "http://127.0.0.1:4321/recommended/", "recommended", "recommended"],
  ["export", "http://127.0.0.1:4321/privacy/", "privacy", "privacy"],
  ["export", "http://127.0.0.1:4321/delete-account/", "delete-account", "delete-account"],
  ["export", "http://127.0.0.1:4321/support/", "support", "support"],
  ["export", "http://127.0.0.1:4321/g/abc-123", "deeplink", "deeplink"],
  ["export", "http://127.0.0.1:4321/app/", "login", "login"],
  ["export", "http://127.0.0.1:4321/app/?preview=splash", "splash", "splash"],
  ["export", `http://127.0.0.1:4321/app/?preview=cloud`, "today", "today"],
  ["export", `http://127.0.0.1:4321/app/animals/?preview=cloud`, "animals", "animals"],
  ["export", `http://127.0.0.1:4321/app/animals/${pet}/?preview=cloud`, "animal", "animal"],
  ["export", `http://127.0.0.1:4321/app/calendar/?preview=cloud`, "calendar", "calendar"],
  ["export", `http://127.0.0.1:4321/app/account/?preview=cloud`, "account", "account"],
  ["export", `http://127.0.0.1:4321/app/?preview=free`, "free", "free"],
  ["export", `http://127.0.0.1:4321/app/?preview=kid`, "kid", "kid"],
  ["export", `http://127.0.0.1:4321/app/?preview=age`, "age", "age"],
];

const phoneShots = [
  ["export", "http://127.0.0.1:4321/", "home", "home"],
  ["export", "http://127.0.0.1:4321/events/", "events", "events"],
  ["export", "http://127.0.0.1:4321/recommended/", "recommended", "recommended"],
  ["export", "http://127.0.0.1:4321/privacy/", "privacy", "privacy"],
  ["export", "http://127.0.0.1:4321/delete-account/", "delete-account", "delete-account"],
  ["export", "http://127.0.0.1:4321/app/", "get-the-app", "get-the-app"],
];

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const problems = [];

async function shoot(list, width, height, prefix) {
  const page = await browser.newPage();
  page.on("pageerror", (error) => problems.push(`${prefix} ${error.message}`));
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  for (const [, url, wait, name] of list) {
    await page.goto(url, { waitUntil: "networkidle0", timeout: 30000 });
    await page.waitForSelector(`[data-screen="${wait}"]`, { timeout: 15000 });
    const file = `${outDir}/${prefix}-${name}.png`;
    await page.screenshot({ path: file, fullPage: true });
    console.log(file);
    if (name === "today" && width >= 1200) {
      await page.evaluate(() => document.querySelector(".mff-card .mff-info")?.click());
      await page.waitForSelector(".mff-info-copy");
      const info = `${outDir}/${prefix}-info.png`;
      await page.screenshot({ path: info, fullPage: true });
      console.log(info);
      await page.click(".mff-card .mff-info");
    }
    if (name === "today") {
      await page.evaluate(() => {
        document.querySelector("[data-open-care]")?.click();
      });
      await page.waitForFunction(() =>
        [...document.querySelectorAll("button")].some((el) => (el.textContent || "").includes("Log now")),
      );
      await page.evaluate(() => {
        const button = [...document.querySelectorAll("button")].find((el) =>
          (el.textContent || "").includes("Log now"),
        );
        button?.click();
      });
      await page.waitForSelector('[data-screen="care-log"]', { timeout: 10000 });
      const care = `${outDir}/${prefix}-care-log.png`;
      await page.screenshot({ path: care, fullPage: true });
      console.log(care);
    }
  }
  await page.close();
}

await shoot(shots, 1280, 800, "desktop");
await shoot(
  [["export", "http://127.0.0.1:4321/app/?preview=cloud", "today", "dashboard-column"]],
  960,
  1400,
  "desktop",
);
await shoot(phoneShots, 390, 844, "phone");
await browser.close();
if (problems.length) {
  console.error("PAGE ERRORS");
  for (const problem of problems) console.error(problem);
  process.exit(1);
}
