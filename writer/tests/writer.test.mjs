import { after, afterEach, before, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, mkdir } from "node:fs/promises";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import prettier from "prettier";

const origin = "https://writer.example.com";
const originalSha = "a".repeat(40);
const sourcePath = "_posts/study-log/dev/2026-01-01-existing.md";
const existing =
  "---\ntitle: Existing\ndate: 2026-01-01\ndescription: Existing post\ncategories:\n  - study-log/dev\ntags:\n  - astro\nslug: existing\nlang: ko\nseries: Notes\ngiscus_comments: false\n---\n\nOriginal body.\n";
const bookPath = "_books/세상에서_가장_쉬운_본질육아.md";
const projectPath = "_projects/2026-05-06-site-platform.md";
const aboutPath = "_pages/about.md";
const aboutKoPath = "_pages/ko/about.md";
let aboutKoContent;
let aboutContent;
const bookContent =
  "---\ntitle: Existing book\ndate: 2026-01-07\nauthor: Original author\ncover: assets/img/book_covers/세상에서_가장_쉬운_본질육아.png\nisbn: 7539967447\ncategories: parenting education\nfinished: 2025-07-14\nstars: 3\nstatus: Finished\ncustom_marker: keep-this\n---\n\nOriginal book review.\n";
const projectContent =
  "---\ntitle: Existing project\ndescription: Project summary\nimg: assets/img/prof_pic.jpg\nimportance: 1\ncategory: website\nstatus: In progress\nperiod: 2026\nrole: Personal project\nstack: [Astro, TypeScript]\nhighlights: [Original highlight]\nlessons: [Original lesson]\nlinks: [{label: Repository, url: 'https://github.com/yonayonay/yonayonay.github.io'}]\nrelated_publications: false\n---\n\nOriginal project body.\n";
let mf;
let model;
let ownerId = 170924802;
let failBranch = false;
let calls = [];
const settingsSha = "1".repeat(40);
let configuredSettings;
let auth;
const noticeSources = new Map();
let sourceBlob = existing;
let previousBlob = existing;
let sourceRevision = originalSha;
afterEach(() => {
  noticeSources.clear();
  sourceBlob = existing;
  previousBlob = existing;
  sourceRevision = originalSha;
});

before(async () => {
  await build({
    entryPoints: ["src/model.ts"],
    outfile: ".test-build/translation-publish-model.mjs",
    bundle: true,
    format: "esm",
    platform: "node",
    banner: { js: 'import {createRequire} from "node:module"; const require=createRequire(import.meta.url);' },
  });
  model = await import("../.test-build/translation-publish-model.mjs");
  aboutContent = await readFile("../_pages/about.md", "utf8");
  aboutKoContent = await readFile("../_pages/ko/about.md", "utf8");
  configuredSettings = JSON.parse(await readFile("../_data/site-settings.json", "utf8"));
  // Keep the fixture older than today even when the live privacy notice just changed.
  configuredSettings.privacy.updated = "2000-01-01";
  await mkdir(".test-build", { recursive: true });
  await build({
    entryPoints: ["src/worker.ts"],
    outfile: ".test-build/worker.mjs",
    bundle: true,
    format: "esm",
    platform: "neutral",
    conditions: ["workerd", "import", "default"],
    external: ["node:crypto"],
    target: "es2022",
  });
  mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      scriptPath: ".test-build/worker.mjs",
      compatibilityDate: "2026-10-09",
      compatibilityFlags: ["nodejs_compat"],
      bindings: {
        SITE_URL: "https://yonayonay.github.io",
        GITHUB_REPOSITORY: "yonayonay/yonayonay.github.io",
        GITHUB_BRANCH: "main",
        OWNER_ID: "170924802",
        GITHUB_CLIENT_ID: "test-client",
        GITHUB_CLIENT_SECRET: "test-secret",
        SESSION_SECRET: "test-only-session-key-at-least-32-characters",
      },
      d1Databases: { DB: "test-db" },
      serviceBindings: { ASSETS: () => new Response("Writer UI") },
      outboundService: async (request) => {
        const url = new URL(request.url);
        const data = request.method === "GET" ? null : await request.json();
        calls.push({ path: url.pathname, method: request.method, data });
        const json = (value, status = 200) => Response.json(value, { status });
        if (url.pathname === "/login/oauth/access_token") return json({ access_token: "test-github-token", scope: "public_repo" });
        if (url.pathname.endsWith("/actions/workflows/deploy.yml/runs"))
          return json({ workflow_runs: [{ id: 91, head_sha: url.searchParams.get("head_sha"), status: "completed", conclusion: "failure" }] });
        if (url.pathname.endsWith("/actions/runs/91/jobs")) return json({ jobs: [{ name: "verify", conclusion: "failure" }] });
        if (url.pathname.endsWith("/actions/runs/91/rerun-failed-jobs")) return json({}, 201);
        if (url.pathname === "/user") return json({ id: ownerId, login: "yonayonay" });
        if (url.pathname.endsWith("/git/ref/heads/main")) return json({ object: { sha: "b".repeat(40) } });
        if (url.pathname.endsWith(`/git/commits/${"b".repeat(40)}`)) return json({ tree: { sha: "c".repeat(40) } });
        if (url.pathname.endsWith(`/git/trees/${"c".repeat(40)}`))
          return json({
            truncated: false,
            tree: [
              { path: sourcePath, sha: sourceRevision, type: "blob" },
              ...Array.from(noticeSources.keys(), (path) => ({ path, sha: originalSha, type: "blob" })),
              { path: bookPath, sha: originalSha, type: "blob" },
              { path: projectPath, sha: originalSha, type: "blob" },
              { path: aboutPath, sha: originalSha, type: "blob" },
              { path: aboutKoPath, sha: originalSha, type: "blob" },
              { path: "astro/public/assets/img/prof_pic.jpg", sha: originalSha, type: "blob" },
              { path: "astro/public/assets/img/yona.jpg", sha: originalSha, type: "blob" },
              { path: "astro/public/assets/img/book_covers/세상에서_가장_쉬운_본질육아.png", sha: originalSha, type: "blob" },
              { path: "_data/site-settings.json", sha: settingsSha, type: "blob" },
            ],
          });
        if (url.pathname.endsWith(`/git/blobs/${sourceRevision}`))
          return json({ content: Buffer.from(sourceBlob).toString("base64"), size: Buffer.byteLength(sourceBlob) });
        if (url.pathname.endsWith(`/git/blobs/${originalSha}`))
          return json({ content: Buffer.from(previousBlob).toString("base64"), size: Buffer.byteLength(previousBlob) });
        if (url.pathname.endsWith(`/git/blobs/${settingsSha}`)) {
          const content = JSON.stringify(configuredSettings);
          return json({ content: Buffer.from(content).toString("base64"), size: content.length });
        }
        if (url.pathname === "/graphql")
          return json({
            data: {
              repository: Object.fromEntries(
                Object.keys(data.variables)
                  .filter((key) => /^p\d+$/.test(key))
                  .map((key) => {
                    const path = data.variables[key].split(":").slice(1).join(":");
                    return [
                      key,
                      {
                        text:
                          path === bookPath
                            ? bookContent
                            : path === projectPath
                              ? projectContent
                              : path === aboutPath
                                ? aboutContent
                                : path === aboutKoPath
                                  ? aboutKoContent
                                  : (noticeSources.get(path) ?? existing),
                      },
                    ];
                  })
              ),
            },
          });
        if (url.pathname.includes("/contents/")) {
          const path = decodeURIComponent(url.pathname.split("/contents/")[1]);
          const content =
            path === bookPath
              ? bookContent
              : path === projectPath
                ? projectContent
                : path === aboutPath
                  ? aboutContent
                  : path === aboutKoPath
                    ? aboutKoContent
                    : (noticeSources.get(path) ?? existing);
          return json({ content: Buffer.from(content).toString("base64"), sha: originalSha, size: content.length });
        }
        if (url.pathname.endsWith("/git/blobs")) return json({ sha: "d".repeat(40) });
        if (url.pathname.endsWith("/git/trees")) return json({ sha: "e".repeat(40) });
        if (url.pathname.endsWith("/git/commits")) return json({ sha: "f".repeat(40) });
        if (url.pathname.endsWith("/git/refs/heads/main")) return json({}, failBranch ? 422 : 200);
        throw new Error(`Unexpected outbound request: ${url.pathname}`);
      },
    })
  );
  const db = await mf.getD1Database("DB");
  const migration =
    (await readFile("migrations/0001_writer.sql", "utf8")) +
    (await readFile("migrations/0002_draft_trash.sql", "utf8")) +
    (await readFile("migrations/0003_media_chunks.sql", "utf8")) +
    (await readFile("migrations/0004_publication_schedule.sql", "utf8")) +
    (await readFile("migrations/0005_translation_schedule.sql", "utf8"));
  await db.batch(
    migration
      .split(";")
      .map((sql) => sql.trim())
      .filter(Boolean)
      .map((sql) => db.prepare(sql))
  );
  auth = await login();
});
after(async () => {
  await mf?.dispose();
});

async function login({ stateOverride, cookieOverride } = {}) {
  const start = await mf.dispatchFetch(`${origin}/auth/login`, { redirect: "manual" });
  assert.equal(start.status, 302, await start.clone().text());
  const destination = new URL(start.headers.get("Location"));
  assert.equal(destination.searchParams.get("scope"), "public_repo");
  assert.equal(destination.searchParams.get("code_challenge_method"), "S256");
  const cookie = cookieOverride ?? start.headers.get("Set-Cookie").split(";")[0];
  const callback = await mf.dispatchFetch(`${origin}/auth/callback?code=test-code&state=${stateOverride ?? destination.searchParams.get("state")}`, {
    redirect: "manual",
    headers: { Cookie: cookie },
  });
  const cookies = callback.headers.getSetCookie();
  const sessionCookie = cookies.find((value) => value.startsWith("writer_session="))?.split(";")[0];
  if (!sessionCookie) return { response: callback };
  assert.match(
    cookies.find((value) => value.startsWith("writer_session=")),
    /HttpOnly; SameSite=Lax; Max-Age=\d+; Secure/
  );
  const session = await mf.dispatchFetch(`${origin}/api/session`, { headers: { Cookie: sessionCookie } });
  const data = await session.json();
  return { cookie: sessionCookie, csrf: data.csrf, response: callback };
}
function request(path, { method = "GET", data, headers = {}, body } = {}) {
  return mf.dispatchFetch(`${origin}${path}`, {
    method,
    headers: { Cookie: auth.cookie, Origin: origin, "X-CSRF-Token": auth.csrf, ...(data ? { "Content-Type": "application/json" } : {}), ...headers },
    body: data ? JSON.stringify(data) : body,
  });
}
function document(overrides = {}) {
  return {
    title: "A Korean 글",
    description: "A useful summary",
    date: "2026-10-09",
    slug: `test-${crypto.randomUUID().slice(0, 8)}`,
    category: "study-log/dev",
    tags: ["astro", "기록"],
    body: "## Hello\n\nA new post.",
    metadata: {},
    sourcePath: null,
    sourceSha: null,
    ...overrides,
  };
}
async function create(doc = document()) {
  const response = await request("/api/drafts", { method: "POST", data: { document: doc } });
  assert.equal(response.status, 201);
  return response.json();
}

