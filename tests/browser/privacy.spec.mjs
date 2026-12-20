import { test, expect } from "@playwright/test";

const origin = "https://yonayonay.github.io";
const tracker = "https://cloud.umami.is/script.js";
const videoPath = "/ko/blog/category/useful-tips/in-canada/warren-and-billinaire/";
const playerUrl = "https://www.youtube-nocookie.com/embed/2MHIcabnjrA?start=5171";

// Serve the built site under its public hostname, without allowing any network traffic off the test server.
async function fixture(page) {
  const external = [];
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) {
      const response = await route.fetch({ url: "http://127.0.0.1:4321" + url.pathname + url.search });
      return route.fulfill({ response });
    }
    external.push(url.href);
    if (url.href === tracker) return route.fulfill({ contentType: "application/javascript", body: "" });
    if (url.hostname === "www.youtube-nocookie.com") return route.fulfill({ contentType: "text/html", body: "Video" });
    return route.abort();
  });
  return external;
}

for (const signal of ["dnt", "gpc", "none"]) {
  test(`Umami and external media requests under ${signal}`, async ({ page }) => {
    const external = await fixture(page);
    await page.addInitScript((signal) => {
      Object.defineProperty(navigator, "doNotTrack", { get: () => (signal === "dnt" ? "1" : null) });
      Object.defineProperty(navigator, "globalPrivacyControl", { get: () => signal === "gpc" });
    }, signal);
    const analytics = signal === "none" ? [tracker] : [];
    for (const path of ["/", "/ko/", "/ko/blog/", "/blog/search/#q=pen"]) {
      external.length = 0;
      await page.goto(origin + path);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      expect(external).toEqual(analytics);
      await expect(page.locator("iframe, img[src*='ytimg.com']")).toHaveCount(0);
    }
    external.length = 0;
    await page.goto(origin + videoPath);
    const player = page.locator("iframe.youtube-player");
    await player.scrollIntoViewIfNeeded();
    await expect(player.contentFrame().getByText("Video")).toBeVisible();
    expect(external.sort()).toEqual([...analytics, playerUrl].sort());
    if (signal === "none") {
      await expect(page.locator("script[data-website-id]")).toHaveAttribute("data-exclude-search", "true");
      await expect(page.locator("script[data-website-id]")).toHaveAttribute("data-exclude-hash", "true");
    }
  });
}

test.describe("mobile privacy", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 740 } });

  test("the privacy-enhanced player loads without a tap or autoplay and preserves the timestamp and width", async ({ page }) => {
    const requests = await fixture(page);
    await page.goto(origin + videoPath);
    const direct = page.getByRole("link", { name: "YouTube에서 1:26:11부터 보기" });
    await expect(direct).toHaveAttribute("href", "https://youtu.be/2MHIcabnjrA?t=5171");
    const frame = page.locator("iframe.youtube-player");
    await frame.scrollIntoViewIfNeeded();
    await expect(frame.contentFrame().getByText("Video")).toBeVisible();
    await expect(frame).toHaveAttribute("src", playerUrl);
    await expect(frame).toHaveAttribute("loading", "lazy");
    await expect(frame).not.toHaveAttribute("allow", /autoplay/);
    expect(requests).toContain(playerUrl);
    const rect = await frame.boundingBox();
    expect(rect.width).toBeLessThanOrEqual(320);
    expect(rect.width).toBeGreaterThanOrEqual(200);
    expect(rect.height).toBeGreaterThanOrEqual(200);
    const beginning = playerUrl.split("?")[0];
    const loaded = page.waitForRequest(beginning);
    const restart = page.getByRole("button", { name: "처음부터" });
    expect((await restart.boundingBox()).y).toBeCloseTo((await direct.boundingBox()).y);
    await restart.tap();
    await loaded;
    await expect(frame).toHaveAttribute("src", beginning);
    await expect(direct).toHaveAttribute("href", "https://youtu.be/2MHIcabnjrA?t=5171");
    const restore = page.getByRole("button", { name: "지정 시점" });
    expect((await restore.boundingBox()).y).toBeCloseTo((await direct.boundingBox()).y);
    await restore.tap();
    await expect(frame).toHaveAttribute("src", playerUrl);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.goto(origin + "/blog/category/life-thoughts/opinions-is-my-own/sell-me-this-pen/");
    await expect(page.locator(".youtube-actions button")).toHaveCount(0);
    await expect(page.locator(".youtube-preview")).toHaveText("Open on YouTube ↗");
    await expect(frame).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/nCfntaYBeqs");
    await expect(frame).toHaveAttribute("width", "800");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test("both privacy notices explain that the player connects before playback", async ({ page }) => {
    const requests = await fixture(page);
    for (const [path, notice] of [
      ["/ko/privacy/", "재생 버튼을 누르기 전에도"],
      ["/privacy/", "even before you press play"],
    ]) {
      await page.goto(origin + path);
      await expect(page.locator("main")).toContainText(notice);
      await expect(page.locator("main a[href*='support.google.com/youtube/answer/171780']")).toBeVisible();
      expect(requests.every((url) => url === tracker)).toBe(true);
    }
  });

  test("search links keep new queries off the network through reload, navigation and history", async ({ page }) => {
    const requests = [];
    await fixture(page);
    page.on("request", (request) => requests.push(request.url(), request.headers().referer || ""));
    const query = "C++ & privacyCheck #한글";
    const box = page.getByRole("searchbox");
    await page.goto(origin + "/ko/");
    await box.fill(query);
    await box.press("Enter");
    await expect(page).toHaveURL(/\/ko\/blog\/search\/#q=/);
    await page.reload();
    await expect(box).toHaveValue(query);
    await box.fill("파이썬");
    await expect(page.locator("#blog-search-meta")).toContainText("파이썬");
    await page.goBack();
    await expect(box).toHaveValue(query);
    await page.goForward();
    await expect(box).toHaveValue("파이썬");
    await page.locator("#blog-search-results h2 a").first().click();
    await expect(page.locator(".post-body")).toBeVisible();
    expect(requests.filter((value) => /[?&]q=|privacyCheck/i.test(value))).toEqual([]);
    await page.goto(origin + "/blog/search/?q=IELTS");
    await expect(page).toHaveURL(origin + "/blog/search/#q=IELTS");
    await expect(box).toHaveValue("IELTS");
    await expect(page.locator("#blog-search-results h2").first()).toContainText(/IELTS/i);
  });
});
