import { test, expect } from "@playwright/test";

async function login(page) {
  await page.goto("/admin/");
  await page.locator("#login-link").click();
  await expect(page.locator("#new-post")).toBeEnabled();
  await expect(page.locator("#draft-tab span")).toHaveText(/\d+/);
}
async function newArticle(page, name) {
  await page.locator("#new-post").click();
  await page.locator("#title").fill(name);
  await page.locator("#description").fill("요약");
  await page.locator("#source-tab").click();
  await page.locator("#body").fill("원문 테스트");
  await page.locator("#slug").fill(name);
  await page.locator("#tags").fill("테스트");
  await page.locator("#save").click();
  await expect(page.locator("#save-status")).toHaveText("모든 변경사항 저장됨");
}
test("admin protects in-flight draft switches and recovers after a rejected publication", async ({ page }) => {
  await login(page);
  const count = await page.locator("#draft-tab span").innerText();
  await page.locator("#new-post").click();
  await page.locator("#post-tab").click();
  await page.locator("#draft-tab").click();
  await expect(page.locator("#draft-tab span")).toHaveText(count);
  await newArticle(page, "switch-first");
  await newArticle(page, "switch-second");
  let release;
  const pending = new Promise((resolve) => (release = resolve));
  await page.route(
    "**/api/drafts/*",
    async (route) => {
      await pending;
      await route.continue();
    },
    { times: 1 }
  );
  await page.locator("#post-list button").filter({ hasText: "switch-first" }).click();
  await expect(page.locator("#editor")).toHaveAttribute("inert", "");
  await page.keyboard.type("lost edit");
  release();
  await expect(page.locator("#title")).toHaveValue("switch-first");
  await page.route("**/publish", (route) => route.fulfill({ status: 409, json: { error: "같은 주소의 글이 있습니다." } }), { times: 1 });
  await page.locator("#publish").click();
  await page.locator("#publish-dialog [value=publish]").click();
  await expect(page.locator("#notice")).toContainText("같은 주소");
  await page.locator("#slug").fill("switch-corrected");
  await expect(page.locator("#save-status")).toHaveText("모든 변경사항 저장됨");
  await page.reload();
  await page.locator("#post-list button").filter({ hasText: "switch-first" }).click();
  await expect(page.locator("#slug")).toHaveValue("switch-corrected");
});
test("admin mobile validates required fields and restores unsaved edits across login", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await newArticle(page, "restore-session");
  await expect(page.locator("#library")).toBeHidden();
  await page.locator("#tags").fill("");
  await page.locator("#description").fill("");
  await expect(page.locator("#translation-key")).toBeHidden();
  await page.locator("#publish").click();
  await expect(page.locator("#publish-dialog [value=publish]")).toBeEnabled();
  await page.locator("#publish-dialog [value=cancel]").click();
  await page.locator("#body").fill("");
  await page.locator("#publish").click();
  await expect(page.locator("#publish-dialog [value=publish]")).toBeDisabled();
  await page.locator("#publish-issues button").filter({ hasText: "본문" }).click();
  await expect(page.locator("#body")).toBeFocused();
  await page.route("**/api/drafts/*", (route) => route.fulfill({ status: 401, json: { error: "로그인이 만료되었습니다." } }), { times: 1 });
  await page.locator("#tags").fill("재로그인");
  await page.locator("#body").fill("이 탭에 남겨 둔 마지막 문장");
  await page.locator("#save").click();
  await expect(page.locator("#session-alert")).toBeVisible();
  await page.locator("#sign-in-again").click();
  await expect(page.locator("#notice")).toContainText("복구했습니다");
  await page.locator("#source-tab").click();
  await expect(page.locator("#body")).toHaveValue("이 탭에 남겨 둔 마지막 문장");
  await page.locator("#save").click();
  await expect(page.locator("#save-status")).toHaveText("모든 변경사항 저장됨");
  await page.reload();
  await page.locator("#post-list button").filter({ hasText: "restore-session" }).click();
  await page.locator("#source-tab").click();
  await expect(page.locator("#body")).toHaveValue("이 탭에 남겨 둔 마지막 문장");
});
test("admin navigation and mobile save actions fit at small and desktop widths", async ({ page }) => {
  await login(page);
  for (const width of [320, 390, 768, 820, 1024, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    const more = page.locator("#nav-more");
    if (await more.isVisible()) await more.click();
    await expect(page.locator("#manage-site")).toBeInViewport();
    await expect(page.locator("#manage-posts")).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (await more.isVisible()) await more.click();
  }
  await page.setViewportSize({ width: 320, height: 680 });
  await page.locator("#new-post").click();
  await page.locator("#source-tab").click();
  await page.locator("#body").fill("가나다라\n".repeat(150));
  await page.locator("#tags").scrollIntoViewIfNeeded();
  await expect(page.locator("#save")).toBeInViewport();
  await expect(page.locator("#publish")).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.locator("#save").click();
  await expect(page.locator("#save-status")).toHaveText("모든 변경사항 저장됨");
});

test("admin separates moved and unpublished posts and prevents duplicate addresses", async ({ page }) => {
  const base = { language: "en", title: "Moved", updated: "2026-12-07", version: 1 };
  await page.route("**/api/drafts?collection=blog", (route) =>
    route.fulfill({ json: { drafts: [{ ...base, id: "moved", sourcePath: "_posts/en/before.md", published: true }], trashedPaths: [] } })
  );
  await page.route("**/api/posts?collection=blog", (route) =>
    route.fulfill({
      json: {
        posts: [
          { ...base, path: "_posts/en/after.md", published: true, publicPath: "/blog/category/study-log/dev/already-used/" },
          { ...base, title: "Hidden", path: "_posts/en/hidden.md", published: false },
        ],
      },
    })
  );
  await login(page);
  await expect(page.locator("#draft-tab span")).toHaveText("0");
  await expect(page.locator("#post-tab span")).toHaveText("1");
  await expect(page.locator("#unpublished-tab span")).toHaveText("1");
  await expect(page.locator("#orphan-tab span")).toHaveText("1");
  await page.locator("#orphan-tab").click();
  await expect(page.locator("#post-list")).toContainText("원본 확인 필요");
  await page.locator("#unpublished-tab").click();
  await expect(page.locator("#post-list")).toContainText("Hidden");
  await newArticle(page, "already-used");
  await page.locator("#publish").click();
  await expect(page.locator("#publish-issues")).toContainText("이미 사용 중");
  await expect(page.locator("#publish-dialog [value=publish]")).toBeDisabled();
});

test("admin schedules and cancels a blog draft in local time on mobile and desktop", async ({ page }) => {
  await login(page);
  await newArticle(page, "scheduled-draft");
  await page.locator("#description").fill("");
  await page.locator("#tags").fill("");
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.locator("#publish").click();
    await page.locator("#schedule-toggle").check();
    const time = page.locator("#schedule-time");
    const next = await time.inputValue();
    await time.fill("2020-01-01T12:00");
    await page.locator("#publish-dialog [value=publish]").click();
    await expect(page.locator("#publish-dialog")).toBeVisible();
    await time.fill(next);
    await expect(page.locator("#schedule-zone")).not.toBeEmpty();
    expect(await page.locator("#publish-dialog").evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBeTruthy();
    const response = page.waitForResponse((r) => r.url().endsWith("/schedule") && r.request().method() === "POST");
    await page.locator("#publish-dialog [value=publish]").click();
    const saved = await (await response).json();
    expect(saved.schedule.due).toBe(await page.evaluate((s) => new Date(s).getTime(), next));
    expect(saved.document.metadata.translation_key).toBe("scheduled-draft");
    await expect(page.locator("#schedule-status")).toContainText("발행 예약");
    await expect(page.locator("#title")).toBeDisabled();
    await expect(page.locator("#publish")).toBeDisabled();
    await expect(page.locator("#new-post")).toBeEnabled();
    await page.reload();
    const item = page.locator("#post-list button").filter({ hasText: "scheduled-draft" });
    await expect(item).toContainText("발행 예약");
    if (!(await page.locator("#library").isVisible())) await page.locator("#library-toggle").click();
    await item.click();
    await expect(page.locator("#title")).toBeDisabled();
    await page.locator("#cancel-schedule").click();
    await expect(page.locator("#title")).toBeEditable();
    await expect(page.locator("#schedule-status")).toBeHidden();
    await expect(page.locator("#title")).toHaveValue("scheduled-draft");
    await expect(page.locator("#publish")).toBeEnabled();
  }
});

test("admin confirms both translations and cancels a joint schedule from the other language", async ({ page }) => {
  await login(page);
  await newArticle(page, "joint-english");
  await page.locator("#content-language").selectOption("en");
  await page.locator("#slug").fill("joint-korean");
  await page.locator("#save").click();
  await expect(page.locator("#save-status")).toHaveText("모든 변경사항 저장됨");
  await newArticle(page, "joint-korean");
  await page.locator("#content-language").selectOption("ko");
  const item = (name) => page.locator("#post-list button").filter({ hasText: name });
  for (const width of [320, 390, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    const title = await page.locator("#title").inputValue();
    const other = title === "joint-korean" ? "joint-english" : "joint-korean";
    await page.locator("#publish").click();
    await page.locator("#schedule-toggle").check();
    await expect(page.locator("#schedule-target")).toContainText(other);
    await expect(page.locator("#schedule-target")).toContainText("비공개 초안");
    expect(await page.locator("#publish-dialog").evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBeTruthy();
    await page.getByRole("button", { name: "두 글 예약하기" }).click();
    await expect(page.locator("#schedule-message")).toContainText("한·영 동시 발행 예약");
    await expect(item(title)).toContainText("한·영 동시 발행 예약");
    await expect(item(other)).toContainText("한·영 동시 발행 예약");
    if (!(await page.locator("#library").isVisible())) await page.locator("#library-toggle").click();
    await item(other).click();
    await expect(page.locator("#title")).toHaveValue(other);
    await expect(page.locator("#title")).toBeDisabled();
    await page.getByRole("button", { name: "두 글 예약 취소" }).click();
    await expect(page.locator("#title")).toBeEditable();
    await expect(item(title)).not.toContainText("발행 예약");
    await expect(item(other)).not.toContainText("발행 예약");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
  }
});

test("admin shows language dropdowns and explains the shared notice limit without pinning a post", async ({ page }) => {
  await page.route("**/api/posts?collection=blog", (route) =>
    route.fulfill({
      json: {
        posts: [
          { title: "안내", translationKey: "linked", language: "ko", published: true, pinned: true, path: "_posts/ko/notice.md" },
          { title: "Notice", translationKey: "linked", language: "en", published: true, pinned: true, path: "_posts/en/notice.md" },
          { title: "Hidden", language: "en", published: false, pinned: true, path: "_posts/en/hidden.md" },
          { title: "Regular", language: "ko", published: true, pinned: false, path: "_posts/ko/regular.md" },
        ],
      },
    })
  );
  await login(page);
  const filter = page.getByRole("combobox", { name: "목록 언어" });
  await expect(filter).toHaveCSS("border-top-width", "1px");
  await filter.selectOption("ko");
  await page.locator("#new-post").click();
  const language = page.getByRole("combobox", { name: "콘텐츠 언어" });
  await expect(language).toHaveValue("ko");
  await expect(language).toHaveCSS("border-top-width", "1px");
  const pin = page.getByRole("checkbox", { name: "공지", exact: true });
  for (const width of [1366, 390, 320]) {
    await page.setViewportSize({ width, height: 720 });
    await language.selectOption("en");
    await expect(language).toHaveValue("en");
    await language.selectOption("ko");
    await expect(language).toHaveValue("ko");
    await page.getByRole("button", { name: "공지 안내 및 목록" }).click();
    const info = page.getByRole("dialog", { name: "공지 목록" });
    await expect(info).toContainText("1/5개 · 4개 남음");
    await expect(info.getByRole("listitem")).toHaveCount(1);
    await expect(info.getByRole("listitem").locator("div")).toHaveText(["한국어 · 안내", "English · Notice"]);
    expect(await info.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBeTruthy();
    await info.getByText("닫기").click();
    await expect(pin).not.toBeChecked();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await pin.click();
  await expect(pin).toBeChecked();
  await pin.uncheck();
  await expect(pin).not.toBeChecked();
});