test("first save retries are idempotent and never overwrite newer input", async () => {
  const clientId = crypto.randomUUID();
  const save = (title) => request("/api/drafts", { method: "POST", data: { clientId, document: document({ title, slug: "first-save" }) } });
  const first = await save("First save");
  assert.equal(first.status, 201);
  assert.equal((await first.json()).id, clientId);
  assert.equal((await save("First save")).status, 200);
  assert.equal((await save("New text")).status, 409);
  assert.equal((await (await request("/api/drafts/" + clientId)).json()).document.title, "First save");
});
test("only the failed deployment of the current main revision can be retried", async () => {
  const path = "/api/deployment/" + "b".repeat(40);
  const view = await (await request(path)).json();
  assert.equal(view.state, "failed");
  assert.equal(view.reason, "verify");
  const options = { method: "POST", data: { runId: 91 } };
  assert.equal((await request(path, { ...options, headers: { "X-CSRF-Token": "invalid" } })).status, 403);
  assert.equal((await request(path, { ...options, data: { runId: 92 } })).status, 409);
  assert.equal((await request("/api/deployment/" + "a".repeat(40), options)).status, 409);
  assert.equal((await (await request(path, options)).json()).state, "queued");
  assert.equal(calls.filter((call) => call.path.endsWith("rerun-failed-jobs")).length, 1);
});
test("only five published blog notices share slots across languages; existing pins and ordinary posts can still publish", async () => {
  for (let n = 0; n < 5; n++) {
    const path = `_posts/en/study-log/dev/2026-01-01-notice-${n}.md`;
    noticeSources.set(path, existing.replace("lang: ko", "lang: en\npinned: true").replace("slug: existing", `slug: notice-${n}`));
  }
  const metadata = { lang: "ko", pinned: true };
  const draft = await create(document({ metadata }));
  const publish = (draft) => request(`/api/drafts/${draft.id}/publish`, { method: "POST", data: { version: draft.version } });
  const full = await publish(draft);
  assert.equal(full.status, 422);
  assert.equal((await full.json()).error, "더 이상 고정글을 게시할 수 없다.");
  const path = [...noticeSources.keys()][0];
  const opened = await (await request("/api/posts/open", { method: "POST", data: { path } })).json();
  assert.equal(opened.document.metadata.pinned, true);
  assert.equal((await publish(opened)).status, 200);
  assert.equal((await publish(await create())).status, 200);
  noticeSources.set(path, noticeSources.get(path).replace("pinned: true", "pinned: true\ndraft: true"));
  assert.equal((await publish(draft)).status, 200);
});

test("linked pins use one slot, including legacy keys, until the last pinned version is removed", async () => {
  const addNotice = (lang, slug, key) => {
    const path = `_posts/${lang}/study-log/dev/2026-01-01-${slug}.md`;
    const content = existing.replace("lang: ko", `lang: ${lang}\npinned: true`).replace("slug: existing", `slug: ${slug}`);
    noticeSources.set(path, key ? content.replace("pinned: true", `pinned: true\ntranslation_key: ${key}`) : content);
    return path;
  };
  const english = addNotice("en", "english-title", "shared");
  const korean = addNotice("ko", "korean-title", "shared");
  for (let n = 1; n <= 3; n++) addNotice("en", `notice-${n}`);
  const publish = async (slug, key) => {
    const draft = await create(document({ slug, metadata: { lang: "ko", pinned: true, ...(key ? { translation_key: key } : {}) } }));
    return request(`/api/drafts/${draft.id}/publish`, { method: "POST", data: { version: draft.version } });
  };
  assert.equal((await publish("fifth")).status, 200);
  addNotice("en", "fifth", "fifth");
  assert.equal((await publish("sixth")).status, 422);
  const translated = await publish("notice-1");
  assert.equal(translated.status, 200);
  assert.equal((await translated.json()).draft.document.metadata.translation_key, "2026-01-01-notice-1");
  const opened = await (await request("/api/posts/open", { method: "POST", data: { path: korean } })).json();
  assert.equal((await request(`/api/drafts/${opened.id}/publish`, { method: "POST", data: { version: opened.version } })).status, 200);
  noticeSources.set(korean, noticeSources.get(korean).replace("pinned: true", "pinned: false"));
  assert.equal((await publish("sixth")).status, 422);
  assert.equal((await publish("another-slug", "2026-01-01-notice-2")).status, 200);
  noticeSources.set(english, noticeSources.get(english).replace("pinned: true", "draft: true"));
  assert.equal((await publish("sixth")).status, 200);
});

test("private drafts and media cannot be read without a session", async () => {
  const value = await create();
  for (const path of ["/api/session", "/api/site-settings", "/api/drafts", `/api/drafts/${value.id}`, `/api/media/${crypto.randomUUID()}`]) {
    const response = await mf.dispatchFetch(`${origin}${path}`);
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
  }
});
test("OAuth rejects mismatched state, tampered cookie, and other GitHub accounts", async () => {
  const wrongState = await login({ stateOverride: "wrong-state" });
  assert.equal(wrongState.response.headers.get("Location"), "/?login=failed");
  const tampered = await login({ cookieOverride: "writer_oauth=invalid" });
  assert.equal(tampered.response.headers.get("Location"), "/?login=failed");
  ownerId = 1234;
  try {
    const wrongOwner = await login();
    assert.equal(wrongOwner.response.headers.get("Location"), "/?login=owner-only");
    assert.equal(wrongOwner.cookie, undefined);
  } finally {
    ownerId = 170924802;
  }
});
test("cross-site and missing-CSRF mutations are denied", async () => {
  for (const headers of [{ Origin: "https://evil.example" }, { "X-CSRF-Token": "" }]) {
    const response = await request("/api/drafts", { method: "POST", data: { document: document() }, headers });
    assert.equal(response.status, 403);
  }
});
test("concurrent edits preserve the first saved revision", async () => {
  const value = await create();
  const first = await request(`/api/drafts/${value.id}`, {
    method: "PUT",
    data: { version: value.version, document: { ...value.document, title: "First device" } },
  });
  assert.equal(first.status, 200);
  const second = await request(`/api/drafts/${value.id}`, {
    method: "PUT",
    data: { version: value.version, document: { ...value.document, title: "Second device" } },
  });
  assert.equal(second.status, 409);
  const latest = await (await request(`/api/drafts/${value.id}`)).json();
  assert.equal(latest.document.title, "First device");
});
test("editing an existing post preserves its path and unrelated metadata", async () => {
  const opened = await request("/api/posts/open", { method: "POST", data: { path: sourcePath } });
  assert.equal(opened.status, 200);
  const value = await opened.json();
  assert.equal(value.document.metadata.giscus_comments, false);
  assert.equal(value.document.metadata.series, "Notes");
  const saved = await (
    await request(`/api/drafts/${value.id}`, {
      method: "PUT",
      data: { version: value.version, document: { ...value.document, title: "Updated title" } },
    })
  ).json();
  calls = [];
  const published = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: saved.version } });
  assert.equal(published.status, 200);
  const result = await published.json();
  assert.equal(result.path, sourcePath);
  assert.equal(result.draft.document.sourceSha, "d".repeat(40));
  const markdown = calls.find((call) => call.path.endsWith("/git/blobs") && call.data.encoding === "utf-8").data.content;
  assert.match(markdown, /giscus_comments: false/);
  assert.match(markdown, /series: Notes/);
  assert.equal(await prettier.check(markdown, { parser: "markdown", printWidth: 150, trailingComma: "es5" }), true);
});
test("publication commits the post and referenced images together, leaving unused images private", async () => {
  const value = await create();
  const image = async () =>
    (
      await request(`/api/drafts/${value.id}/media`, {
        method: "POST",
        headers: { "Content-Type": "image/png" },
        body: Uint8Array.from([137, 80, 78, 71]),
      })
    ).json();
  const used = await image();
  const unused = await image();
  const anon = await mf.dispatchFetch(`${origin}${used.url}`);
  assert.equal(anon.status, 401);
  const privateImage = await request(used.url);
  assert.equal(privateImage.headers.get("Content-Type"), "image/png");
  assert.deepEqual([...new Uint8Array(await privateImage.arrayBuffer())], [137, 80, 78, 71]);
  const saved = await (
    await request(`/api/drafts/${value.id}`, {
      method: "PUT",
      data: { version: value.version, document: { ...value.document, body: `![image](${used.url})` } },
    })
  ).json();
  calls = [];
  const published = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: saved.version } });
  assert.equal(published.status, 200);
  const tree = calls.find((call) => call.path.endsWith("/git/trees") && call.method === "POST").data.tree;
  assert.equal(tree.length, 2);
  assert.ok(tree.some((file) => file.path.endsWith(`${used.url.split("/").at(-1)}.png`)));
  assert.ok(!JSON.stringify(tree).includes(unused.url.split("/").at(-1)));
  const branch = calls.find((call) => call.path.endsWith("/git/refs/heads/main"));
  assert.equal(branch.data.force, false);
  const content = calls.find((call) => call.path.endsWith("/git/blobs") && call.data.encoding === "utf-8").data.content;
  assert.ok(!content.includes("/api/media/"));
  assert.match(content, /\/assets\/img\/posts\//);
});
test("5 MiB covers round-trip and publish unchanged in D1-safe chunks", async () => {
  const value = await create(document({ collection: "books", slug: "large-cover", metadata: { lang: "ko" } }));
  const bytes = Uint8Array.from({ length: 5 * 1024 * 1024 }, (_, index) => index % 251);
  const uploaded = await request(`/api/drafts/${value.id}/media`, {
    method: "POST",
    headers: { "Content-Type": "image/png" },
    body: bytes,
  });
  assert.equal(uploaded.status, 201);
  const image = await uploaded.json();
  const db = await mf.getD1Database("DB");
  const id = image.url.split("/").at(-1);
  const first = await db.prepare("SELECT size, length(data) AS length FROM media WHERE id = ?").bind(id).first();
  const chunks = await db.prepare("SELECT position, length(data) AS length FROM media_chunks WHERE media_id = ? ORDER BY position").bind(id).all();
  assert.equal(first.size, bytes.length);
  assert.equal(first.length, 1024 * 1024);
  assert.deepEqual(
    chunks.results.map((chunk) => chunk.position),
    [1, 2, 3, 4]
  );
  assert.ok(chunks.results.every((chunk) => chunk.length === 1024 * 1024));
  assert.equal((await mf.dispatchFetch(`${origin}${image.url}`)).status, 401);
  assert.deepEqual(new Uint8Array(await (await request(image.url)).arrayBuffer()), bytes);
  const saved = await (
    await request(`/api/drafts/${value.id}`, {
      method: "PUT",
      data: { version: value.version, document: { ...value.document, metadata: { lang: "ko", cover: image.url } } },
    })
  ).json();
  calls = [];
  const published = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: saved.version } });
  assert.equal(published.status, 200);
  const blob = calls.find((call) => call.path.endsWith("/git/blobs") && call.data.encoding === "base64");
  assert.deepEqual(new Uint8Array(Buffer.from(blob.data.content, "base64")), bytes);
  const content = calls.find((call) => call.path.endsWith("/git/blobs") && call.data.encoding === "utf-8").data.content;
  assert.match(content, /cover: \/assets\/img\/books\//);
});
test("oversized uploads leave no partial media and incomplete chunks cannot be published", async () => {
  const value = await create();
  const response = await request(`/api/drafts/${value.id}/media`, {
    method: "POST",
    headers: { "Content-Type": "image/png" },
    body: new Uint8Array(5 * 1024 * 1024 + 1),
  });
  assert.equal(response.status, 413);
  const db = await mf.getD1Database("DB");
  assert.equal((await db.prepare("SELECT count(*) AS count FROM media WHERE draft_id = ?").bind(value.id).first()).count, 0);
  const image = await (
    await request(`/api/drafts/${value.id}/media`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: new Uint8Array(1024 * 1024 + 1),
    })
  ).json();
  await db.prepare("DELETE FROM media_chunks WHERE media_id = ?").bind(image.url.split("/").at(-1)).run();
  assert.equal((await request(image.url)).status, 422);
  const saved = await (
    await request(`/api/drafts/${value.id}`, {
      method: "PUT",
      data: { version: value.version, document: { ...value.document, body: `![image](${image.url})` } },
    })
  ).json();
  calls = [];
  const publish = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: saved.version } });
  assert.equal(publish.status, 422);
  assert.ok(!calls.some((call) => call.path.endsWith("/git/blobs")));
});
test("invalid posts do not write to GitHub, and concurrent branch updates leave drafts recoverable", async () => {
  const value = await create(document({ date: "2026-13-90" }));
  calls = [];
  const invalid = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: value.version } });
  assert.equal(invalid.status, 422);
  assert.equal(calls.length, 0);
  const valid = await create();
  failBranch = true;
  try {
    const result = await request(`/api/drafts/${valid.id}/publish`, { method: "POST", data: { version: valid.version } });
    assert.equal(result.status, 409);
  } finally {
    failBranch = false;
  }
  const retry = await request(`/api/drafts/${valid.id}/publish`, { method: "POST", data: { version: valid.version } });
  assert.equal(retry.status, 200);
});
test("the blog can use bearer sessions without cross-site cookies, while other origins are blocked", async () => {
  const token = auth.cookie.split("=")[1];
  const response = await mf.dispatchFetch(`${origin}/api/session`, {
    headers: { Origin: "https://yonayonay.github.io", Authorization: `Bearer ${token}` },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "https://yonayonay.github.io");
  const preflight = await mf.dispatchFetch(`${origin}/api/drafts`, {
    method: "OPTIONS",
    headers: { Origin: "https://yonayonay.github.io", "Access-Control-Request-Headers": "authorization,content-type,x-csrf-token" },
  });
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get("Access-Control-Allow-Headers"), /Authorization/);
  const blocked = await mf.dispatchFetch(`${origin}/api/drafts`, { method: "OPTIONS", headers: { Origin: "https://evil.example" } });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.headers.get("Access-Control-Allow-Origin"), null);
});
test("site login returns to the fixed admin address with its client nonce", async () => {
  const nonce = crypto.randomUUID();
  const start = await mf.dispatchFetch(`${origin}/auth/login?editor=site&client_state=${nonce}&redirect=https://evil.example`, {
    redirect: "manual",
  });
  const authorization = new URL(start.headers.get("Location"));
  const callback = await mf.dispatchFetch(`${origin}/auth/callback?code=test-code&state=${authorization.searchParams.get("state")}`, {
    redirect: "manual",
    headers: { Cookie: start.headers.get("Set-Cookie").split(";")[0] },
  });
  const target = new URL(callback.headers.get("Location"));
  const cookie = callback.headers.getSetCookie().find((value) => value.startsWith("writer_session="));
  assert.match(cookie, /HttpOnly; SameSite=Lax; Max-Age=2592000; Secure/);
  assert.equal(target.origin, "https://yonayonay.github.io");
  assert.equal(target.pathname, "/admin/");
  const fragment = new URLSearchParams(target.hash.slice(1));
  assert.equal(fragment.get("state"), nonce);
  assert.match(fragment.get("session"), /^[a-f0-9]{64}$/);
  const db = await mf.getD1Database("DB");
  const id = createHash("sha256").update(fragment.get("session")).digest("base64url");
  const { expires } = await db.prepare("SELECT expires FROM sessions WHERE id = ?").bind(id).first();
  assert.ok(expires - Date.now() > 29 * 24 * 60 * 60 * 1000);
  const resume = `${origin}/auth/login?editor=site&client_state=${nonce}&resume=1`;
  const headers = { Cookie: cookie.split(";")[0] };
  assert.equal((await mf.dispatchFetch(resume, { redirect: "manual", headers })).headers.get("Location"), target.href);
  await db.prepare("UPDATE sessions SET expires = 0 WHERE id = ?").bind(id).run();
  assert.equal((await mf.dispatchFetch(resume, { redirect: "manual", headers })).headers.get("Location"), "https://yonayonay.github.io/admin/");
});
test("category edits retain the original file and record old category routes", async () => {
  const opened = await (await request("/api/posts/open", { method: "POST", data: { path: sourcePath } })).json();
  await (await mf.getD1Database("DB")).prepare("DELETE FROM drafts WHERE id = ?").bind(opened.id).run();
  const fresh = await (await request("/api/posts/open", { method: "POST", data: { path: sourcePath } })).json();
  const updated = await request(`/api/drafts/${fresh.id}`, {
    method: "PUT",
    data: { version: fresh.version, document: { ...fresh.document, category: "life-thoughts/retrospect" } },
  });
  assert.equal(updated.status, 200);
  const saved = await updated.json();
  const published = await request(`/api/drafts/${fresh.id}/publish`, { method: "POST", data: { version: saved.version } });
  assert.equal(published.status, 200);
  const result = await published.json();
  assert.equal(result.path, sourcePath);
  assert.equal(result.draft.document.category, "life-thoughts/retrospect");
  assert.deepEqual(result.draft.document.metadata.categories, ["life-thoughts/retrospect"]);
  assert.ok(result.draft.document.metadata.legacy_categories.includes("study-log/dev"));
});

