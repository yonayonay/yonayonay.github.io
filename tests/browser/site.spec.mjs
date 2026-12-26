import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  // Keep production analytics and other external services out of fixture runs.
  await page.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort()));
});

async function accessible(page) {
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect
    .soft(
      result.violations.map(({ id, impact, nodes }) => ({
        id,
        impact,
        nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
      })),
      page.url()
    )
    .toEqual([]);
}

for (const width of [390, 1280]) {
  for (const colorScheme of ["light", "dark"]) {
    test(`public navigation, search and accessibility at ${width}px in ${colorScheme}`, async ({ page, request }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width, height: 844 });
      for (const route of ["/", "/ko/", "/ko/blog/", "/ko/about/", "/ko/books/", "/ko/projects/", "/ko/resources/", "/ko/privacy/", "/admin/"]) {
        await page.goto(route);
        if (route === "/admin/") await expect(page.locator("#login-screen")).toBeVisible();
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await accessible(page);
      }
      await page.goto("/ko/blog/");
      if (width === 390) {
        await page.getByRole("button", { name: "Open navigation menu" }).click();
        await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
        await page.getByRole("button", { name: "Close navigation menu" }).click();
      }
      const query = "파이썬";
      const index = await (await request.get("/ko/blog/search-index.json")).json();
      const expectedUrls = index
        .filter((post) => [post.title, post.description, post.content, ...post.tags, ...post.categories].some((field) => field.includes(query)))
        .map((post) => new URL(post.href, page.url()).href)
        .sort();
      await page.getByRole("searchbox").fill(query);
      const resultLinks = page.locator("#blog-inline-search-results h2 > a");
      await expect.poll(() => resultLinks.evaluateAll((links) => links.map((link) => link.href).sort())).toEqual(expectedUrls);
      await accessible(page);
      await test.info().attach(`blog-${width}-${colorScheme}`, { body: await page.screenshot(), contentType: "image/png" });
      // Two posts can share a title, and the thumbnail can have the same accessible name.
      const article = index.find((post) => !post.external && post.title.includes(query));
      expect(article).toBeDefined();
      const url = new URL(article.href, page.url()).href;
      const link = page.locator(`#blog-inline-search-results h2 > a[href="${url}"]`);
      await expect(link).toHaveText(article.title);
      await link.click();
      await expect(page).toHaveURL(url);
      await expect(page.locator("h1")).toHaveText(article.title);
      await accessible(page);
    });
  }
}

test("the post outline stays on the right while reading and collapses above the article on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1470, height: 837 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/ko/blog/2026/2026-half-retrospect/");
  const desktop = page.getByRole("navigation", { name: "목차" });
  const mobile = page.locator(".post-outline-mobile");
  const headings = page.locator(".post-body h2");
  await expect(mobile).toBeHidden();
  await expect(desktop.getByRole("link")).toHaveText(await headings.allTextContents());
  const body = await page.locator(".post-body").boundingBox();
  expect((await desktop.boundingBox()).x).toBeGreaterThan(body.x + body.width);
  await desktop.getByRole("link").nth(1).click();
  await expect(headings.nth(1)).toBeInViewport();
  const current = desktop.locator('a[aria-current="location"]');
  await expect(current).toHaveText(await headings.nth(1).innerText());
  await expect(desktop).toBeInViewport({ ratio: 1 });
  const top = (await desktop.boundingBox()).y;
  expect(top).toBeGreaterThanOrEqual((await page.locator(".site-header").boundingBox()).height);
  const share = page.locator(".post-sidebar [data-share-open]");
  await expect(share).toBeInViewport({ ratio: 1 });
  const shareTop = (await share.boundingBox()).y;
  expect(shareTop).toBeLessThan(top);
  await page.evaluate(() => window.scrollBy(0, 400));
  expect((await desktop.boundingBox()).y).toBe(top);
  expect((await share.boundingBox()).y).toBe(shareTop);
  const anchoredUrl = page.url();
  await page.mouse.move(100, 300);
  await headings.nth(2).evaluate((heading) => window.scrollBy(0, heading.getBoundingClientRect().top - 100));
  await expect(current).toHaveText(await headings.nth(2).innerText());
  await expect(page).toHaveURL(anchoredUrl);
  await test.info().attach("desktop-outline", { body: await page.screenshot(), contentType: "image/png" });
  await page.evaluate(() => window.scrollBy(0, -300));
  await expect(current).toHaveText(await headings.nth(1).innerText());
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(current).toHaveText(await headings.last().innerText());
  await page.evaluate(() => window.scrollBy(0, -100));
  await expect(current).toHaveText(await headings.nth(-2).innerText());
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(current).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(desktop).toBeHidden();
  await expect(mobile).toHaveJSProperty("open", false);
  await mobile.locator("summary").click();
  await expect(mobile.getByRole("link")).toHaveText(await headings.allTextContents());
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await test.info().attach("mobile-outline", { body: await page.screenshot(), contentType: "image/png" });
  await mobile.getByRole("link").nth(2).click();
  await expect(headings.nth(2)).toBeInViewport();
  await expect(page.locator(".site-header [data-share-open]")).toBeInViewport({ ratio: 1 });
});

