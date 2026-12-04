/**
 * Loads the callback the way Google returns, against a mocked Supabase.
 * A code that arrives on the site root is forwarded, exchanged once, and opens the app.
 * A missing verifier shows the real error, not a generic failure.
 */
import puppeteer from "puppeteer-core";

const base = process.env.AUTH_TEST_BASE || "http://127.0.0.1:3462";
const userId = "548d7fc2-1465-49b0-b21f-adae4c3426fd";
const verifierKey = "sb-yfpqtpyxkygdxaprmazj-auth-token-code-verifier";

function sessionBody() {
  return {
    access_token: "eyJhbGciOiJub25lIn0.eyJzdWIiOiI1NDhkN2ZjMi0xNDY1LTQ5YjAtYjIxZi1hZGFlNGMzNDI2ZmQifQ.x",
    refresh_token: "refresh-token",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: "bearer",
    user: {
      id: userId,
      aud: "authenticated",
      role: "authenticated",
      email: "grainsofyou@gmail.com",
      app_metadata: { provider: "google" },
      user_metadata: {},
      created_at: "2026-01-01T00:00:00.000Z",
    },
  };
}

function profileBody() {
  return {
    id: userId,
    display_name: "Grains",
    first_name: "Grains",
    last_name: "",
    nickname: "",
    avatar_path: null,
    is_child: false,
    is_staff: true,
    age_confirmed_at: "2026-01-01T00:00:00.000Z",
    plan: "family",
    member_number: "MFF-RBU2-J8U9",
  };
}

function json(body, status = 200) {
  return {
    status,
    contentType: "application/json",
    headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
    body: JSON.stringify(body),
  };
}

async function mockSupabase(page, tokenPosts) {
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    const url = request.url();
    if (!url.includes("supabase.co")) {
      request.continue().catch(() => {});
      return;
    }
    if (request.method() === "OPTIONS") {
      request.respond({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } }).catch(() => {});
      return;
    }
    if (url.includes("/auth/v1/token")) {
      tokenPosts.count += 1;
      request.respond(json(sessionBody())).catch(() => {});
      return;
    }
    if (url.includes("/rest/v1/profiles")) {
      request.respond(json(profileBody())).catch(() => {});
      return;
    }
    if (url.includes("/rpc/household_get")) {
      request.respond(json({ plan: "family", effective_plan: "family", cloud_sync: true })).catch(() => {});
      return;
    }
    if (url.includes("/rpc/plan_status")) {
      request.respond(json({ plan: "family", title: "Family", cloud_sync: true })).catch(() => {});
      return;
    }
    if (url.includes("/rpc/family_powers")) {
      request.respond(json({ can_manage: true })).catch(() => {});
      return;
    }
    if (request.method() === "GET") {
      request.respond(json([])).catch(() => {});
      return;
    }
    request.respond(json({})).catch(() => {});
  });
}

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const tokenPosts = { count: 0 };
const page = await browser.newPage();
page.on("console", (msg) => console.log("browser", msg.type(), msg.text()));
page.on("pageerror", (error) => console.log("pageerror", error.message));
await page.setViewport({ width: 1280, height: 900 });
await mockSupabase(page, tokenPosts);

await page.goto(`${base}/app/`, { waitUntil: "networkidle0" });
await page.evaluate((key) => localStorage.setItem(key, JSON.stringify("test-verifier")), verifierKey);
await page.goto(`${base}/?code=from-google`, { waitUntil: "domcontentloaded" });
try {
  await page.waitForSelector("[data-screen='app']", { timeout: 20000 });
} catch (error) {
  console.log("url", page.url());
  console.log("tokenPosts", tokenPosts.count);
  console.log(await page.evaluate(() => document.body.innerText.slice(0, 1200)));
  throw error;
}
const appText = await page.evaluate(() => document.body.innerText);
const appUrl = page.url();
if (!appUrl.includes("/app/")) throw new Error(`expected the app, landed on ${appUrl}`);
if (appText.includes("Google sign-in didn't finish")) throw new Error("generic failure was shown after a saved session");
if (!appText.includes("Grains")) throw new Error(`app opened without the profile name: ${appText.slice(0, 400)}`);
if (tokenPosts.count !== 1) throw new Error(`token was exchanged ${tokenPosts.count} times`);

const failContext = await browser.createBrowserContext();
const fail = await failContext.newPage();
await fail.setViewport({ width: 1280, height: 900 });
await fail.setRequestInterception(true);
fail.on("request", (request) => {
  if (!request.url().includes("supabase.co")) request.continue().catch(() => {});
  else request.respond(json({ error: "invalid_grant", error_description: "should-not-be-called" }, 400)).catch(() => {});
});
await fail.goto(`${base}/app/auth/callback/?code=missing-verifier`, { waitUntil: "networkidle0" });
await fail.waitForSelector("[data-screen='login']", { timeout: 15000 });
const failText = await fail.evaluate(() => document.body.innerText);
if (failText.includes("Google sign-in didn't finish")) throw new Error("generic failure replaced the real error");
if (!failText.includes("PKCE code verifier not found")) throw new Error(`real error missing: ${failText.slice(0, 500)}`);

await browser.close();
console.log("auth callback browser: one exchange, then the app; a missing verifier shows its own message");