test("settings load existing favorites and category usage only for the owner", async () => {
  const response = await request("/api/site-settings");
  assert.equal(response.status, 200);
  const value = await response.json();
  assert.equal(value.sha, settingsSha);
  assert.deepEqual(value.settings.favorites, configuredSettings.favorites);
  assert.ok(value.usage["study-log/dev"] >= 1);
});
test("settings save writes only configuration atomically and refuses stale revisions", async () => {
  const settings = structuredClone(configuredSettings);
  settings.categories[0].name = "Development notes";
  settings.categories[0].name_ko = "개발 기록";
  settings.categories[0].children[0].name_ko = "개발 이야기";
  settings.blogDescription = "New English blog introduction";
  settings.blogDescriptionKo = "새 한국어 블로그 소개";
  settings.favorites.reverse();
  settings.favorites.push({ name: "New group", items: [{ title: "Example", href: "https://example.com", note: "A note" }] });
  calls = [];
  const result = await request("/api/site-settings", { method: "PUT", data: { settings, sha: settingsSha } });
  assert.equal(result.status, 200, await result.clone().text());
  const tree = calls.find((call) => call.path.endsWith("/git/trees") && call.method === "POST");
  assert.deepEqual(
    tree.data.tree.map((entry) => entry.path),
    ["_data/site-settings.json"]
  );
  const content = calls.find((call) => call.path.endsWith("/git/blobs") && call.method === "POST").data.content;
  assert.equal(await prettier.check(content, { parser: "json", printWidth: 150, trailingComma: "es5" }), true);
  const parsed = JSON.parse(content);
  assert.equal(parsed.blogDescription, settings.blogDescription);
  assert.equal(parsed.blogDescriptionKo, settings.blogDescriptionKo);
  assert.equal(parsed.categories[0].name, "Development notes");
  assert.equal(parsed.categories[0].name_ko, "개발 기록");
  assert.equal(parsed.categories[0].children[0].name_ko, "개발 이야기");
  assert.equal(parsed.categories[0].children[0].slug, "dev");
  assert.equal(parsed.favorites.at(-1).items[0].href, "https://example.com");
  assert.equal(calls.find((call) => call.method === "PATCH").data.force, false);
  calls = [];
  assert.equal((await request("/api/site-settings", { method: "PUT", data: { settings, sha: "0".repeat(40) } })).status, 409);
  assert.ok(!calls.some((call) => call.path.endsWith("/git/blobs") && call.method === "POST"));
});
test("older settings clients retain saved descriptions when updating other settings", async () => {
  const original = structuredClone(configuredSettings);
  try {
    configuredSettings.blogDescription = "Published custom English";
    configuredSettings.blogDescriptionKo = "이미 반영한 한국어 소개";
    configuredSettings.seoDescription = "Previously saved search description";
    configuredSettings.seoDescriptionKo = "이미 저장한 검색 설명";
    configuredSettings.siteTitle = "Published custom title";
    configuredSettings.usefulInfo.enabled = false;
    configuredSettings.privacy.body = "Existing custom Privacy content";
    const legacy = { categories: configuredSettings.categories, favorites: configuredSettings.favorites };
    calls = [];
    const response = await request("/api/site-settings", { method: "PUT", data: { settings: legacy, sha: settingsSha } });
    assert.equal(response.status, 200, await response.clone().text());
    const content = JSON.parse(calls.find((call) => call.path.endsWith("/git/blobs") && call.method === "POST").data.content);
    assert.equal(content.blogDescription, configuredSettings.blogDescription);
    assert.equal(content.blogDescriptionKo, configuredSettings.blogDescriptionKo);
    assert.equal(content.seoDescription, configuredSettings.seoDescription);
    assert.equal(content.seoDescriptionKo, configuredSettings.seoDescriptionKo);
    assert.equal(content.siteTitle, configuredSettings.siteTitle);
    assert.equal(content.usefulInfo.enabled, false);
    assert.deepEqual(content.privacy, configuredSettings.privacy);
  } finally {
    configuredSettings = original;
  }
});
test("Privacy changes stamp their own modification date without changing unrelated site content", async () => {
  const settings = structuredClone(configuredSettings);
  settings.privacy.body += "\n\nNew Privacy paragraph.";
  calls = [];
  const result = await request("/api/site-settings", { method: "PUT", data: { settings, sha: settingsSha } });
  assert.equal(result.status, 200, await result.clone().text());
  const saved = (await result.json()).settings;
  assert.equal(saved.privacy.body, settings.privacy.body);
  assert.match(saved.privacy.updated, /^\d{4}-\d{2}-\d{2}$/);
  assert.notEqual(saved.privacy.updated, configuredSettings.privacy.updated);
  assert.equal(saved.privacy.bodyKo, configuredSettings.privacy.bodyKo);
  assert.equal(saved.siteTitle, configuredSettings.siteTitle);
  assert.deepEqual(saved.usefulInfo, configuredSettings.usefulInfo);
});
test("settings reject formatted files beyond the readable size limit before creating GitHub blobs", async () => {
  const settings = {
    ...structuredClone(configuredSettings),
    favorites: [200, 200, 100].map((count, group) => ({
      name: `Large group ${group}`,
      items: Array.from({ length: count }, (_, index) => ({ title: `Link ${index}`, href: `https://example.com/${"a".repeat(1200)}` })),
    })),
  };
  assert.ok(Buffer.byteLength(JSON.stringify({ settings, sha: settingsSha })) < 650_000);
  calls = [];
  const response = await request("/api/site-settings", { method: "PUT", data: { settings, sha: settingsSha } });
  assert.equal(response.status, 413, await response.clone().text());
  assert.ok(!calls.some((call) => call.path.endsWith("/git/blobs") && call.method === "POST"));
});
test("settings reject unsafe links, duplicate slugs, deleted used categories, and CSRF", async () => {
  const invalidLink = structuredClone(configuredSettings);
  invalidLink.favorites[0].items[0].href = "javascript:alert(1)";
  const duplicate = structuredClone(configuredSettings);
  duplicate.categories.push(duplicate.categories[0]);
  const removed = structuredClone(configuredSettings);
  removed.categories[0].children = removed.categories[0].children.filter((child) => child.slug !== "dev");
  const invalidDescription = { ...configuredSettings, blogDescriptionKo: "x".repeat(501) };
  for (const settings of [invalidLink, duplicate, removed, invalidDescription]) {
    calls = [];
    const response = await request("/api/site-settings", { method: "PUT", data: { settings, sha: settingsSha } });
    assert.equal(response.status, 422, await response.clone().text());
    assert.ok(!calls.some((call) => call.path.endsWith("/git/blobs") && call.method === "POST"));
  }
  assert.equal(
    (
      await request("/api/site-settings", {
        method: "PUT",
        data: { settings: configuredSettings, sha: settingsSha },
        headers: { "X-CSRF-Token": "" },
      })
    ).status,
    403
  );
});
test("settings protect categories used by new drafts and handle concurrent branch writes", async () => {
  await create(document({ category: "money-talk/property" }));
  const removed = structuredClone(configuredSettings);
  removed.categories.find((group) => group.slug === "money-talk").children = removed.categories
    .find((group) => group.slug === "money-talk")
    .children.filter((child) => child.slug !== "property");
  assert.equal((await request("/api/site-settings", { method: "PUT", data: { settings: removed, sha: settingsSha } })).status, 422);
  failBranch = true;
  try {
    assert.equal((await request("/api/site-settings", { method: "PUT", data: { settings: configuredSettings, sha: settingsSha } })).status, 409);
  } finally {
    failBranch = false;
  }
});

