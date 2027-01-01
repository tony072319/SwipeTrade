import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

const HOUR = 3600;

function fakeChart(url: URL) {
  const visible = Number(url.searchParams.get("visible") ?? 50);
  const hidden = Number(url.searchParams.get("hidden") ?? 15);
  const candles = Array.from({ length: visible + hidden }, (_, i) => ({
    time: 1_700_000_000 + i * HOUR,
    open: 100 + i, close: 101 + i, high: 102 + i, low: 99 + i, volume: 10,
  }));
  return {
    asset: { symbol: url.searchParams.get("asset") ?? "TEST", name: "Test", type: "stock" },
    timeframe: url.searchParams.get("timeframe") ?? "1h",
    visibleCandles: candles.slice(0, visible),
    hiddenCandles: candles.slice(visible),
  };
}

/** Serve steadily rising charts, so that Long always wins. Returns the requests made. */
async function mockMarket(page: Page): Promise<URL[]> {
  const requests: URL[] = [];
  await page.route("**/api/charts*", (route) => {
    const url = new URL(route.request().url());
    requests.push(url);
    return route.fulfill({ json: fakeChart(url) });
  });
  await page.route("**/api/quotes", (route) => route.fulfill({ json: { quotes: [] } }));
  await page.addInitScript(() => localStorage.setItem("swipetrade-tutorial-seen", "true"));
  return requests;
}

/** Start with these trades in the history, the newest first and an hour apart. */
async function seedTrades(page: Page, seeds: { asset: string; pnl: number }[]) {
  await page.addInitScript((seeds) => {
    const trades = seeds.map((seed, i) => ({
      ...seed, id: crypto.randomUUID(), assetType: "crypto", timeframe: "1h", direction: "long",
      leverage: 1, entryPrice: 100, exitPrice: 101, betAmount: 1000,
      isDailyChallenge: false, createdAt: new Date(Date.now() - i * 3_600_000).toISOString(),
    }));
    const results = seeds.map((seed) => seed.pnl);
    const totalPnl = results.reduce((sum, pnl) => sum + pnl, 0);
    const state = {
      trades, totalPnl, balance: 10000 + totalPnl, totalTrades: trades.length,
      winningTrades: results.filter((pnl) => pnl > 0).length,
      bestTrade: Math.max(...results), worstTrade: Math.min(...results), currentStreak: 0, bestStreak: 2,
    };
    localStorage.setItem("swipetrade-portfolio", JSON.stringify({ state, version: 0 }));
  }, seeds);
}

async function pickTimeframe(page: Page, name: string) {
  await page.getByRole("button", { name: "Change timeframe" }).click();
  await page.getByRole("button", { name, exact: true }).click();
}

const long = (page: Page) => page.getByRole("button", { name: /LONG/ });
const skip = (page: Page) => page.getByRole("button", { name: /Skip/ });
const next = (page: Page) => page.getByRole("button", { name: /^(Next Trade|See Results|Back to List)$/ });

test("play: the reveal finishes and the trade is recorded once", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/play");
  await long(page).click();
  await expect(next(page)).toBeVisible({ timeout: 15_000 });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("swipetrade-portfolio")!).state);
  expect(saved.totalTrades).toBe(1);
  expect(saved.balance).toBeGreaterThan(10_000);
  await expect(page.getByText("You caught almost the whole move.")).toBeVisible();
  await expect(page.getByText("First Steps")).toBeVisible();
  await expect(page.getByText("First Steps")).toBeHidden({ timeout: 6000 });
});

test("play: changing timeframe after a trade does not show the prefetched chart", async ({ page }) => {
  const requests = await mockMarket(page);
  await page.goto("/play");
  await pickTimeframe(page, "1 Hour");
  await long(page).click();
  await skip(page).click();
  await next(page).click();
  await pickTimeframe(page, "1 Day");
  await expect(page.getByText("1 Day", { exact: true })).toBeVisible();
  expect(requests.at(-1)!.searchParams.get("timeframe")).toBe("1D");
});

test("play: changing speed during the reveal does not restart it", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/play");
  await long(page).click();
  await expect(page.getByText(/^[5-9]\/\d+$/)).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button", { name: "Reveal speed 2x" }).click();
  await expect(page.getByText(/^[0-3]\/\d+$/)).toBeHidden();
  await expect(next(page)).toBeVisible({ timeout: 10_000 });
});

