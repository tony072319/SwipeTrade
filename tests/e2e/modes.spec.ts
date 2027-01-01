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

const long = (page: Page) => page.getByRole("button", { name: /LONG/ });
const next = (page: Page) => page.getByRole("button", { name: "Next Trade" });

test("play: the reveal finishes and the trade is recorded once", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/play");
  await long(page).click();
  await expect(next(page)).toBeVisible({ timeout: 15_000 });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("swipetrade-portfolio")!).state);
  expect(saved.totalTrades).toBe(1);
  expect(saved.balance).toBeGreaterThan(10_000);
});

test("play: changing timeframe after a trade does not show the prefetched chart", async ({ page }) => {
  const requests = await mockMarket(page);
  await page.goto("/play");
  await page.getByRole("button", { name: "1 Hour" }).click();
  await long(page).click();
  await page.getByRole("button", { name: /Skip/ }).click();
  await next(page).click();
  await page.getByRole("button", { name: "1 Day", exact: true }).click();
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

test("daily: every round shows its result, and round 10 ends the challenge", async ({ page }) => {
  test.setTimeout(60_000);
  const requests = await mockMarket(page);
  await page.goto("/daily");
  await page.getByRole("button", { name: "Start Challenge" }).click();

  for (let round = 1; round <= 10; round++) {
    await expect(page.getByText(`${round}/10`).first()).toBeVisible();
    await long(page).click();
    // Let the first reveal play out in full
    if (round > 1) await page.getByRole("button", { name: /Skip/ }).click();
    await expect(next(page)).toBeVisible({ timeout: 15_000 });
    if (round === 1) {
      await page.waitForTimeout(1000);
      await expect(next(page)).toBeVisible();
    }
    await next(page).click();
  }

  await expect(page.getByText("Challenge Complete!")).toBeVisible();
  await expect(page.getByText("10/10 trades won")).toBeVisible();
  expect(requests.map((r) => r.searchParams.get("round"))).toEqual([..."0123456789"]);
});

test("speed: trades complete and the next chart loads", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/speed");
  await page.getByRole("button", { name: "GO!" }).click();
  await long(page).click();
  await expect(page.getByText("Loading next...")).toBeVisible({ timeout: 10_000 });
  await expect(long(page)).toBeVisible();
});

test("challenges: a scenario reaches its result", async ({ page }) => {
  await mockMarket(page);
  await page.goto("/challenges");
  await page.getByText("Ride the Trend").click();
  await long(page).click();
  await expect(next(page)).toBeVisible({ timeout: 15_000 });
});

test("a failed request shows an error that can be retried", async ({ page }) => {
  await mockMarket(page);
  let fail = true;
  await page.route("**/api/charts*", (route) =>
    fail ? route.fulfill({ status: 502, json: { error: "No market data" } }) : route.fallback(),
  );
  await page.goto("/daily");
  await page.getByRole("button", { name: "Start Challenge" }).click();
  await expect(page.getByText("No market data")).toBeVisible();
  fail = false;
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