test("styled HTML and table images publish with referenced media while missing HTML images are rejected", async () => {
  const value = await create();
  const image = await (
    await request(`/api/drafts/${value.id}/media`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: Uint8Array.from([137, 80, 78, 71]),
    })
  ).json();
  const body = `<p style="text-align: center"><span style="font-size: 24px">Styled text</span></p><table><tbody><tr><td><img src="${image.url}" alt="Chart"></td></tr></tbody></table>`;
  const saved = await (
    await request(`/api/drafts/${value.id}`, { method: "PUT", data: { version: value.version, document: { ...value.document, body } } })
  ).json();
  calls = [];
  const result = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: saved.version } });
  assert.equal(result.status, 200, await result.clone().text());
  const output = (await result.json()).draft.document.body;
  assert.match(output, /font-size: 24px/);
  assert.match(output, /text-align: center/);
  assert.ok(output.includes("/assets/img/posts/") && !output.includes("/api/media/"));
  for (const src of ["/assets/img/missing.png", "blob:temporary-image"]) {
    const bad = await create(document({ body: `<img src="${src}">` }));
    calls = [];
    assert.equal((await request(`/api/drafts/${bad.id}/publish`, { method: "POST", data: { version: bad.version } })).status, 422);
    assert.ok(!calls.some((call) => call.path.endsWith("/git/blobs") && call.method === "POST"));
  }
});
test("books and projects have separate authenticated libraries and private drafts", async () => {
  const book = await create(document({ collection: "books", title: "Private book", category: "books-only/private" }));
  const project = await create(document({ collection: "projects", title: "Private project" }));
  for (const [kind, expected] of [
    ["blog", sourcePath],
    ["books", bookPath],
    ["projects", projectPath],
  ]) {
    const response = await request(`/api/posts?collection=${kind}`);
    assert.equal(response.status, 200);
    assert.deepEqual(
      (await response.json()).posts.map((item) => item.path),
      [expected]
    );
    assert.equal((await mf.dispatchFetch(`${origin}/api/posts?collection=${kind}`)).status, 401);
  }
  const books = (await (await request("/api/drafts?collection=books")).json()).drafts;
  const projects = (await (await request("/api/drafts?collection=projects")).json()).drafts;
  assert.ok(books.some((item) => item.id === book.id));
  assert.ok(!books.some((item) => item.id === project.id));
  assert.ok(projects.some((item) => item.id === project.id));
  assert.ok(!(await (await request("/api/drafts")).json()).drafts.some((item) => item.id === book.id));
  assert.equal((await request("/api/posts?collection=pages")).status, 400);
  assert.equal(
    (
      await request(`/api/drafts/${book.id}`, {
        method: "PUT",
        data: { version: book.version, document: { ...book.document, collection: "projects" } },
      })
    ).status,
    400
  );
  const settings = await (await request("/api/site-settings")).json();
  assert.equal(settings.usage["books-only/private"], undefined);
});

test("editing a Unicode book path preserves metadata and updates its review", async () => {
  const opened = await request("/api/posts/open", { method: "POST", data: { path: bookPath } });
  assert.equal(opened.status, 200);
  const value = await opened.json();
  assert.equal(value.document.collection, "books");
  assert.equal(value.document.metadata.isbn, 7539967447);
  const saved = await (
    await request(`/api/drafts/${value.id}`, {
      method: "PUT",
      data: {
        version: value.version,
        document: {
          ...value.document,
          title: "Updated book",
          body: "Updated review.",
          metadata: { ...value.document.metadata, author: "Updated author" },
        },
      },
    })
  ).json();
  calls = [];
  const response = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: saved.version } });
  assert.equal(response.status, 200, await response.clone().text());
  const result = await response.json();
  assert.equal(result.path, bookPath);
  assert.equal(result.draft.document.collection, "books");
  const content = calls.find((call) => call.path.endsWith("/git/blobs") && call.data.encoding === "utf-8").data.content;
  assert.match(content, /author: Updated author/);
  assert.match(content, /stars: 3/);
  assert.match(content, /isbn: 7539967447/);
  assert.match(content, /finished: 2025-07-14/);
  assert.match(content, /status: Finished/);
  assert.match(content, /custom_marker: keep-this/);
  assert.match(content, /categories: parenting education/);
  assert.match(content, /^date: ['"]?2026-01-07['"]?$/m);
  assert.ok(!/^category_override:|^legacy_categories:/m.test(content));
  assert.match(content, /Updated review/);
});

test("new books record the first publication date without requiring blog fields and reject invalid metadata", async () => {
  const value = await create(
    document({
      collection: "books",
      date: "",
      category: "",
      tags: [],
      body: "",
      description: "",
      metadata: { author: "Book author" },
    })
  );
  calls = [];
  const response = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: value.version } });
  assert.equal(response.status, 200, await response.clone().text());
  const result = await response.json();
  assert.equal(result.path, `_books/ko/${value.document.slug}.md`);
  assert.equal(result.draft.document.metadata.date, new Date().toISOString().slice(0, 10));
  for (const metadata of [{ stars: 6 }, { finished: "2026-02-30" }, { date: "2026-02-30" }, { buy_link: "javascript:alert(1)" }]) {
    const invalid = await create(document({ collection: "books", metadata }));
    calls = [];
    const response = await request(`/api/drafts/${invalid.id}/publish`, { method: "POST", data: { version: invalid.version } });
    assert.equal(response.status, 422);
    assert.equal(calls.length, 0);
  }
});

test("existing projects retain their URL and structured notes when republished", async () => {
  const response = await request("/api/posts/open", { method: "POST", data: { path: projectPath } });
  assert.equal(response.status, 200);
  const value = await response.json();
  assert.equal(value.document.slug, "2026-05-06-site-platform");
  assert.match(value.document.body, /Original project body/);
  assert.deepEqual(value.document.metadata.highlights, ["Original highlight"]);
  assert.deepEqual(value.document.metadata.lessons, ["Original lesson"]);
  assert.match(value.document.body, /\[Repository\]/);
  assert.ok(!("links" in value.document.metadata));
  const saved = await (
    await request(`/api/drafts/${value.id}`, {
      method: "PUT",
      data: {
        version: value.version,
        document: {
          ...value.document,
          metadata: {
            ...value.document.metadata,
            role: "Lead developer",
            stack: ["Astro", "Workers"],
            highlights: ["New highlight"],
            review: "A personal reflection.",
            links: [{ label: "Demo", url: "https://example.com" }],
          },
        },
      },
    })
  ).json();
  calls = [];
  const published = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: saved.version } });
  assert.equal(published.status, 200, await published.clone().text());
  const result = await published.json();
  assert.equal(result.path, projectPath);
  assert.equal(result.draft.document.metadata.related_publications, false);
  assert.deepEqual(result.draft.document.metadata.stack, ["Astro", "Workers"]);
  assert.deepEqual(result.draft.document.metadata.highlights, ["New highlight"]);
  assert.deepEqual(result.draft.document.metadata.lessons, ["Original lesson"]);
  assert.equal(result.draft.document.metadata.review, "A personal reflection.");
  assert.match(result.draft.document.body, /\[Demo\]\(https:\/\/example.com\/\)/);
  assert.ok(!("links" in result.draft.document.metadata));
  assert.equal(calls.find((call) => call.path.endsWith("/git/refs/heads/main")).data.force, false);
});

test("old private project drafts retain structured notes and migrate only legacy links", async () => {
  const original = document({
    collection: "projects",
    body: "## My own topic\n\n自由롭게 작성한 본문.",
    metadata: {
      highlights: ["A task", "<script>alert(1)</script>"],
      lessons: ["A lesson"],
      links: [{ label: "[Custom link]", url: "https://example.com/a)b" }],
      role: "Developer",
    },
  });
  const value = await create(original);
  const loaded = await (await request(`/api/drafts/${value.id}`)).json();
  assert.match(loaded.document.body, /## My own topic/);
  assert.deepEqual(loaded.document.metadata.highlights, original.metadata.highlights);
  assert.deepEqual(loaded.document.metadata.lessons, original.metadata.lessons);
  assert.ok(loaded.document.body.includes("[\\[Custom link\\]](<https://example.com/a)b>)"));
  assert.equal(loaded.document.metadata.role, "Developer");
  assert.ok(!("links" in loaded.document.metadata));
  const saved = await request(`/api/drafts/${value.id}`, { method: "PUT", data: { version: value.version, document: loaded.document } });
  assert.equal(saved.status, 200);
  const reloaded = await (await request(`/api/drafts/${value.id}`)).json();
  assert.equal(reloaded.document.body, loaded.document.body);
  const published = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: reloaded.version } });
  assert.equal(published.status, 200, await published.clone().text());
  const result = await published.json();
  assert.ok(!("links" in result.draft.document.metadata));
  assert.deepEqual(result.draft.document.metadata.highlights, original.metadata.highlights);
  assert.deepEqual(result.draft.document.metadata.lessons, original.metadata.lessons);
  assert.doesNotMatch(result.draft.document.body, /A task/);
});

test("projects with only a title and destination publish without a body", async () => {
  const destination = "https://example.com/project";
  const draft = await create(
    document({ collection: "projects", slug: "linked-project", description: "", body: "", metadata: { redirect: destination } })
  );
  const response = await request(`/api/drafts/${draft.id}/publish`, { method: "POST", data: { version: draft.version } });
  assert.equal(response.status, 200, await response.clone().text());
  const { draft: published } = await response.json();
  assert.equal(published.document.metadata.redirect, destination);
  assert.equal(published.document.body.trim(), "");
});

