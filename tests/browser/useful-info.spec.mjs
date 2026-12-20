import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const { usefulInfo } = JSON.parse(await readFile(new URL("../../_data/site-settings.json", import.meta.url), "utf8"));
test.skip(!usefulInfo.enabled, "Useful Info disabled in settings");

const forecast = {
  current: { temperature_2m: 3.5, apparent_temperature: 0, weather_code: 61 },
  daily: {
    temperature_2m_min: [-1, 3, 4],
    temperature_2m_max: [6, 8, 10],
    precipitation_probability_max: [0, 45, null],
    sunrise: ["2026-01-02T08:00"],
    sunset: ["2026-01-02T16:25"],
  },
};
const targets = usefulInfo.targetCurrencies;
const rates = Object.fromEntries(targets.map((code, i) => [code, (i + 1) * 2]));

for (const [width, prefix] of [
  [320, ""],
  [390, "/ko"],
  [1280, ""],
]) {
  test(`Useful Info clocks, forecast and local conversions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: width === 320 ? "dark" : "light" });
    await page.clock.setFixedTime(new Date("2026-01-02T18:05:00Z"));
    const external = [];
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "127.0.0.1") return route.continue();
      external.push(url);
      if (url.hostname === "api.open-meteo.com") return route.fulfill({ json: forecast });
      if (url.hostname === "api.frankfurter.dev") return route.fulfill({ json: { base: usefulInfo.baseCurrency, rates, date: "2026-01-02" } });
      return route.abort();
    });
    await page.goto(prefix + "/resources/useful-info/");
    await expect(page.locator("[data-zone] time")).toHaveText(["10:05", "13:05", "03:05"]);
    await expect(page.locator('[data-zone="Asia/Seoul"] small')).toContainText("3");
    await expect(page.locator("[data-weather-desc]")).toHaveText(prefix ? "약한 비" : "Light rain");
    await expect(page.locator("[data-sun]")).toContainText("08:00");
    await expect(page.locator("tbody td:last-child")).toHaveText(["0%", "45%", "–"]);
    await expect(page.locator("[data-rates-date]")).toContainText("2026-01-02");
    const selector = page.getByRole("combobox");
    const amount = page.getByRole("spinbutton");
    await selector.selectOption(usefulInfo.baseCurrency);
    await amount.fill("12.5");
    const result = (code) => page.locator(`[data-currency="${code}"] strong`);
    await expect(result(targets[0])).toHaveText(/^25(\.00)?$/);
    await selector.selectOption(targets[0]);
    await amount.fill("3000");
    await expect(result(usefulInfo.baseCurrency)).toHaveText(/^1,500(\.00)?$/);
    await amount.fill("");
    await expect(result(usefulInfo.baseCurrency)).toHaveText("–");
    expect(external).toHaveLength(2);
    const weather = external.find((url) => url.hostname === "api.open-meteo.com");
    expect(weather.searchParams.get("latitude")).toBe(String(usefulInfo.latitude));
    expect(weather.searchParams.get("forecast_days")).toBe("3");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    // Catch grids that spill into the page margin even when the viewport does not scroll.
    expect(await page.locator("[data-useful-info] .live").evaluate((grid) => grid.scrollWidth <= grid.clientWidth)).toBe(true);
    expect(await page.locator(".resource-tabs a").evaluateAll((links) => new Set(links.map((link) => link.offsetTop)).size)).toBe(1);
  });
}

test("Missing weather and primary rates leave the alternate rates usable", async ({ page }) => {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1") return route.continue();
    if (url.pathname === "/v2/rates")
      return route.fulfill({ json: targets.map((quote) => ({ base: usefulInfo.baseCurrency, quote, rate: 2, date: "2026-01-02" })) });
    return route.abort();
  });
  await page.goto("/ko/resources/useful-info/");
  await expect(page.locator("[data-weather]")).toContainText("날씨를 불러올 수 없습니다");
  await expect(page.getByRole("spinbutton")).toBeVisible();
});

test("Clocks and official travel links work when both services fail", async ({ page }) => {
  await page.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort()));
  await page.goto("/resources/useful-info/");
  await expect(page.locator("[data-weather]")).toContainText("Weather unavailable");
  await expect(page.locator("[data-exchange]")).toContainText("Exchange rates unavailable");
  await expect(page.locator("[data-zone] time").first()).toHaveText(/^\d\d:\d\d$/);
  await expect(page.locator(".travel a[rel~=noreferrer]")).toHaveCount(4);
});