test("play: during the reveal a short is losing while the price rises", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/play");
  await page.getByRole("button", { name: /SHORT/ }).click();
  await expect(page.getByText(/^-\d+\.\d\d%$/)).toBeVisible();
  await expect(skip(page)).toBeVisible(); // still in the reveal
});

test("daily: every round shows its result, and round 10 ends the challenge", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  test.setTimeout(60_000);
  const requests = await mockMarket(page);
  await page.goto("/daily");
  await page.getByRole("button", { name: "Start Challenge" }).click();

  for (let round = 1; round <= 10; round++) {
    await expect(page.getByText(`${round}/10`).first()).toBeVisible();
    await long(page).click();
    // Let the first reveal play out in full
    if (round > 1) await skip(page).click();
    await expect(next(page)).toBeVisible({ timeout: 15_000 });
    if (round === 1) {
      await page.waitForTimeout(1000);
      await expect(next(page)).toBeVisible();
      // Sharing one trade would spoil the chart for everyone else
      await expect(page.getByRole("button", { name: "Share" })).toHaveCount(0);
    }
    await next(page).click();
  }

  await expect(page.getByText("Challenge Complete!")).toBeVisible();
  await expect(page.getByText("10/10 trades won")).toBeVisible();
  await page.getByRole("button", { name: "Share Result" }).click();
  await expect(page.getByText("Copied!")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("10/10");
  expect(copied).toContain("🟩🟩🟩🟩🟩\n🟩🟩🟩🟩🟩");
  expect(requests.map((r) => r.searchParams.get("round"))).toEqual([..."0123456789"]);
});

test("daily: leaving during the reveal is not a second try", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/daily");
  await page.getByRole("button", { name: "Start Challenge" }).click();
  await long(page).click();
  await expect(page.getByText("Revealing...")).toBeVisible();
  await expect(page.getByText("+$0.00")).toBeVisible(); // no early hint of the result
  await page.reload();
  await expect(page.getByText("2/10")).toBeVisible();
});

test("daily: the last trade completes the day, even without seeing the summary", async ({ page }) => {
  await mockMarket(page);
  await page.addInitScript(() => {
    if (localStorage.getItem("swipetrade-daily")) return;
    const date = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);
    const trades = Array.from({ length: 9 }, () => ({ asset: "TEST", direction: "long", pnl: 10, isWin: true }));
    const past = (daysAgo: number) => ({ date: date(daysAgo), totalPnl: 90, tradesWon: 9, totalTrades: 10, completed: true, trades });
    const state = { currentDate: date(0), currentIndex: 9, totalPnl: 90, tradesWon: 9, completed: false, trades, pastResults: [past(1), past(2)] };
    localStorage.setItem("swipetrade-daily", JSON.stringify({ state, version: 0 }));
  });
  await page.goto("/daily");
  await expect(page.getByText("10/10")).toBeVisible();
  await long(page).click();
  await expect(page.getByText("Revealing...")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Challenge Complete!")).toBeVisible();
  await expect(page.getByText("10/10 trades won · 3-day streak")).toBeVisible();
});

test("play: a streak popup goes away, and does not come back on reload", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/play");
  for (let trade = 1; trade <= 3; trade++) {
    await long(page).click();
    await skip(page).click();
    if (trade === 3) await expect(page.getByText("Hat Trick!")).toBeVisible();
    await next(page).click();
  }
  await expect(page.getByText("Hat Trick!")).toBeHidden({ timeout: 6000 });
  await page.reload();
  await expect(long(page)).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByText("Hat Trick!")).toBeHidden();
});

test("play: keys trade only when nothing else is using them", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await mockMarket(page);
  await page.goto("/play");
  await expect(long(page)).toBeVisible();

  await page.keyboard.press("Control+l"); // the address bar
  await page.getByRole("button", { name: /^Bet/ }).click();
  const settings = page.getByRole("dialog", { name: "Trade Settings" });
  await page.keyboard.press("ArrowRight");
  await expect(settings).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(settings).toBeHidden();
  await expect(long(page)).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await skip(page).click();
  await expect(next(page)).toBeVisible();
  const share = page.getByRole("button", { name: "Share" });
  while (!(await share.evaluate((el) => el === document.activeElement))) await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Copied!")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("SwipeTrade: TEST long 1x");

  await page.getByRole("region", { name: "Trade result" }).click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("Space");
  await expect(long(page)).toBeVisible();
});