test("project cover attachments publish atomically and unsafe paths and links are rejected", async () => {
  const value = await create(document({ collection: "projects" }));
  const image = await (
    await request(`/api/drafts/${value.id}/media`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: Uint8Array.from([137, 80, 78, 71]),
    })
  ).json();
  const saved = await (
    await request(`/api/drafts/${value.id}`, {
      method: "PUT",
      data: { version: value.version, document: { ...value.document, metadata: { img: image.url } } },
    })
  ).json();
  calls = [];
  const published = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: saved.version } });
  assert.equal(published.status, 200, await published.clone().text());
  const result = await published.json();
  assert.match(result.draft.document.metadata.img, /^\/assets\/img\/projects\//);
  const tree = calls.find((call) => call.path.endsWith("/git/trees") && call.method === "POST").data.tree;
  assert.equal(tree.length, 2);
  assert.ok(tree.some((file) => file.path.startsWith("_projects/")));
  assert.ok(tree.some((file) => file.path.startsWith("astro/public/assets/img/projects/")));
  const invalid = await create(document({ collection: "projects", metadata: { links: [{ label: "Unsafe", url: "javascript:alert(1)" }] } }));
  calls = [];
  assert.equal((await request(`/api/drafts/${invalid.id}/publish`, { method: "POST", data: { version: invalid.version } })).status, 422);
  assert.equal(calls.length, 0);
  for (const path of ["_books/../_pages/about.md", "_pages/privacy.md", "_projects/../../README.md"]) {
    assert.equal((await request("/api/posts/open", { method: "POST", data: { path } })).status, 400);
  }
});

test("about editing keeps one working copy, preserves home settings and publishes profile photos atomically", async () => {
  const library = await (await request("/api/posts?collection=about")).json();
  assert.deepEqual(
    library.posts.map((post) => post.path),
    [aboutPath, aboutKoPath]
  );
  for (const path of ["_pages/privacy.md", "_pages/../about.md", "_pages/about-copy.md"]) {
    assert.equal((await request("/api/posts/open", { method: "POST", data: { path } })).status, 400);
  }
  assert.equal((await request("/api/drafts", { method: "POST", data: { document: document({ collection: "about" }) } })).status, 400);
  const opened = await request("/api/posts/open", { method: "POST", data: { path: aboutPath } });
  assert.equal(opened.status, 200);
  let value = await opened.json();
  const original = value.document;
  assert.equal(original.collection, "about");
  assert.equal(original.date, "");
  assert.equal(original.slug, "about");
  assert.equal((await (await request("/api/posts/open", { method: "POST", data: { path: aboutPath } })).json()).id, value.id);
  const originalProfile = original.metadata.profile;
  async function update(metadata) {
    const response = await request(`/api/drafts/${value.id}`, {
      method: "PUT",
      data: { version: value.version, document: { ...original, body: "## Updated introduction\n\nA new profile body.", metadata } },
    });
    assert.equal(response.status, 200, await response.clone().text());
    value = await response.json();
  }
  for (const metadata of [
    { ...original.metadata, permalink: "/other/" },
    { ...original.metadata, profile: [] },
    { ...original.metadata, profile: { ...originalProfile, image: "javascript:alert(1)" } },
    { ...original.metadata, profile: { ...originalProfile, image: "../private.png" } },
  ]) {
    await update(metadata);
    calls = [];
    assert.equal((await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: value.version } })).status, 422);
    assert.equal(calls.length, 0);
  }
  for (const image of [`/api/media/${crypto.randomUUID()}`, "/assets/img/missing-profile.jpg"]) {
    await update({ ...original.metadata, profile: { ...originalProfile, image } });
    calls = [];
    assert.equal((await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: value.version } })).status, 422);
    assert.ok(!calls.some((call) => call.method !== "GET" && !(call.path === "/graphql" && /^query\b/.test(call.data.query))));
  }
  const imageResponse = await request(`/api/drafts/${value.id}/media`, {
    method: "POST",
    headers: { "Content-Type": "image/png" },
    body: Uint8Array.from([137, 80, 78, 71]),
  });
  assert.equal(imageResponse.status, 201);
  const image = await imageResponse.json();
  await update({
    ...original.metadata,
    subtitle: "New subtitle",
    profile: { ...originalProfile, name: "New name", location: "Seoul", bio: "New short bio", image: image.url },
  });
  const stale = await request(`/api/drafts/${value.id}`, { method: "PUT", data: { version: value.version - 1, document: value.document } });
  assert.equal(stale.status, 409);
  const listing = await (await request("/api/drafts?collection=about")).json();
  assert.deepEqual(
    listing.drafts.map((draft) => draft.id),
    [value.id]
  );
  calls = [];
  const published = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: value.version } });
  assert.equal(published.status, 200, await published.clone().text());
  const result = await published.json();
  assert.equal(result.path, aboutPath);
  assert.equal(result.draft.document.collection, "about");
  const metadata = result.draft.document.metadata;
  assert.match(metadata.profile.image, /^\/assets\/img\/about\//);
  assert.equal(metadata.profile.name, "New name");
  assert.equal(metadata.profile.align, originalProfile.align);
  assert.equal(metadata.profile.image_circular, originalProfile.image_circular);
  assert.equal(metadata.profile.more_info, originalProfile.more_info);
  assert.deepEqual(metadata.useful_info, original.metadata.useful_info);
  assert.deepEqual(metadata.latest_posts, original.metadata.latest_posts);
  assert.equal(metadata.permalink, "/");
  assert.equal(metadata.layout, "about");
  assert.ok(!("date" in metadata));
  const tree = calls.find((call) => call.path.endsWith("/git/trees") && call.method === "POST").data.tree;
  assert.equal(tree.length, 2);
  assert.ok(tree.some((file) => file.path === aboutPath));
  assert.ok(tree.some((file) => file.path.startsWith("astro/public/assets/img/about/")));
  assert.equal(calls.find((call) => call.path.endsWith("/git/refs/heads/main")).data.force, false);
});

test("translated book publication reuses the original cover and Markdown and HTML images without new image blobs", async () => {
  const opened = await (await request("/api/posts/open", { method: "POST", data: { path: bookPath } })).json();
  const original = {
    ...opened.document,
    metadata: { ...opened.document.metadata, lang: "ko", translation_key: "translation-image-test" },
    body: '## 원문\n\n![사진](/assets/img/prof_pic.jpg)\n\n문단\n\n<table><tr><td><img src="/assets/img/prof_pic.jpg" alt="사진"></td></tr></table>',
  };
  const translated = model.translationDraft(original);
  assert.equal(translated.body, original.body);
  assert.equal(translated.metadata.cover, original.metadata.cover);
  const value = await create({ ...translated, title: "English review", slug: "translated-review" });
  calls = [];
  const published = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: value.version } });
  assert.equal(published.status, 200, await published.clone().text());
  const result = await published.json();
  assert.equal(result.path, "_books/en/translated-review.md");
  const blobs = calls.filter((call) => call.path.endsWith("/git/blobs"));
  assert.equal(blobs.length, 1);
  assert.equal(blobs[0].data.encoding, "utf-8");
  assert.match(blobs[0].data.content, /cover: assets\/img\/book_covers\//);
  assert.match(blobs[0].data.content, /!\[사진\]\(\/assets\/img\/prof_pic.jpg\)/);
  assert.match(blobs[0].data.content, /<img src="\/assets\/img\/prof_pic.jpg"/);
  assert.equal(calls.find((call) => call.path.endsWith("/git/trees") && call.method === "POST").data.tree.length, 1);
});

test("English translations may share a Korean slug, while duplicate translation groups are rejected", async () => {
  // Earlier mock writes changed D1 but this fixture starts back at the original Git revision.
  const db = await mf.getD1Database("DB");
  await db.prepare("DELETE FROM drafts WHERE json_extract(document, '$.sourcePath') = ?").bind(sourcePath).run();
  const opened = await (await request("/api/posts/open", { method: "POST", data: { path: sourcePath } })).json();
  const original = opened.document;
  const english = await create(
    document({
      title: "English translation",
      date: original.date,
      slug: original.slug,
      metadata: { lang: "en" },
    })
  );
  const published = await request(`/api/drafts/${english.id}/publish`, { method: "POST", data: { version: english.version } });
  assert.equal(published.status, 200, await published.clone().text());
  const result = await published.json();
  assert.equal(result.path, "_posts/en/study-log/dev/2026-01-01-existing.md");
  assert.equal(result.draft.document.metadata.lang, "en");
  assert.equal(result.draft.document.metadata.translation_key, original.metadata.translation_key);
  // The mock repository doesn't retain this publication in the next test.
  assert.equal((await request(`/api/drafts/${english.id}`, { method: "DELETE", data: { version: result.draft.version } })).status, 200);
  const duplicate = await create(document({ metadata: { lang: "ko", translation_key: original.metadata.translation_key } }));
  calls = [];
  assert.equal((await request(`/api/drafts/${duplicate.id}/publish`, { method: "POST", data: { version: duplicate.version } })).status, 409);
  assert.ok(!calls.some((call) => call.method === "POST" && call.path.endsWith("/git/blobs")));
  assert.equal((await request("/api/drafts", { method: "POST", data: { document: document({ metadata: { lang: "fr" } }) } })).status, 422);
});

test("correcting a post language refuses an occupied destination and preserves a legacy source path", async () => {
  const path = "_posts/en/study-log/dev/2026-01-01-language-fix.md";
  const destination = path.replace("_posts/en/", "_posts/ko/");
  const content = existing.replace("lang: ko", "lang: en").replace("slug: existing", "slug: language-fix");
  noticeSources.set(path, content);
  noticeSources.set(destination, content.replace("lang: en", "lang: ko"));
  const opened = await (await request("/api/posts/open", { method: "POST", data: { path } })).json();
  const corrected = { ...opened.document, metadata: { ...opened.document.metadata, lang: "ko" } };
  const response = await request(`/api/drafts/${opened.id}`, { method: "PUT", data: { version: opened.version, document: corrected } });
  assert.equal(response.status, 200, await response.clone().text());
  const saved = await response.json();
  assert.equal(saved.document.sourcePath, path);
  calls = [];
  const collision = await request(`/api/drafts/${saved.id}/publish`, { method: "POST", data: { version: saved.version } });
  assert.equal(collision.status, 409);
  assert.ok(!calls.some((call) => call.path.endsWith("/git/blobs") || call.path.endsWith("/git/refs/heads/main")));
  assert.equal(model.postPath({ ...corrected, sourcePath }), sourcePath);
});

test("Korean About edits its own source and profile without changing English About", async () => {
  const value = await (await request("/api/posts/open", { method: "POST", data: { path: aboutKoPath } })).json();
  assert.equal(value.document.metadata.lang, "ko");
  assert.equal(value.document.metadata.permalink, "/ko/");
  const saved = await (
    await request(`/api/drafts/${value.id}`, {
      method: "PUT",
      data: {
        version: value.version,
        document: {
          ...value.document,
          body: "수정된 한국어 소개",
          metadata: { ...value.document.metadata, profile: { ...value.document.metadata.profile, bio: "새 소개" } },
        },
      },
    })
  ).json();
  calls = [];
  const result = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: saved.version } });
  assert.equal(result.status, 200, await result.clone().text());
  const tree = calls.find((call) => call.path.endsWith("/git/trees") && call.method === "POST").data.tree;
  assert.ok(tree.some((file) => file.path === aboutKoPath));
  assert.ok(!tree.some((file) => file.path === aboutPath));
});