test("a long outline scrolls independently on a short desktop screen", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto("/blog/2026/python/");
  const outline = page.getByRole("navigation", { name: "Contents", exact: true });
  const current = outline.locator('a[aria-current="location"]');
  const headings = page.locator(".post-body h2");
  await headings.last().evaluate((heading) => heading.scrollIntoView());
  await expect(headings.last()).toBeInViewport();
  await expect(current).toHaveText(await headings.last().innerText());
  await expect(outline.getByRole("heading")).toBeInViewport({ ratio: 1 });
  await expect(outline.getByRole("link").last()).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".post-recommendations h2")).toBeInViewport({ ratio: 1 });
  await test.info().attach("long-outline", { body: await page.screenshot(), contentType: "image/png" });
  await headings.first().evaluate((heading) => heading.scrollIntoView());
  await expect(current).toHaveText(await headings.first().innerText());
  await expect(current).toBeInViewport({ ratio: 1 });
  await outline.getByRole("link").last().click();
  await expect(headings.last()).toBeInViewport();
  await expect(current).toHaveText(await headings.last().innerText());
});

test("a photo post shows its artwork, footer tags and six related Korean posts", async ({ page, request }) => {
  const index = await (await request.get("/ko/blog/search-index.json")).json();
  const article = index.find((post) => !post.external && !post.hasVideo && post.gallery.length && post.tags.length);
  await page.goto(article.href);
  await expect(page.locator(".post-header-image")).toHaveAttribute("src", article.gallery[0]);
  await expect(page.locator(".post-header .tags")).toHaveCount(0);
  await expect(page.locator(".post-body + .post-subscribe ~ .post-tags a")).toHaveText(
    article.tags.map((tag) => (tag.startsWith("#") ? tag : `#${tag}`))
  );
  const links = page.locator(".post-recommendations li a");
  await expect(links).toHaveCount(6);
  const urls = await links.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
  expect(new Set(urls).size).toBe(6);
  expect(urls).not.toContain(article.href);
  const tags = new Set(article.tags.map((tag) => tag.trim().normalize("NFC").toLowerCase()));
  const related = index.filter(
    (post) =>
      post.href !== article.href &&
      (post.categories.some((category) => article.categories.includes(category)) ||
        post.tags.some((tag) => tags.has(tag.trim().normalize("NFC").toLowerCase())))
  );
  const matches = new Set(related.map((post) => post.href));
  expect(urls.slice(0, Math.min(6, matches.size)).every((url) => matches.has(url))).toBe(true);
});

test.describe("mobile RSS subscriptions", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 640 } });
  for (const prefix of ["/ko/", "/"]) {
    test(`RSS links, copying and manual fallback for ${prefix}`, async ({ page, request }) => {
      const feed = `${prefix}rss.xml`;
      const url = new URL(feed, "https://yonayonay.github.io").href;
      const korean = prefix === "/ko/";
      const label = korean ? "RSS 구독" : "Subscribe via RSS";
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "clipboard", {
          value: {
            writeText: async (value) => {
              if (window.copiedFeed) throw new Error("Clipboard blocked");
              window.copiedFeed = value;
            },
          },
        });
      });
      for (const path of ["", "blog/", "blog/search/"]) {
        await page.goto(prefix + path);
        await expect(page.locator(".blog-heading").getByRole("link", { name: label })).toHaveAttribute("href", feed);
        const footerFeed = page.locator("footer").getByRole("link", { name: "RSS", exact: true });
        await expect(footerFeed).toHaveText("RSS");
        await expect(footerFeed).toHaveAttribute("href", feed);
      }
      const index = await (await request.get(`${prefix}blog/search-index.json`)).json();
      await page.goto(index.find((post) => !post.external).href);
      const card = page.locator(".post-body + .post-subscribe");
      const copy = card.getByRole("button");
      await expect(card.getByRole("link")).toHaveAttribute("href", feed);
      await expect(copy).toHaveText(korean ? "RSS 주소 복사" : "Copy RSS URL");
      await copy.tap();
      await expect(card.getByRole("status")).toHaveText(korean ? "복사되었습니다 ✓" : "Copied ✓");
      expect(await page.evaluate(() => window.copiedFeed)).toBe(url);
      await copy.tap();
      await expect(card.getByRole("textbox")).toHaveValue(url);
      await expect(card.getByRole("textbox")).toBeFocused();
      expect(await card.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    });
  }
});

test.describe("mobile footer tags", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 640 } });
  test("tapping a tag opens only posts carrying that exact tag", async ({ page, request }) => {
    const index = await (await request.get("/ko/blog/search-index.json")).json();
    const articles = index.filter((post) => !post.external && post.tags.length);
    const article = articles.find((post) => post.tags.some((tag) => tag.includes(" "))) ?? articles[0];
    const tag = article.tags.find((tag) => tag.includes(" ")) ?? article.tags[0];
    const tagKey = (text) => text.trim().normalize("NFC").toLowerCase();
    const expected = index.filter((post) => post.tags.some((value) => tagKey(value) === tagKey(tag))).map((post) => post.href);
    await page.goto(article.href);
    const label = tag.startsWith("#") ? tag : `#${tag}`;
    const tags = page.getByRole("navigation", { name: "글 태그" });
    const link = tags.getByRole("link", { name: label, exact: true }).first();
    await link.scrollIntoViewIfNeeded();
    expect(
      await tags.locator("a").evaluateAll((nodes) =>
        nodes.every((node) => {
          const box = node.getBoundingClientRect();
          return box.height >= 44 && box.width >= 44 && box.left >= 0 && box.right <= innerWidth;
        })
      )
    ).toBe(true);
    await link.tap();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(label);
    const matches = page.locator("#blog-search-results h2 a");
    await expect(page.locator("#blog-search-meta")).toContainText(`${label} 태그가 붙은 글 · ${expected.length}편`);
    expect(await matches.evaluateAll((nodes) => nodes.map((node) => node.href).sort())).toEqual(
      expected.map((href) => new URL(href, page.url()).href).sort()
    );
    await page.getByRole("searchbox").fill("파이썬");
    expect(new URL(page.url()).searchParams.has("tag")).toBe(false);
  });
});