test("play: trade settings change the bet, and leverage carries over", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/play");
  await page.getByRole("button", { name: /Bet \$1,000.00/ }).click();
  const settings = page.getByRole("dialog", { name: "Trade Settings" });
  await settings.getByRole("button", { name: "25%" }).click();
  await settings.getByRole("button", { name: "2x" }).click();
  await settings.getByRole("button", { name: "High" }).click();
  await settings.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("button", { name: /Bet \$3,750.00 · 2x/ })).toBeVisible();
  await long(page).click();
  await skip(page).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("swipetrade-portfolio")!).state);
  expect(saved.trades[0]).toMatchObject({ betAmount: 3750, leverage: 2 });
  await next(page).click();
  await expect(page.getByRole("button", { name: /· 2x/ })).toBeVisible();
});

test("profile works with a long trade history", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await seedTrades(page, Array.from({ length: 30 }, (_, i) => ({ asset: "BTC", pnl: i % 3 ? 10 : -10 })));
  await page.goto("/profile");
  await expect(page.getByText("Share Your Stats")).toBeVisible();
  // These read the date of each trade
  await expect(page.getByText("Best & Worst Days")).toBeVisible();
  await expect(page.getByTitle(/: [1-9]\d* trades/).first()).toBeVisible();
  // Newest trade (a loss) last
  await expect(page.getByTitle("Trade 30: -$10.00")).toBeVisible();
  await page.getByRole("button", { name: "Let's Go!" }).click(); // what's new
  // The comma in "1/1/2027, 9:30:00 AM" must not start a new column
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export CSV" }).click()]);
  const rows = (await readFile(await file.path(), "utf8")).split("\n").map((row) => row.match(/"[^"]*"|[^,]+/g)!);
  expect(rows).toHaveLength(31);
  for (const row of rows) expect(row).toHaveLength(9);
  expect(errors).toEqual([]);
});

test("profile: the best of only losses is still a loss", async ({ page }) => {
  await seedTrades(page, [["ETH", -4], ["BTC", -6], ["ETH", -4], ["BTC", -6], ["ETH", -4], ["BTC", -6]].map(([asset, pnl]) => ({ asset: String(asset), pnl: Number(pnl) })));
  await page.goto("/profile");
  await expect(page.getByText("Best Asset")).toBeVisible();
  const text = await page.locator("main").innerText();
  expect(text).toContain("-$12.00");
  expect(text.match(/.*\+-.*/g)).toBeNull();
});

test("profile: a day that lost a few cents is not -$0", async ({ page }) => {
  await seedTrades(page, [{ asset: "BTC", pnl: -0.2 }]);
  await page.goto("/profile");
  await expect(page.getByText("This Week")).toBeVisible();
  await expect(page.getByText("+$0", { exact: true })).toHaveClass(/text-profit/);
});

test("speed: trades complete and the next chart loads", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/speed");
  await page.getByRole("button", { name: "GO!" }).click();
  await long(page).click();
  await expect(page.getByText("Loading next...")).toBeVisible({ timeout: 10_000 });
  await expect(long(page)).toBeVisible();
});

test("speed: the round ends after a minute and can be shared", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await mockMarket(page);
  await page.clock.install();
  await page.goto("/speed");
  await page.getByRole("button", { name: "GO!" }).click();
  await expect(long(page)).toBeVisible();
  await page.clock.runFor(61_000);
  await page.getByRole("button", { name: "Share Results" }).click();
  await expect(page.getByText("Copied!")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("0 trades in 60s");
});