test("trash preserves private attachments and the document, hides active access, and restores them with revision protection", async () => {
  const value = await create(document({ collection: "books", title: "Private review" }));
  const media = await (
    await request(`/api/drafts/${value.id}/media`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: Uint8Array.from([137, 80, 78, 71]),
    })
  ).json();
  const saved = await (
    await request(`/api/drafts/${value.id}`, {
      method: "PUT",
      data: { version: value.version, document: { ...value.document, metadata: { cover: media.url } } },
    })
  ).json();
  for (const headers of [{ Origin: "https://evil.example" }, { "X-CSRF-Token": "" }]) {
    assert.equal((await request(`/api/drafts/${value.id}`, { method: "DELETE", data: { version: saved.version }, headers })).status, 403);
  }
  assert.equal((await request(`/api/drafts/${value.id}`, { method: "DELETE", data: { version: value.version } })).status, 409);
  const db = await mf.getD1Database("DB");
  await db
    .prepare("UPDATE drafts SET publishing = ? WHERE id = ?")
    .bind(Date.now() + 600000, value.id)
    .run();
  assert.equal((await request(`/api/drafts/${value.id}`, { method: "DELETE", data: { version: saved.version } })).status, 409);
  await db.prepare("UPDATE drafts SET publishing = 0 WHERE id = ?").bind(value.id).run();
  calls = [];
  assert.equal((await request(`/api/drafts/${value.id}`, { method: "DELETE", data: { version: saved.version } })).status, 200);
  assert.equal((await request(`/api/drafts/${value.id}`)).status, 404);
  assert.equal((await request(media.url)).status, 404);
  assert.equal((await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: saved.version } })).status, 404);
  const active = await (await request("/api/drafts?collection=books")).json();
  assert.ok(!active.drafts.some((d) => d.id === value.id));
  const trash = await (await request("/api/drafts?collection=books&trash=1")).json();
  const item = trash.drafts.find((d) => d.id === value.id);
  assert.ok(item);
  assert.equal((await request(`/api/drafts/${value.id}/restore`, { method: "POST", data: { version: saved.version } })).status, 409);
  const restored = await (await request(`/api/drafts/${value.id}/restore`, { method: "POST", data: { version: item.version } })).json();
  assert.deepEqual(restored.document, saved.document);
  assert.equal((await request(media.url)).status, 200);
  assert.ok(!calls.some((call) => call.path.includes("/git/")));
});

test("the library compares legacy working copies with the published content independently of revisions and key order", async () => {
  const path = "_posts/study-log/dev/2026-01-01-legacy-library.md";
  noticeSources.set(path, existing);
  const source = (await (await request("/api/posts")).json()).posts.find((post) => post.path === path);
  const legacy = model.parsePost(existing, path, source.sha);
  delete legacy.collection;
  legacy.metadata = Object.fromEntries(Object.entries(legacy.metadata).reverse());
  const db = await mf.getD1Database("DB");
  const id = crypto.randomUUID();
  await db.prepare("INSERT INTO drafts (id, document, updated) VALUES (?, ?, ?)").bind(id, JSON.stringify(legacy), "2026-01-02").run();
  const item = async () => (await (await request("/api/drafts")).json()).drafts.find((entry) => entry.id === id);
  assert.equal((await item()).contentHash, source.contentHash);
  const saved = await (
    await request(`/api/drafts/${id}`, {
      method: "PUT",
      data: { version: 1, document: { ...legacy, description: "Private revision" } },
    })
  ).json();
  assert.match(saved.contentHash, /^[a-f0-9]{64}$/);
  assert.notEqual(saved.contentHash, source.contentHash);
  assert.equal((await item()).contentHash, saved.contentHash);
  const reverted = await (await request(`/api/drafts/${id}`, { method: "PUT", data: { version: saved.version, document: legacy } })).json();
  assert.equal(reverted.contentHash, source.contentHash);
});

test("trashing a published working copy keeps GitHub content and refuses restoration over a new active working copy", async () => {
  const opened = await (await request("/api/posts/open", { method: "POST", data: { path: bookPath } })).json();
  calls = [];
  assert.equal((await request(`/api/drafts/${opened.id}`, { method: "DELETE", data: { version: opened.version } })).status, 200);
  assert.equal(calls.length, 0);
  const fresh = await (await request("/api/posts/open", { method: "POST", data: { path: bookPath } })).json();
  assert.notEqual(fresh.id, opened.id);
  assert.equal(fresh.document.sourcePath, bookPath);
  const trash = await (await request("/api/drafts?collection=books&trash=1")).json();
  const archived = trash.drafts.find((d) => d.id === opened.id);
  assert.equal((await request(`/api/drafts/${opened.id}/restore`, { method: "POST", data: { version: archived.version } })).status, 409);
});

test("publication rejects parent-only and unconfigured categories without modifying the draft or writing GitHub content", async () => {
  for (const category of ["study-log", "study-log/missing", "unknown/child"]) {
    const value = await create(document({ category }));
    calls = [];
    const response = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: value.version } });
    assert.equal(response.status, 422);
    assert.match((await response.json()).error, /하위 카테고리/);
    assert.ok(!calls.some((call) => call.method === "POST" && call.path.endsWith("/git/blobs")));
    assert.equal((await (await request(`/api/drafts/${value.id}`)).json()).document.category, category);
  }
});

test("unused attachments can be deleted with revision checks, reclaiming slots and removing every D1 chunk", async () => {
  const value = await create();
  const db = await mf.getD1Database("DB");
  const upload = (size = 4) =>
    request(`/api/drafts/${value.id}/media`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: new Uint8Array(size).fill(137),
    });
  const image = await (await upload(2 * 1024 * 1024 + 4)).json();
  const id = image.url.split("/").at(-1);
  const other = await create();
  assert.equal((await request(`/api/drafts/${other.id}/media/${id}`, { method: "DELETE", data: { version: other.version } })).status, 404);
  assert.equal((await request(`/api/drafts/${value.id}/media/${id}`, { method: "DELETE", data: { version: 99 } })).status, 409);
  const readable = await request(image.url);
  assert.equal(readable.status, 200);
  await readable.arrayBuffer();
  await db
    .prepare("UPDATE drafts SET publishing = ? WHERE id = ?")
    .bind(Date.now() + 60000, value.id)
    .run();
  assert.equal((await request(`/api/drafts/${value.id}/media/${id}`, { method: "DELETE", data: { version: value.version } })).status, 409);
  await db.prepare("UPDATE drafts SET publishing = 0 WHERE id = ?").bind(value.id).run();
  for (let index = 0; index < 19; index++)
    await db
      .prepare("INSERT INTO media (id,draft_id,filename,mime,size,data) VALUES (?,?,?,?,?,?)")
      .bind(crypto.randomUUID(), value.id, `unused-${index}.png`, "image/png", 1, new Uint8Array([137]).buffer)
      .run();
  assert.equal((await upload()).status, 422);
  calls = [];
  const response = await request(`/api/drafts/${value.id}/media/${id}`, { method: "DELETE", data: { version: value.version } });
  assert.equal(response.status, 200, await response.clone().text());
  const removed = await response.json();
  assert.equal(removed.draft.version, value.version + 1);
  assert.equal((await request(image.url)).status, 404);
  assert.equal((await db.prepare("SELECT count(*) AS count FROM media_chunks WHERE media_id = ?").bind(id).first()).count, 0);
  assert.equal((await upload()).status, 201);
  assert.equal(calls.length, 0, "private cleanup never modifies public repository images");
});

test("attachments referenced by Markdown, HTML tables or profile metadata cannot be deleted", async () => {
  let value = await create();
  const image = await (
    await request(`/api/drafts/${value.id}/media`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: new Uint8Array([137, 80, 78, 71]),
    })
  ).json();
  const id = image.url.split("/").at(-1);
  for (const change of [
    { body: `![Used](${image.url})` },
    { body: `<table><tr><td><img src="${image.url}"></td></tr></table>` },
    { body: "Body", metadata: { profile: { image: image.url } } },
  ]) {
    value = await (
      await request(`/api/drafts/${value.id}`, {
        method: "PUT",
        data: {
          version: value.version,
          document: { ...value.document, ...change },
        },
      })
    ).json();
    const listing = await (await request(`/api/drafts/${value.id}/media`)).json();
    assert.equal(listing.media[0].used, true);
    assert.equal((await request(`/api/drafts/${value.id}/media/${id}`, { method: "DELETE", data: { version: value.version } })).status, 422);
    assert.equal((await request(image.url)).status, 200);
  }
});

test("new media and unpublish endpoints require owner sessions, origin and CSRF", async () => {
  const value = await create();
  for (const action of ["media", "media/12345678-1234-1234-1234-123456789012", "unpublish"]) {
    const path = `/api/drafts/${value.id}/${action}`;
    assert.equal((await mf.dispatchFetch(`${origin}${path}`)).status, 401);
    const method = action.startsWith("media/") ? "DELETE" : "POST";
    assert.equal((await request(path, { method, data: { version: value.version }, headers: { "X-CSRF-Token": "invalid" } })).status, 403);
    assert.equal((await request(path, { method, data: { version: value.version }, headers: { Origin: "https://evil.example" } })).status, 403);
  }
});

test("unpublishing hides only the published version, preserves private edits and images, and permits republishing the same path", async () => {
  const db = await mf.getD1Database("DB");
  await db.prepare("DELETE FROM drafts WHERE json_extract(document, '$.sourcePath') = ?").bind(sourcePath).run();
  let value = await (await request("/api/posts/open", { method: "POST", data: { path: sourcePath } })).json();
  value = await (
    await request(`/api/drafts/${value.id}`, {
      method: "PUT",
      data: {
        version: value.version,
        document: { ...value.document, body: "Private unfinished edits." },
      },
    })
  ).json();
  calls = [];
  const response = await request(`/api/drafts/${value.id}/unpublish`, { method: "POST", data: { version: value.version } });
  assert.equal(response.status, 200, await response.clone().text());
  const result = await response.json();
  assert.equal(result.draft.document.body, "Private unfinished edits.");
  assert.equal(result.draft.document.sourcePath, sourcePath);
  assert.equal(result.draft.document.metadata.draft, true);
  assert.equal(result.draft.version, value.version + 1);
  const content = calls.find((call) => call.path.endsWith("/git/blobs") && call.method === "POST").data.content;
  assert.match(content, /draft: true/);
  assert.match(content, /Original body\./);
  assert.ok(!content.includes("Private unfinished"));
  assert.match(content, /series: Notes/);
  assert.equal(await prettier.check(content, { parser: "markdown", printWidth: 150, trailingComma: "es5" }), true);
  const tree = calls.find((call) => call.path.endsWith("/git/trees") && call.method === "POST").data.tree;
  assert.deepEqual(
    tree.map((item) => item.path),
    [sourcePath]
  );
  assert.equal(calls.find((call) => call.path.endsWith("/git/refs/heads/main")).data.force, false);
  sourceRevision = result.draft.document.sourceSha;
  sourceBlob = content;
  calls = [];
  const published = await request(`/api/drafts/${value.id}/publish`, { method: "POST", data: { version: result.draft.version } });
  assert.equal(published.status, 200, await published.clone().text());
  const output = calls.find((call) => call.path.endsWith("/git/blobs") && call.method === "POST").data.content;
  assert.ok(!output.includes("draft: true"));
  assert.match(output, /Private unfinished edits\./);
  assert.equal((await published.json()).draft.document.sourcePath, sourcePath);
});