test("blog search keeps text entered while the index is loading", async ({ page }) => {
  const pending = page.waitForRequest("**/ko/blog/search-index.json");
  let releaseIndex;
  const gate = new Promise((resolve) => {
    releaseIndex = resolve;
  });
  await page.route("**/ko/blog/search-index.json", async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/ko/blog/", { waitUntil: "domcontentloaded" });
  await pending;
  try {
    await page.getByRole("searchbox").fill("파이썬");
  } finally {
    releaseIndex();
  }
  await expect(page.locator("#blog-inline-search-meta")).toContainText("파이썬");
  await expect(page.getByRole("searchbox")).toHaveValue("파이썬");
  expect(new URLSearchParams(new URL(page.url()).hash.slice(1)).get("q")).toBe("파이썬");
  expect(new URL(page.url()).search).toBe("");
});

test("only the selected blog group shows its subcategories, including on paginated lists", async ({ page, request }) => {
  const all = "/ko/blog/";
  const group = `${all}category/study-log/`;
  const index = await (await request.get(`${all}search-index.json`)).json();
  const childPaths = [
    ...new Set(index.flatMap((post) => post.categoryPaths.map(({ href }) => href)).filter((href) => href.startsWith(group) && href !== group)),
  ].sort();
  await page.goto(all);
  const tabs = page.getByRole("navigation", { name: "주요 카테고리" });
  const children = page.getByRole("navigation", { name: "공부 기록 하위 카테고리" });
  await expect(page.locator(".blog-subcategories")).toHaveCount(0);
  await tabs.getByRole("link", { name: "공부 기록" }).click();
  await expect(children).toBeVisible();
  expect(await children.locator("a").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")).sort())).toEqual(childPaths);
  const pagination = page.locator('.pagination-link[href$="/page-2/"]').first();
  if (await pagination.count()) {
    await pagination.click();
    await expect(children).toBeVisible();
  }
  await children.locator("a").first().click();
  expect(await children.locator('[aria-current="page"]').getAttribute("href")).toBe(new URL(page.url()).pathname);
  await tabs.getByRole("link", { name: /전체 글/ }).click();
  await expect(page.locator(".blog-subcategories")).toHaveCount(0);
});

test("post breadcrumbs navigate independently to all posts, the parent group and the child category", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const article = "/ko/blog/2026/python-duck-typing/";
  const parent = "/ko/blog/category/study-log/";
  const child = `${parent}dev/`;
  const index = await (await request.get("/ko/blog/search-index.json")).json();
  const expectedParent = index.filter((post) => post.categoryPaths.some((path) => path.href.startsWith(parent))).map((post) => post.href);
  const expectedChild = index.filter((post) => post.categoryPaths.some((path) => path.href === child)).map((post) => post.href);
  expect(expectedParent.length).toBeGreaterThan(expectedChild.length);

  async function listedPosts() {
    const links = () => page.locator(".post-card-content h2 > a").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
    const posts = await links();
    const pages = await page
      .locator(".pagination-link[href]")
      .evaluateAll((nodes) => [...new Set(nodes.map((node) => node.getAttribute("href")))].filter((href) => /\/page-\d+\/$/.test(href)));
    for (const path of pages) {
      await page.goto(path);
      posts.push(...(await links()));
    }
    return posts.sort();
  }

  await page.goto(article);
  const breadcrumbs = page.locator(".post-breadcrumbs a");
  await expect(breadcrumbs).toHaveCount(3);
  await expect(breadcrumbs.nth(0)).toHaveAttribute("href", "/ko/blog/");
  await expect(breadcrumbs.nth(1)).toHaveAttribute("href", parent);
  await expect(breadcrumbs.nth(2)).toHaveAttribute("href", child);
  await test.info().attach("independent-category-breadcrumbs", { body: await page.screenshot(), contentType: "image/png" });
  await breadcrumbs.nth(1).click();
  await expect(page).toHaveURL(new URL(parent, page.url()).href);
  expect(await listedPosts()).toEqual(expectedParent.sort());

  await page.goto(article);
  await breadcrumbs.nth(2).click();
  await expect(page).toHaveURL(new URL(child, page.url()).href);
  expect(await listedPosts()).toEqual(expectedChild.sort());

  await page.goto(article);
  await breadcrumbs.nth(0).click();
  await expect(page).toHaveURL(/\/ko\/blog\/$/);
  expect(await listedPosts()).toEqual(index.map((post) => post.href).sort());
});

for (const width of [320, 390, 1280]) {
  test(`sticky sharing opens, copies and restores focus without an outline at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async (value) => (window.copiedPostUrl = value) } });
    });
    await page.goto("/ko/blog/2026/python-duck-typing/");
    const share = page.getByRole("button", { name: "공유하기", exact: true });
    await expect(share).toHaveCount(1);
    await expect(share).toHaveText("공유하기");
    await expect(page.locator(".post-outline-desktop")).toHaveCount(0);
    await expect(page.locator(width > 840 ? ".post-sidebar [data-share-open]" : ".site-header [data-share-open]")).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 750));
    await expect(share).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".post-reader-actions")).toHaveCount(0);
    await expect(page.locator("[data-post-share] > [data-share-copy]")).toHaveCount(0);
    await expect(page.locator(".post-breadcrumbs a")).toHaveCount(3);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await test.info().attach(`post-sharing-${width}`, { body: await page.screenshot(), contentType: "image/png" });

    await share.click();
    const dialog = page.getByRole("dialog", { name: "이 글 공유하기" });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(".post-share-post-title")).toHaveText(await page.locator("h1").innerText());
    expect(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    await test.info().attach(`share-dialog-${width}`, { body: await page.screenshot(), contentType: "image/png" });
    await accessible(page);
    const canonical = await page.locator("[data-post-share]").getAttribute("data-share-url");
    await dialog.getByRole("button", { name: "링크 복사" }).click();
    await expect(dialog.getByRole("status")).toHaveText("링크를 복사했습니다.");
    expect(await page.evaluate(() => window.copiedPostUrl)).toBe(canonical);
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(share).toBeFocused();
  });
}

test("search rejects executable URLs while preserving ordinary links and text", async ({ page }) => {
  const title = 'security <img src=x onerror="window.searchXss=true">';
  const post = {
    title,
    description: "security regression",
    content: "security regression",
    tags: [],
    categories: [],
    dateLabel: "2026-10-13",
    readMinutes: 1,
    categoryPaths: [{ href: "javascript:window.searchXss=true", label: "unsafe category" }],
  };
  await page.route("**/search-index.json", (route) =>
    route.fulfill({
      json: [
        { ...post, href: "java\nscript:window.searchXss=true", thumbnail: "data:image/svg+xml,<svg onload=alert(1)>" },
        { ...post, href: "/ko/about/", gallery: ["javascript:alert(1)"] },
        { ...post, href: "https://example.com/article", thumbnail: "/assets/img/prof_pic.jpg", external: true },
      ],
    })
  );
  await page.goto("/ko/blog/");
  await page.getByRole("searchbox").fill("security");
  const results = page.locator("#blog-inline-search-results");
  await expect(results.locator("li")).toHaveCount(3);
  await expect(results.locator("h2 a").first()).toHaveAttribute("href", "#");
  await expect(results.locator("h2 a").nth(1)).toHaveAttribute("href", "http://127.0.0.1:4321/ko/about/");
  await expect(results.locator("h2 a").nth(2)).toHaveAttribute("href", "https://example.com/article");
  await expect(results.locator("img")).toHaveCount(1);
  await expect(results.locator("h2 a").first()).toHaveText(title);
  await expect(results.locator(".post-card-categories a")).toHaveCount(0);
  await results.locator("h2 a").first().click();
  expect(await page.evaluate(() => window.searchXss)).toBeUndefined();
  await page.getByRole("searchbox").fill("");
  await expect(results.locator("h2 a").first()).not.toHaveText(title);
});

test("admin centers the login and restores it in a new tab until logout", async ({ page, context }) => {
  await page.goto("/admin/");
  const login = page.getByRole("link", { name: "GitHub로 로그인" });
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(login).toBeVisible();
    await expect(page.locator(".writer-header")).toBeHidden();
    const heading = await page.getByRole("heading", { name: "관리자 로그인" }).boundingBox();
    const button = await login.boundingBox();
    expect(Math.abs(button.x + button.width / 2 - viewport.width / 2)).toBeLessThan(1);
    expect(Math.abs((heading.y + button.y + button.height) / 2 - viewport.height / 2)).toBeLessThan(1);
  }
  await accessible(page);
  await login.click();
  await expect(page.locator("#workspace")).toBeVisible();
  await page.close();

  const reopened = await context.newPage();
  await reopened.goto("/admin/");
  await expect(reopened.locator("#workspace")).toBeVisible();
  await reopened.locator("#logout").click();
  await expect(reopened.getByRole("link", { name: "GitHub로 로그인" })).toBeVisible();
  await reopened.reload();
  await expect(reopened.getByRole("link", { name: "GitHub로 로그인" })).toBeVisible();
});

test("admin can collapse and restore the content list on desktop and mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/admin/");
  await page.getByRole("link", { name: "GitHub로 로그인" }).click();
  const library = page.locator("#library");
  const toggle = page.locator("#library-toggle");
  const editor = page.locator(".writing-area");
  await expect(library).toBeVisible();
  await page.locator("#search").fill("기록");
  const initialWidth = (await editor.boundingBox()).width;
  await toggle.press("Enter");
  await expect(library).toBeHidden();
  await expect(toggle).toHaveAccessibleName("목록 펼치기");
  expect((await editor.boundingBox()).width).toBeGreaterThan(initialWidth);
  await page.reload();
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.locator("#manage-books").click();
  await expect(page.locator("#workspace")).toHaveAttribute("data-collection", "books");
  await expect(library).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await toggle.click();
  await expect(library).toBeVisible();
  await page.locator("#search").fill("독서");
  await toggle.click();
  await expect(library).toBeHidden();
  await toggle.click();
  await expect(page.locator("#search")).toHaveValue("독서");
  await page.locator("#nav-more").click();
  await page.locator("#manage-categories").click();
  await expect(toggle).toBeHidden();
});

test("admin offers separate English and Korean SEO descriptions without changing the visible introduction", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin/");
  await page.getByRole("link", { name: "GitHub로 로그인" }).click();
  await expect(page.locator("#workspace")).toBeVisible();
  await page.locator("#nav-more").click();
  await page.locator("#manage-description").click();
  await expect(page.locator("#seo-description-en")).toHaveValue(/Development learning notes/);
  await expect(page.locator("#seo-description-ko")).toHaveValue(/개발 학습 기록/);
  await expect(page.locator("#blog-description-en")).toHaveValue("1, 2, 3, Let's go!");
  await accessible(page);
  await test.info().attach("admin-seo-descriptions", { body: await page.screenshot({ path: "reports/seo-admin.png" }), contentType: "image/png" });
  await page.locator("#logout").click();
});

test("YouTube loads in public articles, the editor and preview while list cards stay local", async ({ page }) => {
  const videoId = "U0TXIXTzJEY";
  await page.route(`https://www.youtube-nocookie.com/embed/${videoId}*`, (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Video fixture</title><p>Player loaded</p>" })
  );
  async function expectPlayer(selector) {
    const frame = page.locator(selector);
    await frame.scrollIntoViewIfNeeded();
    await expect(frame.contentFrame().getByText("Player loaded")).toBeVisible();
    const bounds = await frame.boundingBox();
    expect(bounds.width / bounds.height).toBeCloseTo(16 / 9, 2);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ko/blog/2026/2026-half-retrospect/");
  await expectPlayer(".post-body iframe.youtube-player");
  await page.goto("/ko/blog/");
  await page.getByRole("searchbox").fill("낙관적 비관주의");
  const videoCard = page.locator('#blog-inline-search-results .post-card-media[href*="optimistic-pessimism"] .post-card-preview--1 img').first();
  await expect(videoCard).toHaveAttribute("src", new URL("/assets/img/posts/covers/dandelion-piano.jpg", page.url()).href);
  await videoCard.scrollIntoViewIfNeeded();
  await expect.poll(() => videoCard.evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator("iframe.youtube-player")).toHaveCount(0);
  await page.goto("/admin/");
  await page.getByRole("link", { name: "GitHub로 로그인" }).click();
  await page.locator("#new-post").click();
  await page.getByRole("button", { name: "영상 추가" }).click();
  await page.locator("#insert-url").fill(`https://youtu.be/${videoId}`);
  await page.locator("#insert-form button[type=submit]").click();
  await expectPlayer("#rich-body iframe.youtube-player");
  await page.getByRole("button", { name: "영상 크기 조정" }).click();
  await page.getByLabel("너비 (px)").fill("210");
  await page.getByLabel("너비 (px)").press("Tab");
  await expect(page.locator("#rich-body iframe")).toHaveCSS("width", "210px");
  await page.locator("#preview-tab").click();
  await expectPlayer("#preview-body iframe.youtube-player");
  await expect(page.locator("#preview-body iframe")).toHaveCSS("width", "210px");
});

async function expectImageRow(row) {
  const images = row.locator("img");
  await expect(images).toHaveCount(2);
  await expect.poll(() => images.evaluateAll((items) => items.every((img) => img.naturalWidth > 0))).toBe(true);
  const [left, right] = await images.evaluateAll((items) => items.map((img) => img.getBoundingClientRect().toJSON()));
  expect(left.width).toBeGreaterThan(0);
  expect(Math.abs(left.width - right.width)).toBeLessThan(1);
  expect(left.top).toBe(right.top);
  expect(right.left).toBeGreaterThan(left.right);
}

async function expectCenteredImage(image) {
  await expect(image).toHaveAttribute("data-image-align", "center");
  const error = await image.evaluate((img) => {
    const box = img.getBoundingClientRect();
    const parent = img.parentElement.getBoundingClientRect();
    return Math.abs(box.left - parent.left - (parent.right - box.right));
  });
  expect(error).toBeLessThan(2);
}

test("real Worker/D1 login, save, publish, unpublish, republish and logout", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin/");
  await page.getByRole("link", { name: "GitHub로 로그인" }).click();
  await expect(page.locator("#workspace")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/$/);
  await expect(page.locator("#new-post")).toBeEnabled();
  await accessible(page);
  await page.locator("#new-post").click();
  await page.getByRole("textbox", { name: "글 본문", exact: true }).fill("서식 편집기 입력 확인");
  await accessible(page);
  await page.locator("#title").fill("브라우저 복구 검증");
  await page.locator("#description").fill("로그인과 발행 흐름을 확인하는 테스트입니다.");
  await page.locator("#content-language").selectOption("en");
  await expect(page.locator("#tags")).toBeVisible();
  await page.locator("#tags").fill("test");
  await page.locator("#slug").fill("browser-smoke");
  await page.getByRole("button", { name: "원문", exact: true }).click();
  await expect(page.locator("#body")).toHaveValue(/서식 편집기 입력 확인/);
  await page.locator("#body").fill("## 복구 검증\n\n비공개 초안 본문입니다.");
  await page.locator("#write-tab").click();
  await page.getByRole("textbox", { name: "글 본문", exact: true }).press("ControlOrMeta+End");
  await page.locator("#image-file").setInputFiles(["tests/browser/fixtures/small.png", "tests/browser/fixtures/large.png"]);
  const editorImages = page.locator("#rich-body img");
  const row = page.locator('#rich-body p[data-image-pair="true"]');
  await expectImageRow(row);
  await editorImages.first().click();
  await page.getByRole("button", { name: "나란히 배치 해제" }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "가운데 정렬" }).click();
  await expect(page.getByRole("button", { name: "가운데 정렬" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "양쪽 정렬" })).toBeDisabled();
  await expectCenteredImage(editorImages.first());
  await page.locator("#source-tab").click();
  await expect(page.locator("#body")).toHaveValue(/data-image-align="center"/);
  await page.locator("#write-tab").click();
  await editorImages.first().click();
  await page.locator("#media-pixels").fill("120");
  await page.locator("#media-pixels").press("Tab");
  await expect(editorImages.first()).toHaveCSS("width", "120px");
  await page.locator("#image-width").selectOption("75");
  await page.locator("#preview-tab").click();
  const single = page.locator('#preview-body img[data-image-width="75"]');
  await expect(single).toBeVisible();
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await expectCenteredImage(single);
  }
  const fraction = await single.evaluate((img) => {
    const parent = img.parentElement;
    const style = getComputedStyle(parent);
    const contentWidth = parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    return img.getBoundingClientRect().width / contentWidth;
  });
  expect(fraction).toBeCloseTo(0.75);
  await page.locator("#write-tab").click();
  await editorImages.first().click();
  await page.getByRole("button", { name: "캡션 추가" }).click();
  await page.keyboard.insertText("첫 번째 사진 설명");
  await expect(page.locator("#rich-body figcaption")).toHaveText("첫 번째 사진 설명");
  await expectCenteredImage(editorImages.first());
  await expect(page.locator("#rich-body figcaption")).toHaveCSS("text-align", "center");
  await editorImages.first().click();
  await page.getByRole("button", { name: "다음 이미지와 나란히" }).click();
  await page.locator("#preview-tab").click();
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await expectImageRow(page.locator('#preview-body [data-image-pair="true"]'));
    await expect(page.locator("#preview-body figure > figcaption")).toHaveText("첫 번째 사진 설명");
  }
  await page.locator("#write-tab").click();
  await page.locator("#save").click();
  await expect(page.locator("#save-status")).toHaveText("모든 변경사항 저장됨");
  await page.reload();
  await page.getByRole("button", { name: /브라우저 복구 검증/ }).click();
  await page.getByRole("button", { name: "원문", exact: true }).click();
  await expect(page.locator("#body")).toHaveValue(/비공개 초안 본문/);
  await accessible(page);
  await page.locator("#publish").click();
  await page.locator("#publish-dialog button[value=publish]").click();
  await expect(page.locator("#save-status")).toContainText("발행 완료");
  const published = await (await request.get("http://127.0.0.1:8789/test/state")).json();
  await expect(page.locator("#deployment-message")).toContainText("사이트 반영 완료");
  await expect(page.locator("#deployment-open")).toHaveAttribute("href", /blog\/category\/.+\/browser-smoke\//);
  expect(published.publications).toBe(1);
  expect(published.posts).toHaveLength(1);
  expect(published.posts[0].content).toContain('data-image-pair="true"');
  expect(published.posts[0].content).toContain('data-image-width="75"');
  expect(published.posts[0].content).toContain('data-image-align="center"');
  expect(published.posts[0].content).toContain("<figcaption>첫 번째 사진 설명</figcaption>");
  expect(published.posts[0].content.match(/<img\b[^>]*src="\/assets\/img\/posts\//g)).toHaveLength(2);
  expect(published.posts[0].content).not.toContain("/api/media/");
  const originalPath = published.posts[0].path;
  const article = page.locator("#post-list button.post-item").filter({ hasText: "브라우저 복구 검증" });
  await expect(page.locator("#post-tab")).toHaveAttribute("aria-pressed", "true");
  await expect(article).toHaveCount(1);
  await expect(article).not.toContainText("미발행 변경 있음");
  await page.locator("#draft-tab").click();
  await page.locator("#search").fill("브라우저 복구 검증");
  await expect(page.locator("#post-list")).toContainText("조건에 맞는 항목이 없습니다");
  await page.locator("#post-tab").click();
  await article.click();
  await page.locator("#source-tab").click();
  const publicBody = await page.locator("#body").inputValue();
  await page.locator("#body").fill("임시 수정");
  await page.locator("#save").click();
  await expect(article).toContainText("미발행 변경 있음");
  await page.locator("#body").fill(publicBody);
  await page.locator("#save").click();
  await expect(page.locator("#document-state")).toHaveText("발행됨");
  await expect(article).not.toContainText("미발행 변경 있음");
  await page.locator("#body").fill("## 복구 검증\n\n아직 발행하지 않은 변경입니다.");
  await page.locator("#save").click();
  await expect(article).toContainText("미발행 변경 있음");
  await page.reload();
  await page.locator("#search").fill("브라우저 복구 검증");
  await expect(page.locator("#post-list")).toContainText("조건에 맞는 항목이 없습니다");
  await page.locator("#post-tab").click();
  await expect(article).toContainText("미발행 변경 있음");
  await article.click();
  await expect(page.locator("#document-state")).toHaveText("미발행 변경 있음");
  await accessible(page);
  await page.locator("#delete-draft").click();
  await page.locator("#delete-dialog button[value=trash]").click();
  const removed = page.locator("#post-list .trash-item").filter({ hasText: "브라우저 복구 검증" });
  await expect(removed).toContainText("발행 글의 수정본 · 삭제일");
  await accessible(page);
  await removed.locator("strong").click();
  await expect(removed).toBeVisible();
  await page.locator("#post-tab").click();
  await expect(article).toHaveCount(1);
  await expect(article).not.toContainText("미발행 변경 있음");
  await page.locator("#trash-tab").click();
  await removed.getByRole("button", { name: "브라우저 복구 검증 복원" }).click();
  await expect(page.locator("#post-tab")).toHaveAttribute("aria-pressed", "true");
  await expect(article).toContainText("미발행 변경 있음");
  await page.locator("#unpublish").click();
  await page.locator("#unpublish-dialog button[value=unpublish]").click();
  await expect(page.locator("#publish")).toHaveText("다시 발행");
  await expect(page.locator("#unpublished-tab")).toHaveAttribute("aria-pressed", "true");
  await expect(article).toContainText("발행 취소");
  const hidden = await (await request.get("http://127.0.0.1:8789/test/state")).json();
  expect(hidden.posts[0].content).toContain("draft: true");
  expect(hidden.posts[0].content).not.toContain("아직 발행하지 않은 변경");
  await expect(page.locator("#body")).toHaveValue(/아직 발행하지 않은 변경/);
  await page.locator("#delete-draft").click();
  await page.locator("#delete-dialog button[value=trash]").click();
  await expect(removed).toContainText("발행 취소 · 삭제일");
  await page.locator("#draft-tab").click();
  await page.locator("#search").fill("브라우저 복구 검증");
  await expect(page.locator("#post-list")).toContainText("조건에 맞는 항목이 없습니다");
  await page.locator("#post-tab").click();
  await expect(page.locator("#post-list")).toContainText("조건에 맞는 항목이 없습니다");
  await page.locator("#trash-tab").click();
  await removed.getByRole("button", { name: "브라우저 복구 검증 복원" }).click();
  await expect(page.locator("#unpublished-tab")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#mobile-list").click();
  await expect(article).toContainText("발행 취소");
  await page.locator("#publish").click();
  await page.locator("#publish-dialog button[value=publish]").click();
  await expect(page.locator("#save-status")).toContainText("발행 완료");
  await expect(article).not.toContainText("미발행 변경 있음");
  const restored = await (await request.get("http://127.0.0.1:8789/test/state")).json();
  expect(restored.publications).toBe(3);
  expect(restored.posts[0].path).toBe(originalPath);
  expect(restored.posts[0].content).toContain("아직 발행하지 않은 변경");
  expect(restored.posts[0].content).not.toContain("draft: true");
  await page.locator("#content-language").selectOption("ko");
  await page.locator("#publish").click();
  await page.locator("#publish-dialog button[value=publish]").click();
  await expect(page.locator("#save-status")).toContainText("발행 완료");
  const corrected = await (await request.get("http://127.0.0.1:8789/test/state")).json();
  expect(originalPath).toMatch(/^_posts\/en\//);
  expect(corrected.publications).toBe(4);
  expect(corrected.posts).toEqual([
    { path: originalPath.replace("_posts/en/", "_posts/ko/"), content: restored.posts[0].content.replace("lang: en\n", "lang: ko\n") },
  ]);
  await page.locator("#post-tab").click();
  await page.locator("#language-filter").selectOption("ko");
  await article.click();
  await expect(page.locator("#content-language")).toHaveValue("ko");
  await test.info().attach("writer-republished", { body: await page.screenshot(), contentType: "image/png" });
  await page.locator("#logout").click();
  await expect(page.locator("#login-screen")).toBeVisible();
  expect((await request.get("http://127.0.0.1:8789/api/drafts")).status()).toBe(401);
});

test("linked notices publish saved revisions only after the joint confirmation", async ({ page, request }) => {
  await page.setViewportSize({ width: 1366, height: 840 });
  await page.goto("/admin/");
  await page.locator("#login-link").click();
  await expect(page.locator("#new-post")).toBeEnabled();
  const state = async () => (await request.get("http://127.0.0.1:8789/test/state")).json();
  const start = (await state()).publications;
  const publish = async (message) => {
    await page.locator("#publish").click();
    if (message) await expect(page.locator("#publish-summary")).toContainText(message);
    await page.locator("#publish-dialog [value=publish]").click();
    await expect(page.locator("#save-status")).toHaveText("발행 완료");
  };
  const open = async (title) => {
    if (!(await page.locator("#library").isVisible())) await page.locator("#mobile-list").click();
    await page.locator("#post-list button").filter({ hasText: title }).click();
    await expect(page.locator("#title")).toHaveValue(title);
  };
  const pin = page.locator("#pinned");
  await page.locator("#new-post").click();
  await page.locator("#content-language").selectOption("ko");
  await page.locator("#title").fill("한영 공지 연동");
  await page.locator("#title").blur();
  await page.locator("#slug").fill("paired-notice");
  await page.locator("#source-tab").click();
  await page.locator("#body").fill("공개된 한국어 본문");
  await publish();
  await page.locator("#add-translation").click();
  await expect(page.locator("#content-language")).toHaveValue("en");
  await page.locator("#title").fill("Paired notice");
  await page.locator("#source-tab").click();
  await page.locator("#body").fill("English public text");
  await publish();
  const originalEnglish = (await state()).posts.find((post) => post.path.startsWith("_posts/en/") && post.path.endsWith("-paired-notice.md")).content;
  await page.locator("#source-tab").click();
  await page.locator("#body").fill("Private English edit");
  await page.locator("#save").click();
  await expect(page.locator("#save-status")).toHaveText("모든 변경사항 저장됨");
  await open("한영 공지 연동");
  await pin.click();
  await expect(pin).toBeChecked();
  await page.locator("#publish").click();
  await expect(page.locator("#publish-summary")).toContainText("영어 번역본도 공지로 고정");
  await expect(page.locator("#schedule-target")).toContainText("미발행 수정본");
  await expect(page.locator("#schedule-target")).toContainText("Paired notice");
  await page.locator("#publish-dialog [value=cancel]").click();
  expect((await state()).posts.find((post) => post.path.endsWith("-paired-notice.md") && post.path.startsWith("_posts/en/")).content).toBe(
    originalEnglish
  );
  await publish("영어 번역본도 공지로 고정");
  const pinned = await state();
  expect(pinned.publications).toBe(start + 3);
  const pair = pinned.posts.filter((post) => post.path.endsWith("-paired-notice.md"));
  expect(pair).toHaveLength(2);
  for (const post of pair) expect(post.content).toMatch(/^pinned: true$/m);
  expect(pair.find((post) => post.path.startsWith("_posts/en/")).content).toContain("Private English edit");
  expect(pair.find((post) => post.path.startsWith("_posts/ko/")).content).not.toContain("Private English edit");
  await page.setViewportSize({ width: 390, height: 844 });
  await open("Paired notice");
  await expect(pin).toBeChecked();
  await page.locator("#source-tab").click();
  await expect(page.locator("#body")).toHaveValue(/^Private English edit\s*$/);
  await pin.uncheck();
  await publish("한국어 번역본의 공지 고정도 해제");
  const unpinned = await state();
  expect(unpinned.publications).toBe(start + 4);
  for (const post of unpinned.posts.filter((post) => post.path.endsWith("-paired-notice.md"))) expect(post.content).not.toMatch(/^pinned: true$/m);
  await open("한영 공지 연동");
  await expect(pin).not.toBeChecked();
});

test("joint immediate publication, withdrawal and republishing keep the two languages and their private edits separate", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1366, height: 840 });
  await page.goto("/admin/");
  await page.locator("#login-link").click();
  const state = async () => (await request.get("http://127.0.0.1:8789/test/state")).json();
  const start = (await state()).publications;
  const pair = async (n) => {
    const result = await state();
    expect(result.publications).toBe(start + n);
    const posts = result.posts.filter((post) => post.path.endsWith("-joint-immediate.md"));
    expect(posts).toHaveLength(2);
    return posts;
  };
  const names = { en: "Two versions", ko: "두 가지 언어" };
  const item = (lang) => page.locator("#post-list button").filter({ hasText: names[lang] });
  const save = async () => {
    await page.locator("#save").click();
    await expect(page.locator("#save-status")).toHaveText("모든 변경사항 저장됨");
  };
  const open = async (lang) => {
    if (!(await page.locator("#library").isVisible())) await page.locator("#mobile-list").click();
    await item(lang).click();
    await expect(page.locator("#title")).toHaveValue(names[lang]);
  };
  for (const lang of ["ko", "en"]) {
    await page.locator("#new-post").click();
    await page.locator("#content-language").selectOption(lang);
    await page.locator("#title").fill(names[lang]);
    await page.locator("#title").blur();
    await page.locator("#slug").fill("joint-immediate");
    await page.locator("#source-tab").click();
    await page.locator("#body").fill("Published text " + lang);
    await save();
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await page.locator("#publish").click();
  await expect(page.locator("#schedule-target")).toContainText(names.ko);
  await page.locator("#schedule-toggle").check();
  await expect(page.locator("#publish-heading")).toContainText("예약");
  await page.locator("#schedule-toggle").uncheck();
  await page.getByRole("button", { name: "두 글 발행하기" }).click();
  await expect(page.locator("#save-status")).toHaveText("발행 완료");
  const published = await pair(1);
  for (const post of published) expect(post.content).toContain("Published text " + post.path.split("/")[1]);
  for (const lang of ["en", "ko"]) {
    await open(lang);
    await page.locator("#source-tab").click();
    await page.locator("#body").fill("Private changes " + lang);
    await save();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#unpublish").click();
  for (const name of Object.values(names)) await expect(page.locator("#unpublish-target")).toContainText(name);
  await accessible(page);
  await page.locator("#unpublish-dialog button[value=cancel]").click();
  await pair(1);
  await page.locator("#unpublish").click();
  await page.getByRole("button", { name: "두 글 발행 취소" }).click();
  await expect(page.locator("#save-status")).toHaveText("발행 취소 완료");
  const hidden = await pair(2);
  for (const post of hidden) {
    expect(post.content).toMatch(/^draft: true$/m);
    expect(post.content).toContain("Published text " + post.path.split("/")[1]);
    expect(post.content).not.toContain("Private changes");
  }
  for (const lang of ["ko", "en"]) {
    await open(lang);
    await page.locator("#source-tab").click();
    await expect(page.locator("#body")).toHaveValue("Private changes " + lang);
  }
  await page.setViewportSize({ width: 1366, height: 840 });
  await page.locator("#publish").click();
  await expect(page.locator("#schedule-target")).toContainText("발행 취소한 글");
  await page.getByRole("button", { name: "두 글 발행하기" }).click();
  await expect(page.locator("#save-status")).toHaveText("발행 완료");
  const restored = await pair(3);
  for (const post of restored) {
    expect(post.content).not.toMatch(/^draft: true$/m);
    expect(post.content).toContain("Private changes " + post.path.split("/")[1]);
    expect(published.some((p) => p.path === post.path)).toBe(true);
  }
});