test("challenges: a scenario reaches its result, and a retry stays in it", async ({ page }) => {
  const requests = await mockMarket(page);
  await page.goto("/challenges");
  await expect(page.getByText("$1,000 bet").first()).toBeVisible();
  await page.getByText("Ride the Trend").click();
  await long(page).click();
  await expect(next(page)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(long(page)).toBeVisible();
  expect(requests.map((url) => url.searchParams.get("scenario"))).toEqual(["trend-follow", "trend-follow"]);
});

test("a failed request shows an error that can be retried", async ({ page }) => {
  await mockMarket(page);
  let problem: "connection" | "server" | null = "connection";
  await page.route("**/api/charts*", (route) => {
    if (problem === "connection") return route.abort();
    if (problem === "server") return route.fulfill({ status: 502, json: { error: "No market data" } });
    return route.fallback();
  });
  await page.goto("/daily");
  await page.getByRole("button", { name: "Start Challenge" }).click();
  await expect(page.getByText("No connection")).toBeVisible();
  problem = "server";
  await page.getByRole("button", { name: "Try Again" }).click();
  await expect(page.getByText("No market data")).toBeVisible();
  problem = null;
  await page.getByRole("button", { name: "Try Again" }).click();
  await expect(long(page)).toBeVisible();
});

for (const path of ["/", "/play", "/daily", "/speed", "/challenges", "/leaderboard", "/learn", "/profile"]) {
  test(`${path} loads without script errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await mockMarket(page);
    await page.goto(path, { waitUntil: "networkidle" });
    expect(errors).toEqual([]);
  });
}

const goTo = (page: Page, name: string) =>
  page.getByRole("navigation").getByRole("link", { name }).click();

test("daily: a chart left open in Play cannot be traded from the summary", async ({ page }) => {
  await mockMarket(page);
  await page.addInitScript(() => {
    const date = new Date().toISOString().slice(0, 10);
    const trades = Array.from({ length: 10 }, () => ({ asset: "BTC", direction: "long", pnl: 10, isWin: true }));
    const day = { totalPnl: 100, tradesWon: 10, completed: true, trades };
    localStorage.setItem("swipetrade-daily", JSON.stringify({
      state: { ...day, currentDate: date, currentIndex: 10, pastResults: [{ ...day, date, totalTrades: 10 }] },
      version: 0,
    }));
  });
  await page.goto("/play");
  await expect(long(page)).toBeVisible();
  await goTo(page, "Daily");
  await expect(page.getByText("Challenge Complete!")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("10/10 trades won")).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("swipetrade-daily")!).state);
  expect(saved.trades).toHaveLength(10);
  expect(saved.pastResults).toHaveLength(1);
});

test("a result left on screen does not play its sound again in the next mode", async ({ page }) => {
  await mockMarket(page);
  await page.addInitScript(() => {
    const w = window as unknown as { buzzes: number };
    w.buzzes = 0;
    navigator.vibrate = () => { w.buzzes++; return true; };
  });
  const buzzes = () => page.evaluate(() => (window as unknown as { buzzes: number }).buzzes);

  await page.goto("/daily");
  await page.getByRole("button", { name: "Start Challenge" }).click();
  await long(page).click();
  await skip(page).click();
  await expect(next(page)).toBeVisible();
  expect(await buzzes()).toBe(1);
  await goTo(page, "Play");
  await expect(long(page)).toBeVisible();
  expect(await buzzes()).toBe(1);
});

for (const soundEnabled of [true, false]) {
  test(`daily: sound is ${soundEnabled ? "on" : "off"} as set, without opening Play first`, async ({ page }) => {
    await mockMarket(page);
    await page.addInitScript((soundEnabled) => {
      localStorage.setItem("swipetrade-settings", JSON.stringify({ state: { soundEnabled }, version: 0 }));
      const w = window as unknown as { audio: boolean; AudioContext: typeof AudioContext };
      w.audio = false;
      w.AudioContext = class extends w.AudioContext {
        constructor() { super(); w.audio = true; }
      };
    }, soundEnabled);
    await page.goto("/daily");
    await page.getByRole("button", { name: "Start Challenge" }).click();
    await long(page).click();
    await skip(page).click();
    await expect(next(page)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { audio: boolean }).audio)).toBe(soundEnabled);
  });
}

test("challenges: the gauntlet goes on past a round that was already played", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/challenges");
  await page.evaluate(() => {
    localStorage.setItem("swipetrade-scenario-results", JSON.stringify({ "volatile-crypto": { pnl: 5, won: true } }));
  });
  await page.reload();
  for (const [round, title] of [[1, "Ride the Trend"], [2, "Reversal Spotter"], [4, "Blue Chip Steady"], [5, "Breakout Trader"]]) {
    await page.getByRole("button", { name: `Continue — Round ${round}/5` }).click();
    await expect(page.getByRole("heading", { level: 1, name: String(title) })).toBeVisible();
    await long(page).click();
    await skip(page).click();
    await next(page).click();
  }
  await expect(page.getByText(/^Complete! 5\/5 wins/)).toBeVisible();
});

for (const [mode, start] of [["play", null], ["daily", "Start Challenge"], ["challenges", /Ride the Trend/], ["speed", "GO!"]] as const) {
  test(`${mode}: the navigation bar leaves the controls free on a phone with a home bar`, async ({ page }) => {
    await mockMarket(page);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: 34 } });
    await page.goto(`/${mode}`);
    if (start) await page.getByRole("button", { name: start }).click();
    await expect(long(page)).toBeVisible();
    const button = (await long(page).boundingBox())!;
    const nav = (await page.getByRole("navigation", { name: "Main navigation" }).boundingBox())!;
    expect(nav.height).toBeGreaterThan(80); // it did make room for the home bar
    expect(button.y + button.height).toBeLessThanOrEqual(nav.y);
  });
}

test("the install banner stays off the trade buttons, and shows after the game", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/play");
  await expect(long(page)).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("beforeinstallprompt")));
  await page.waitForTimeout(300);
  await expect(page.getByText("Install SwipeTrade")).toBeHidden();
  await goTo(page, "Learn");
  await expect(page.getByText("Install SwipeTrade")).toBeVisible();
});

test("play: the balance opens the stats, once there are any", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/play");
  await expect(long(page)).toBeVisible();
  const balance = page.getByRole("button", { name: /^\$1\d,\d{3}\.\d{2}/ });
  await expect(balance).toBeDisabled();
  await long(page).click();
  await skip(page).click();
  await expect(next(page)).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
  await balance.click();
  await expect(page.getByRole("dialog", { name: "Quick stats" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("speed: says what the next win in a row pays, and what each win paid", async ({ page }) => {
  await mockMarket(page);
  await page.clock.install();
  await page.goto("/speed");
  await page.getByRole("button", { name: "GO!" }).click();
  const shown = () => page.evaluate(() => [...document.querySelectorAll("main p")].map((p) => p.textContent ?? ""));
  const amount = async () => Number((await page.locator("p.text-3xl").textContent())!.replace(/[^\d.]/g, ""));
  await long(page).click();
  await expect(page.getByText("Loading next...")).toBeVisible();
  const first = await amount();
  expect((await shown()).join("|")).toContain("Next win|1.5x");
  await long(page).click();
  await expect(page.getByText("Loading next...")).toBeVisible();
  expect(await amount()).toBeCloseTo(first * 1.5, 1);
  expect((await shown()).join("|")).toContain("Next win|2x");
  await expect(page.getByText("2 in a row!")).toBeVisible();
  await page.clock.runFor(61_000);
  await expect(page.getByText("Speed Round Results")).toBeVisible();
  await expect(page.getByText(/^[\d.]+x$/)).toHaveText(["1.5x"]); // a number with an x is always a payout
});

test("speed: leaving right after a trade does not empty the next page", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/speed");
  await page.getByRole("button", { name: "GO!" }).click();
  await long(page).click();
  await expect(page.getByText("Loading next...")).toBeVisible();
  await goTo(page, "Play");
  await expect(long(page)).toBeVisible();
  await page.waitForTimeout(1000); // longer than the pause between two speed trades
  await expect(long(page)).toBeVisible();
});

test("play: bet size and leverage are remembered", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/play");
  await page.getByRole("button", { name: /^Bet/ }).click();
  await page.getByRole("button", { name: "25%" }).click();
  await page.getByRole("button", { name: "3x" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await goTo(page, "Daily");
  await goTo(page, "Play");
  await expect(page.getByRole("button", { name: "Bet $2,500.00 · 3x leverage" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Bet $2,500.00 · 3x leverage" })).toBeVisible();
});

test("a phone on its side is asked to rotate, however wide it is", async ({ browser, baseURL }) => {
  const sizes = [
    { width: 667, height: 375, asked: true },
    { width: 956, height: 440, asked: true },
    { width: 390, height: 844, asked: false },
    { width: 360, height: 300, asked: false }, // upright, with the keyboard open
  ];
  for (const { width, height, asked } of sizes) {
    const context = await browser.newContext({ baseURL, viewport: { width, height }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    await page.goto("/learn");
    await expect(page.getByText("Learn to Trade")).toBeAttached();
    await expect(page.getByText("Rotate Your Device")).toBeVisible({ visible: asked });
    await context.close();
  }
});

test("the offline copy is used only without a connection", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, serviceWorkers: "allow" });
  const page = await context.newPage();
  await page.goto("/learn");
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
  const icon = () => page.evaluate(() => fetch("/icons/icon.svg").then((response) => response.text()));
  // An old version left in the cache must not hide the current one
  await page.evaluate(async () => {
    for (const name of await caches.keys()) await (await caches.open(name)).put("/icons/icon.svg", new Response("old"));
  });
  expect(await icon()).toContain("<svg");
  await page.reload(); // keeps the page and its scripts
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await icon()).toContain("<svg");
  await context.close();
});