test("unpublishing refuses private drafts, About pages, stale revisions, remote edits and non-fast-forward writes", async () => {
  const privateDraft = await create();
  assert.equal((await request(`/api/drafts/${privateDraft.id}/unpublish`, { method: "POST", data: { version: privateDraft.version } })).status, 422);
  const about = await (await request("/api/posts/open", { method: "POST", data: { path: aboutPath } })).json();
  assert.equal((await request(`/api/drafts/${about.id}/unpublish`, { method: "POST", data: { version: about.version } })).status, 422);
  const db = await mf.getD1Database("DB");
  await db.prepare("DELETE FROM drafts WHERE json_extract(document, '$.sourcePath') = ?").bind(sourcePath).run();
  const value = await (await request("/api/posts/open", { method: "POST", data: { path: sourcePath } })).json();
  calls = [];
  assert.equal((await request(`/api/drafts/${value.id}/unpublish`, { method: "POST", data: { version: value.version + 1 } })).status, 409);
  assert.equal(calls.length, 0);
  sourceRevision = "9".repeat(40);
  assert.equal((await request(`/api/drafts/${value.id}/unpublish`, { method: "POST", data: { version: value.version } })).status, 409);
  assert.equal(calls.filter((call) => call.method !== "GET").length, 0);
  sourceRevision = originalSha;
  failBranch = true;
  try {
    assert.equal((await request(`/api/drafts/${value.id}/unpublish`, { method: "POST", data: { version: value.version } })).status, 409);
  } finally {
    failBranch = false;
  }
  const unchanged = await (await request(`/api/drafts/${value.id}`)).json();
  assert.equal(unchanged.version, value.version);
  assert.ok(unchanged.document.metadata.draft !== true);
  assert.equal((await db.prepare("SELECT publishing FROM drafts WHERE id = ?").bind(value.id).first()).publishing, 0);
});

test("books and projects can be unpublished without changing their body or deleting their cover", async () => {
  const db = await mf.getD1Database("DB");
  for (const [path, content] of [
    [bookPath, bookContent],
    [projectPath, projectContent],
  ]) {
    await db.prepare("DELETE FROM drafts WHERE json_extract(document, '$.sourcePath') = ?").bind(path).run();
    const value = await (await request("/api/posts/open", { method: "POST", data: { path } })).json();
    sourceBlob = content;
    calls = [];
    const response = await request(`/api/drafts/${value.id}/unpublish`, { method: "POST", data: { version: value.version } });
    assert.equal(response.status, 200, await response.clone().text());
    const result = await response.json();
    assert.equal(result.draft.document.metadata.draft, true);
    assert.equal(result.draft.document.sourcePath, path);
    const written = calls.find((call) => call.path.endsWith("/git/blobs") && call.method === "POST").data.content;
    assert.match(written, /draft: true/);
    assert.equal(written.split("\n---\n")[1], content.split("\n---\n")[1]);
    assert.equal(calls.filter((call) => call.path.endsWith("/git/blobs") && call.method === "POST").length, 1);
    assert.deepEqual(
      calls.find((call) => call.path.endsWith("/git/trees") && call.method === "POST").data.tree.map((file) => file.path),
      [path]
    );
  }
});

test("scheduled publication checks the saved version, prevents edits and runs only once with optional fields blank", async () => {
  const value = await create(document({ slug: "scheduled-example", tags: [], description: "" }));
  const url = "/api/drafts/" + value.id;
  const schedule = (due, version = value.version, method = "POST") => request(url + "/schedule", { method, data: { version, due } });
  const worker = await mf.getWorker();
  const run = () => worker.scheduled({ cron: "* * * * *", scheduledTime: Date.now() });
  const db = await mf.getD1Database("DB");
  const job = () => db.prepare("SELECT * FROM publication_schedule WHERE draft_id=?").bind(value.id).first();
  calls = [];
  assert.equal((await schedule(Date.now() - 1000)).status, 422);
  const later = Date.now() + 3600000;
  assert.equal((await schedule(later, 0)).status, 409);
  assert.equal((await schedule(later)).status, 200);
  assert.equal((await schedule(later)).status, 409);
  assert.equal((await request(url, { method: "PUT", data: { version: value.version, document: value.document } })).status, 409);
  assert.equal((await request(url, { method: "DELETE", data: { version: value.version } })).status, 409);
  assert.equal((await request(url + "/publish", { method: "POST", data: { version: value.version } })).status, 409);
  const planned = await (await request(url)).json();
  assert.deepEqual(planned.schedule, { state: "pending", due: later });
  assert.ok(!(await job()).credential.includes("test-github-token"));
  await run();
  assert.ok(!calls.some((call) => call.path.includes("/git/") && call.method !== "GET"));
  assert.equal((await schedule(later + 1, value.version, "DELETE")).status, 409);
  assert.equal((await schedule(later, value.version, "DELETE")).status, 200);
  assert.equal(await job(), null);
  assert.equal((await schedule(Date.now() + 500)).status, 200);
  await new Promise((resolve) => setTimeout(resolve, 550));
  await Promise.all([run(), run()]);
  await run();
  assert.equal(await job(), null);
  const commits = calls.filter((c) => c.path.endsWith("/git/commits"));
  assert.equal(commits.length, 1);
  const content = calls.find((c) => c.path.endsWith("/git/blobs")).data.content;
  assert.match(content, /translation_key: scheduled-example/);
  assert.doesNotMatch(content, /^(description|tags):/m);
  assert.ok((await (await request(url)).json()).document.sourcePath);
});

test("a failed schedule retains the draft and discards the credential", async () => {
  const value = await create(document({ slug: "existing", date: "2026-01-01", metadata: { lang: "ko" } }));
  const url = "/api/drafts/" + value.id;
  assert.equal((await request(url + "/schedule", { method: "POST", data: { version: value.version, due: Date.now() + 500 } })).status, 200);
  await new Promise((resolve) => setTimeout(resolve, 550));
  await (await mf.getWorker()).scheduled({ cron: "* * * * *", scheduledTime: Date.now() });
  const after = await (await request(url)).json();
  assert.equal(after.schedule.state, "failed");
  assert.equal(after.document.body, value.document.body);
  const db = await mf.getD1Database("DB");
  assert.equal((await db.prepare("SELECT credential FROM publication_schedule WHERE draft_id=?").bind(value.id).first()).credential, null);
});

test("immediate publication requires confirmation of private changes and keeps both drafts on a branch conflict", async () => {
  const path = "_posts/en/study-log/dev/2026-01-01-pin-peer.md";
  sourceBlob = existing.replace("lang: ko", "lang: en\ntranslation_key: paired-example").replace("slug: existing", "slug: pin-peer");
  noticeSources.set(path, sourceBlob);
  const peer = await (await request("/api/posts/open", { method: "POST", data: { path } })).json();
  const url = "/api/drafts/" + peer.id;
  const privateCopy = { ...peer.document, body: "Private text", metadata: { ...peer.document.metadata, private_note: "private metadata" } };
  const saved = await (await request(url, { method: "PUT", data: { version: peer.version, document: privateCopy } })).json();
  const doc = await create(document({ metadata: { lang: "ko", translation_key: "paired-example", pinned: true } }));
  const pathToPublish = "/api/drafts/" + doc.id + "/publish";
  const plan = await (await request("/api/drafts/" + doc.id + "/publication-preview")).json();
  assert.equal(plan.peer.status, "revision");
  assert.equal(plan.peer.id, saved.id);
  const publish = (peer) => request(pathToPublish, { method: "POST", data: { version: doc.version, peer } });
  calls = [];
  assert.equal((await publish()).status, 409);
  assert.equal((await publish({ ...plan.peer, version: 0 })).status, 409);
  assert.ok(!calls.some((c) => c.path.includes("/git/") && c.method !== "GET"));
  failBranch = true;
  try {
    assert.equal((await publish(plan.peer)).status, 409);
    assert.ok(calls.some((c) => c.method === "PATCH"));
  } finally {
    failBranch = false;
  }
  assert.deepEqual((await (await request(url)).json()).document, privateCopy);
  calls = [];
  const result = await publish(plan.peer);
  assert.equal(result.status, 200, await result.clone().text());
  assert.equal(calls.filter((call) => call.method === "PATCH").length, 1);
  const tree = calls.find((call) => call.method === "POST" && call.path.endsWith("/git/trees")).data.tree;
  assert.equal(tree.length, 2);
  const writes = calls.filter((call) => call.method === "POST" && call.path.endsWith("/git/blobs"));
  for (const write of writes) {
    assert.match(write.data.content, /^pinned: true$/m);
  }
  assert.equal(writes.filter((w) => w.data.content.includes("Private text")).length, 1);
  const after = await (await request(url)).json();
  assert.equal(after.version, saved.version + 1);
  assert.equal(after.document.body.trim(), privateCopy.body);
  assert.equal(after.document.metadata.private_note, "private metadata");
  assert.equal(after.document.metadata.pinned, true);
  assert.equal(after.document.sourceSha, tree.find((file) => file.path === path).sha);
  assert.equal((await request(url, { method: "PUT", data: { version: saved.version, document: privateCopy } })).status, 409);
});

test("a new translation inherits its public peer's pin and must confirm an unpublished peer", async () => {
  const path = "_posts/en/study-log/dev/2026-01-01-pinned-source.md";
  const content = existing
    .replace("lang: ko", "lang: en\ntranslation_key: linked-test\npinned: true")
    .replace("slug: existing", "slug: pinned-source");
  for (const draft of [false, true]) {
    noticeSources.set(path, draft ? content.replace("pinned: true", "draft: true") : content);
    const doc = await create(document({ metadata: { lang: "ko", translation_key: "linked-test", ...(draft ? { pinned: true } : {}) } }));
    calls = [];
    const url = "/api/drafts/" + doc.id;
    const preview = await (await request(url + "/publication-preview")).json();
    if (draft) {
      assert.equal(preview.peer.status, "unpublished");
      assert.equal((await request(url + "/publish", { method: "POST", data: { version: doc.version } })).status, 409);
    }
    const response = await request(url + "/publish", { method: "POST", data: { version: doc.version, peer: preview.peer } });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).draft.document.metadata.pinned, true);
    const tree = calls.find((call) => call.method === "POST" && call.path.endsWith("/git/trees")).data.tree;
    assert.equal(tree.length, draft ? 2 : 1);
    assert.equal(
      tree.some((e) => e.path === path),
      draft
    );
  }
});

test("a scheduled working copy keeps a paired pin update but still rejects a changed source body", async () => {
  const db = await mf.getD1Database("DB");
  const id = crypto.randomUUID();
  const doc = { ...model.parsePost(existing, sourcePath, originalSha), body: "Text for scheduled publication." };
  await db.prepare("INSERT INTO drafts(id,document,updated) VALUES(?,?,?)").bind(id, JSON.stringify(doc), new Date().toISOString()).run();
  const url = "/api/drafts/" + id;
  const schedule = await request(url + "/schedule", { method: "POST", data: { version: 1, due: Date.now() + 500 } });
  assert.equal(schedule.status, 200, await schedule.clone().text());
  sourceRevision = "9".repeat(40);
  sourceBlob = existing.replace("lang: ko", "lang: ko\npinned: true");
  await new Promise((resolve) => setTimeout(resolve, 550));
  calls = [];
  await (await mf.getWorker()).scheduled({ cron: "* * * * *", scheduledTime: Date.now() });
  const after = await (await request(url)).json();
  assert.equal(after.schedule, undefined);
  assert.equal(after.document.metadata.pinned, true);
  assert.match(after.document.body, /Text for scheduled publication/);
  assert.equal(calls.filter((call) => call.method === "PATCH").length, 1);
  const other = crypto.randomUUID();
  await db.prepare("INSERT INTO drafts(id,document,updated) VALUES(?,?,?)").bind(other, JSON.stringify(doc), new Date().toISOString()).run();
  sourceBlob += "Remote edit.";
  calls = [];
  assert.equal((await request("/api/drafts/" + other + "/publish", { method: "POST", data: { version: 1 } })).status, 409);
  assert.equal(calls.filter((call) => call.method === "PATCH").length, 0);
});

