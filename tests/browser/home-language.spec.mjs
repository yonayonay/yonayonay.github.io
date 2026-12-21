import { expect, test } from "@playwright/test";

test.describe("Korean browser", () => {
  test.use({ locale: "ko-KR", viewport: { width: 390, height: 844 } });

  test("only the root follows browser language and keeps query and fragment", async ({ page }) => {
    await page.goto("/?source=test#intro");
    await expect(page).toHaveURL(/\/ko\/\?source=test#intro$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "ko");
    await page.goto("/blog/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.locator(".site-title").click();
    await expect(page).toHaveURL("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.goto("/admin/");
    await expect(page.locator("#login-link")).toBeVisible();
  });

  test("a manual EN choice wins on return without overriding Korean links", async ({ page }) => {
    await page.goto("/ko/");
    await page.locator(".language-option", { hasText: "EN" }).click();
    await expect(page).toHaveURL("/");
    await page.goto("/ko/about/");
    await expect(page.locator("html")).toHaveAttribute("lang", "ko");
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("language links still work when storage is blocked", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new Error("storage disabled");
        },
      });
    });
    await page.goto("/");
    await expect(page).toHaveURL("/ko/");
    await page.locator(".language-option", { hasText: "EN" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test.describe("Other browser languages", () => {
  test.use({ locale: "fr-CA" });
  test("remember an early choice without waiting for JavaScript modules", async ({ page }) => {
    await page.route("**/_astro/*.js", (route) => route.abort());
    await page.goto("/");
    await page.locator(".language-option", { hasText: "KR" }).click();
    await expect(page).toHaveURL("/ko/");
    await expect.poll(() => page.evaluate(() => localStorage.getItem("home-language"))).toBe("ko");
  });

  test("default to EN and remember a manual KR choice only on the root", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.locator(".language-option", { hasText: "KR" }).click();
    await expect(page).toHaveURL("/ko/");
    await page.goto("/about/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.goto("/");
    await expect(page).toHaveURL("/ko/");
  });
});