const schedulePath = (row) => "/api/drafts/" + row.id + "/schedule";
const previewSchedule = async (row) => (await request(schedulePath(row))).json();
const plan = (row, due, peer, method = "POST") => request(schedulePath(row), { method, data: { version: row.version, due, peer } });
const readDraft = async (row) => (await request("/api/drafts/" + row.id)).json();

test("linked drafts can be booked and cancelled from either language and publish exactly once together", async () => {
  const ko = await create(document({ title: "동시 발행", slug: "scheduled-ko", metadata: { lang: "ko", translation_key: "scheduled-pair" } }));
  const en = await create(
    document({ title: "Joint publication", slug: "scheduled-en", metadata: { lang: "en", translation_key: "scheduled-pair", pinned: true } })
  );
  const later = Date.now() + 3600000;
  const { peer } = await previewSchedule(ko);
  assert.equal(peer.id, en.id);
  assert.equal(peer.title, en.document.title);
  assert.equal(peer.status, "draft");
  assert.equal((await plan(ko, later)).status, 409);
  assert.equal((await plan(ko, later, { ...peer, version: 0 })).status, 409);
  const response = await plan(ko, later, peer);
  assert.equal(response.status, 200, await response.clone().text());
  for (const row of [ko, en]) {
    assert.deepEqual((await readDraft(row)).schedule, { state: "pending", due: later, paired: true });
    assert.equal((await request("/api/drafts/" + row.id, { method: "DELETE", data: { version: row.version } })).status, 409);
    assert.equal((await request("/api/drafts/" + row.id + "/publish", { method: "POST", data: { version: row.version } })).status, 409);
  }
  assert.equal((await plan(en, later, undefined, "DELETE")).status, 200);
  for (const row of [ko, en]) assert.equal((await readDraft(row)).schedule, undefined);
  const reverse = await previewSchedule(en);
  assert.equal(reverse.peer.id, ko.id);
  assert.equal((await plan(en, Date.now() + 500, reverse.peer)).status, 200);
  calls = [];
  await new Promise((resolve) => setTimeout(resolve, 560));
  const worker = await mf.getWorker();
  const run = () => worker.scheduled({ cron: "* * * * *", scheduledTime: Date.now() });
  await Promise.all([run(), run()]);
  await run();
  const trees = calls.filter((c) => c.path.endsWith("/git/trees") && c.method === "POST");
  assert.equal(trees.length, 1);
  assert.equal(trees[0].data.tree.length, 2);
  assert.equal(calls.filter((c) => c.path.endsWith("/git/commits")).length, 1);
  assert.equal(calls.filter((c) => c.method === "PATCH").length, 1);
  for (const row of [ko, en]) {
    const saved = await readDraft(row);
    assert.equal(saved.schedule, undefined);
    assert.equal(saved.document.title, row.document.title);
    assert.equal(saved.document.metadata.lang, row.document.metadata.lang);
    assert.equal(saved.document.metadata.pinned, true);
    assert.ok(trees[0].data.tree.some((entry) => entry.path === saved.document.sourcePath));
  }
});

test("incomplete or conflicting translations never release just one language", async () => {
  const ko = await create(document({ slug: "missing-asset-pair", metadata: { lang: "ko" } }));
  const en = await create(document({ title: "", slug: ko.document.slug, metadata: { lang: "en" } }));
  assert.equal((await request(schedulePath(ko))).status, 422);
  const updated = await (
    await request("/api/drafts/" + en.id, {
      method: "PUT",
      data: { version: en.version, document: { ...en.document, title: "Translation", body: "![broken](/assets/img/no-such-image.png)" } },
    })
  ).json();
  const { peer } = await previewSchedule(ko);
  assert.equal(peer.version, updated.version);
  assert.equal((await plan(ko, Date.now() + 500, peer)).status, 200);
  calls = [];
  await new Promise((resolve) => setTimeout(resolve, 560));
  await (await mf.getWorker()).scheduled({ cron: "* * * * *", scheduledTime: Date.now() });
  assert.ok(!calls.some((c) => c.path.includes("/git/") && c.method !== "GET"));
  const db = await mf.getD1Database("DB");
  for (const row of [ko, updated]) {
    const saved = await readDraft(row);
    assert.equal(saved.schedule.state, "failed");
    assert.match(saved.schedule.error, /이미지/);
    assert.equal(saved.document.body, row.document.body);
    assert.equal((await db.prepare("SELECT credential FROM publication_schedule WHERE draft_id=?").bind(row.id).first()).credential, null);
  }
});

test("a legacy translation with no changes stays live and a private revision requires renewed confirmation", async () => {
  const path = "_posts/en/study-log/dev/2026-01-01-joint-legacy.md";
  sourceBlob = existing.replace("lang: ko", "lang: en").replace("slug: existing", "slug: joint-legacy");
  noticeSources.set(path, sourceBlob);
  const ko = await create(document({ slug: "joint-legacy", metadata: { lang: "ko", translation_key: "joint-legacy" } }));
  const en = await (await request("/api/posts/open", { method: "POST", data: { path } })).json();
  assert.deepEqual(await previewSchedule(ko), { version: ko.version, alreadyPublished: true });
  const saveRevision = async (row, body) =>
    (await request("/api/drafts/" + row.id, { method: "PUT", data: { version: row.version, document: { ...row.document, body } } })).json();
  const saved = await saveRevision(en, "A new revision.");
  const { peer } = await previewSchedule(ko);
  assert.equal(peer.status, "revision");
  assert.equal(peer.id, saved.id);
  assert.equal(peer.version, saved.version);
  const newer = await saveRevision(saved, "A later revision.");
  assert.equal((await plan(ko, Date.now() + 60000, peer)).status, 409);
  assert.equal((await readDraft(ko)).schedule, undefined);
  assert.equal((await readDraft(newer)).schedule, undefined);
  assert.equal((await plan(ko, Date.now() + 500, (await previewSchedule(ko)).peer)).status, 200);
  await new Promise((resolve) => setTimeout(resolve, 560));
  await (await mf.getWorker()).scheduled({ cron: "* * * * *", scheduledTime: Date.now() });
  const result = await readDraft(ko);
  assert.equal(result.schedule, undefined);
  assert.equal(result.document.metadata.translation_key, en.document.metadata.translation_key);
  assert.match((await readDraft(newer)).document.body, /A later revision/);
});

test("a repository-only unpublished translation is queued only after confirmation", async () => {
  const path = "_posts/en/study-log/dev/2026-01-01-joint-hidden.md";
  noticeSources.set(
    path,
    existing.replace("lang: ko", "lang: en\ndraft: true\ntranslation_key: joint-hidden").replace("slug: existing", "slug: joint-hidden")
  );
  const ko = await create(document({ slug: "joint-hidden", metadata: { lang: "ko" } }));
  const { peer } = await previewSchedule(ko);
  assert.equal(peer.status, "unpublished");
  assert.equal(peer.version, 0);
  const db = await mf.getD1Database("DB");
  const copy = () => db.prepare("SELECT id FROM drafts WHERE json_extract(document,'$.sourcePath')=?").bind(path).first();
  assert.equal((await plan(ko, Date.now() - 1000, peer)).status, 422);
  assert.equal(await copy(), null);
  assert.equal((await plan(ko, Date.now() + 500, peer)).status, 200);
  const en = await copy();
  assert.equal((await readDraft(en)).schedule.paired, true);
  await new Promise((resolve) => setTimeout(resolve, 560));
  await (await mf.getWorker()).scheduled({ cron: "* * * * *", scheduledTime: Date.now() });
  const result = await readDraft(en);
  assert.equal(result.schedule, undefined);
  assert.equal(result.document.sourcePath, path);
  assert.equal(result.document.metadata.draft, undefined);
});

test("withdrawal uses both public originals and keeps private text and images even after a rejected branch update", async () => {
  const db = await mf.getD1Database("DB");
  await db.prepare("DELETE FROM drafts WHERE json_extract(document, '$.sourcePath') = ?").bind(sourcePath).run();
  const ko = await (await request("/api/posts/open", { method: "POST", data: { path: sourcePath } })).json();
  sourceRevision = "8".repeat(40);
  const enPath = "_posts/en/study-log/dev/2026-01-01-withdraw.md";
  previousBlob = existing
    .replace("lang: ko", "lang: en\ntranslation_key: " + ko.document.metadata.translation_key)
    .replace("title: Existing", "title: English original")
    .replace("Original body.", "Published English.");
  noticeSources.set(enPath, previousBlob);
  const image = await (
    await request("/api/drafts/" + ko.id + "/media", {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: new Uint8Array([137, 80, 78, 71]),
    })
  ).json();
  const privateCopy = {
    ...ko.document,
    title: "Private title",
    body: "![Private picture](" + image.url + ")",
    sourceSha: sourceRevision,
    metadata: { ...ko.document.metadata, lang: "en", translation_key: "private-key" },
  };
  await db.prepare("UPDATE drafts SET document=? WHERE id=?").bind(JSON.stringify(privateCopy), ko.id).run();
  const url = "/api/drafts/" + ko.id;
  const preview = async () => (await request(url + "/publication-preview?action=unpublish")).json();
  const hide = (peer) => request(url + "/unpublish", { method: "POST", data: { version: ko.version, peer } });
  const first = await preview();
  assert.equal(first.publishedTitle, "Existing");
  assert.equal(first.peer.title, "English original");
  assert.equal(first.peer.version, 0);
  calls = [];
  assert.equal((await hide()).status, 409);
  assert.ok(!calls.some((c) => c.method === "PATCH"));
  failBranch = true;
  try {
    assert.equal((await hide(first.peer)).status, 409);
    assert.ok(calls.some((c) => c.method === "PATCH"));
  } finally {
    failBranch = false;
  }
  assert.deepEqual((await readDraft(ko)).document, privateCopy);
  const next = await preview();
  assert.equal(next.peer.version, 1);
  assert.equal((await hide(first.peer)).status, 409);
  calls = [];
  const result = await hide(next.peer);
  assert.equal(result.status, 200, await result.clone().text());
  const tree = calls.find((c) => c.path.endsWith("/git/trees") && c.method === "POST").data.tree;
  assert.deepEqual(tree.map((e) => e.path).sort(), [sourcePath, enPath].sort());
  assert.equal(calls.filter((c) => c.method === "PATCH").length, 1);
  const contents = calls.filter((c) => c.path.endsWith("/git/blobs") && c.method === "POST").map((c) => c.data.content);
  assert.equal(contents.length, 2);
  for (const content of contents) assert.match(content, /^draft: true$/m);
  assert.match(contents.join(" "), /Published English/);
  assert.match(contents.join(" "), /Original body/);
  assert.doesNotMatch(JSON.stringify(calls), /Private title|Private picture|private-key|api\/media/);
  const saved = await readDraft(ko);
  assert.equal(saved.document.body, privateCopy.body);
  assert.equal(saved.document.title, privateCopy.title);
  assert.equal(saved.document.metadata.draft, true);
  assert.equal((await request(image.url)).status, 200);
  assert.equal((await readDraft(next.peer)).document.metadata.draft, true);
});

test("logout invalidates the server session", async () => {
  const response = await request("/api/logout", { method: "POST" });
  assert.equal(response.status, 200);
  const session = await request("/api/session");
  assert.equal(session.status, 401);
});
