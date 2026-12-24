import { confirmedPeer, publicationPreview } from "./publication-preview";
import {
  type ScheduleRow,
  validateDue,
  enqueue,
  cancelSchedule,
  runScheduled,
  scheduleJoin,
  scheduleColumns,
  unscheduled,
  scheduleInfo,
} from "./schedule";
import type { PublicationSchedule } from "./model";
import { youtubePlayerOrigin } from "../../shared/youtube.mjs";
import type { DraftSummary } from "./library";
import { createHash, timingSafeEqual } from "node:crypto";
import {
  boundedBody,
  github,
  publishPost,
  unpublishPost,
  readPost,
  repositoryTree,
  readDocuments,
  type BlogSnapshot,
  type MediaFile,
} from "./github";
import {
  HttpError,
  validateDocument,
  contentCollection,
  documentCollection,
  isContentPath,
  pathCollection,
  contentImages,
  editableDocument,
  documentLanguage,
  documentContent,
  type Draft,
  type PostDocument,
} from "./model";
import { publicPath, publicationInfo } from "./publication";
import { getSiteSettings, saveSiteSettings } from "./settings-github";
import { IMAGE_LIMIT } from "./media-limits";
import { MEDIA_CHUNK_SIZE, readMedia } from "./media-storage";

const SESSION_SECONDS = 60 * 60 * 24 * 30;
const COOKIE = "writer_session";
interface Session {
  id: string;
  token: string;
  csrf: string;
  expires: number;
}
interface DraftRow extends Partial<PublicationSchedule> {
  id: string;
  document: string;
  version: number;
  updated: string;
  publishing: number;
  deleted_at: string | null;
}

function random(): string {
  return crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
}
function equals(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const first = encoder.encode(a);
  const second = encoder.encode(b);
  return first.byteLength === second.byteLength && timingSafeEqual(first, second);
}
async function digest(value: string): Promise<string> {
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
async function key(secret: string) {
  return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret)), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}
async function seal(value: string, secret: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(secret), new TextEncoder().encode(value));
  return `${btoa(String.fromCharCode(...iv))}.${btoa(String.fromCharCode(...new Uint8Array(bytes)))}`;
}
async function unseal(value: string, secret: string): Promise<string> {
  const [iv, data] = value.split(".");
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: Uint8Array.from(atob(iv), (c) => c.charCodeAt(0)) },
    await key(secret),
    Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  );
  return new TextDecoder().decode(bytes);
}
function cookieValue(request: Request, name: string): string {
  return (
    request.headers
      .get("Cookie")
      ?.split(";")
      .map((value) => value.trim())
      .find((value) => value.startsWith(`${name}=`))
      ?.slice(name.length + 1) ?? ""
  );
}
function cookie(request: Request, name: string, value: string, seconds: number): string {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure}`;
}
function json(value: unknown, status = 200): Response {
  return Response.json(value, { status });
}
function redirect(path: string, cookies: string[] = []): Response {
  const headers = new Headers({ Location: path });
  for (const value of cookies) headers.append("Set-Cookie", value);
  return new Response(null, { status: 302, headers });
}
function siteLoginUrl(env: Env, id: string, state: string): string {
  return `${env.SITE_URL}/admin/#session=${id}&state=${state}`;
}
function configured(env: Env): boolean {
  return Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET && env.SESSION_SECRET?.length >= 32 && /^\d+$/.test(env.OWNER_ID));
}
async function session(value: string, env: Env): Promise<Session> {
  if (!/^[a-f0-9]{64}$/.test(value)) throw new HttpError(401, "로그인이 필요합니다.");
  const row = await env.DB.prepare("SELECT * FROM sessions WHERE id = ? AND expires > ?")
    .bind(await digest(value), Date.now())
    .first<Session>();
  if (!row) throw new HttpError(401, "로그인이 만료되었습니다. 다시 로그인해 주세요.");
  return { ...row, token: await unseal(row.token, env.SESSION_SECRET) };
}
async function input(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) throw new HttpError(415, "JSON 형식이 필요합니다.");
  try {
    const value = JSON.parse(new TextDecoder().decode(await boundedBody(request, 650_000)));
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, "입력 형식이 올바르지 않습니다.");
    return value;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "입력 형식이 올바르지 않습니다.");
  }
}
function contentHash(doc: PostDocument): string {
  return createHash("sha256").update(documentContent(doc)).digest("hex");
}
function draft(row: DraftRow): Draft {
  return {
    schedule: scheduleInfo(row),
    id: row.id,
    document: editableDocument(JSON.parse(row.document)),
    version: row.version,
    updated: row.updated,
  };
}
function validId(id: string): void {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new HttpError(400, "초안 주소가 올바르지 않습니다.");
}
async function getDraft(env: Env, id: string, includeTrash = false): Promise<DraftRow> {
  validId(id);
  const row = await env.DB.prepare(`SELECT drafts.*, ${scheduleColumns} FROM drafts ${scheduleJoin} WHERE id = ?`).bind(id).first<DraftRow>();
  if (!row || (row.deleted_at && !includeTrash)) throw new HttpError(404, "초안을 찾을 수 없습니다.");
  return row;
}

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!path.startsWith("/api/") && !path.startsWith("/auth/")) return env.ASSETS.fetch(request);
  if (request.method === "OPTIONS" && path.startsWith("/api/")) {
    if (!allowedOrigin(request, env)) throw new HttpError(403, "허용되지 않은 사이트입니다.");
    return new Response(null, { status: 204 });
  }
  if (!configured(env)) throw new HttpError(503, "GitHub 로그인 연결을 준비 중입니다.");
  if (path === "/auth/login" && request.method === "GET") {
    const state = random();
    const verifier = random();
    const editor = url.searchParams.get("editor") === "site";
    const clientState = url.searchParams.get("client_state") ?? "";
    if (editor && !/^[a-f0-9-]{36}$/.test(clientState)) throw new HttpError(400, "블로그의 글쓰기 화면에서 로그인해 주세요.");
    if (editor && url.searchParams.get("resume") === "1") {
      const id = cookieValue(request, COOKIE);
      try {
        await session(id, env);
        return redirect(siteLoginUrl(env, id, clientState));
      } catch (error) {
        if (!(error instanceof HttpError) || error.status !== 401) throw error;
        return redirect(`${env.SITE_URL}/admin/`);
      }
    }
    const flow = await seal(JSON.stringify({ state, verifier, editor, clientState, expires: Date.now() + 600_000 }), env.SESSION_SECRET);
    const githubUrl = new URL("https://github.com/login/oauth/authorize");
    githubUrl.search = new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      redirect_uri: `${url.origin}/auth/callback`,
      scope: "public_repo",
      state,
      code_challenge: await digest(verifier),
      code_challenge_method: "S256",
      allow_signup: "false",
    }).toString();
    return redirect(githubUrl.href, [cookie(request, "writer_oauth", encodeURIComponent(flow), 600)]);
  }
  if (path === "/auth/callback" && request.method === "GET") {
    const cleared = cookie(request, "writer_oauth", "", 0);
    try {
      const flow = JSON.parse(await unseal(decodeURIComponent(cookieValue(request, "writer_oauth")), env.SESSION_SECRET)) as {
        state: string;
        verifier: string;
        expires: number;
        editor?: boolean;
        clientState?: string;
      };
      if (!equals(flow.state, url.searchParams.get("state") ?? "") || flow.expires < Date.now() || !url.searchParams.get("code"))
        throw new HttpError(400, "로그인 요청이 만료되었습니다.");
      const response = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        signal: AbortSignal.timeout(20_000),
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code: url.searchParams.get("code"),
          redirect_uri: `${url.origin}/auth/callback`,
          code_verifier: flow.verifier,
        }),
      });
      if (!response.ok) throw new HttpError(502, "GitHub 로그인에 실패했습니다.");
      const token = JSON.parse(new TextDecoder().decode(await boundedBody(response))) as { access_token?: string; expires_in?: number };
      if (!token.access_token) throw new HttpError(401, "GitHub 로그인에 실패했습니다.");
      const user = await github<{ id: number; login: string }>(token.access_token, "/user");
      if (String(user.id) !== env.OWNER_ID) throw new HttpError(403, "본인 계정만 사용할 수 있습니다.");
      const id = random();
      const seconds = Math.min(SESSION_SECONDS, token.expires_in ?? SESSION_SECONDS);
      await env.DB.batch([
        env.DB.prepare("DELETE FROM sessions WHERE expires <= ?").bind(Date.now()),
        env.DB.prepare("INSERT INTO sessions (id, token, csrf, expires) VALUES (?, ?, ?, ?)").bind(
          await digest(id),
          await seal(token.access_token, env.SESSION_SECRET),
          random(),
          Date.now() + seconds * 1000
        ),
      ]);
      const destination = flow.editor && flow.clientState ? siteLoginUrl(env, id, flow.clientState) : "/";
      return redirect(destination, [cleared, cookie(request, COOKIE, id, seconds)]);
    } catch (error) {
      return redirect(error instanceof HttpError && error.status === 403 ? "/?login=owner-only" : "/?login=failed", [cleared]);
    }
  }
  const bearer = request.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  const user = await session(bearer ?? cookieValue(request, COOKIE), env);
  if (!["GET", "HEAD"].includes(request.method)) {
    if (!allowedOrigin(request, env) || !equals(request.headers.get("X-CSRF-Token") ?? "", user.csrf))
      throw new HttpError(403, "요청을 확인하지 못했습니다. 화면을 새로고침해 주세요.");
  }
  if (path === "/api/session" && request.method === "GET")
    return json({ csrf: user.csrf, siteUrl: env.SITE_URL, repository: env.GITHUB_REPOSITORY, branch: env.GITHUB_BRANCH });
  const deployment = path.match(/^\/api\/deployment\/([a-f0-9]{40})$/);
  if (deployment && (request.method === "GET" || request.method === "POST")) {
    const sha = deployment[1];
    const root = "/repos/" + env.GITHUB_REPOSITORY;
    const data = await github<{ workflow_runs: { id: number; head_sha: string; status: string; conclusion: string | null }[] }>(
      user.token,
      root + "/actions/workflows/deploy.yml/runs?event=push&head_sha=" + sha + "&per_page=5"
    );
    const run = data.workflow_runs.find((r) => r.head_sha === sha);
    if (request.method === "POST") {
      const data = await input(request);
      if (!run || run.id !== data.runId || run.status !== "completed" || run.conclusion !== "failure")
        throw new HttpError(409, "이미 처리된 배포입니다. 상태를 다시 확인해 주세요.");
      const head = await github<{ object: { sha: string } }>(user.token, root + "/git/ref/heads/" + env.GITHUB_BRANCH);
      if (head.object.sha !== sha) throw new HttpError(409, "더 최근에 저장된 변경이 있어 이전 버전은 다시 배포할 수 없습니다.");
      await github(user.token, root + "/actions/runs/" + run.id + "/rerun-failed-jobs", { method: "POST", body: "{}" });
      return json({ state: "queued" });
    }
    if (!run) return json({ state: "queued" });
    const link = "https://github.com/" + env.GITHUB_REPOSITORY + "/actions/runs/" + run.id;
    if (run.status !== "completed") return json({ state: run.status === "queued" ? "queued" : "building", run: link });
    if (run.conclusion !== "success") {
      const jobs = await github<{ jobs: { name: string; conclusion: string }[] }>(user.token, root + "/actions/runs/" + run.id + "/jobs");
      return json({
        state: "failed",
        run: link,
        runId: run.conclusion === "failure" ? run.id : undefined,
        reason: jobs.jobs.find((job) => job.conclusion === "failure")?.name ?? run.conclusion,
      });
    }
    const response = await fetch(env.SITE_URL + "/.deployment-revision?check=" + Date.now(), {
      signal: AbortSignal.timeout(8000),
      redirect: "manual",
    });
    if (!response.ok) return json({ state: "publishing", run: link });
    const live = (await response.text()).trim();
    if (live === sha) return json({ state: "live", run: link });
    if (/^[a-f0-9]{40}$/.test(live)) {
      const comparison = await github<{ status: string }>(user.token, root + "/compare/" + sha + "..." + live + "?per_page=1");
      if (comparison.status === "ahead") return json({ state: "superseded", run: link });
    }
    return json({ state: "publishing", run: link });
  }
  if (path === "/api/site-settings" && request.method === "GET") return json(await getSiteSettings(env, user.token));
  if (path === "/api/site-settings" && request.method === "PUT") {
    const data = await input(request);
    return json(await saveSiteSettings(env, user.token, data.settings, data.sha));
  }
  if (path === "/api/logout" && request.method === "POST") {
    await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(user.id).run();
    const result = json({ ok: true });
    result.headers.set("Set-Cookie", cookie(request, COOKIE, "", 0));
    return result;
  }
  if (path === "/api/posts" && request.method === "GET") {
    const collection = contentCollection(url.searchParams.get("collection") ?? "blog");
    const repo = await repositoryTree(env, user.token);
    const files = repo.files.filter((file) => file.type === "blob" && isContentPath(file.path) && pathCollection(file.path) === collection);
    const posts = (await readDocuments(env, user.token, repo, files)).map((doc) => ({
      ...publicationInfo(doc),
      publicPath: publicPath(doc),
      sha: doc.sourceSha,
      title: doc.title,
      contentHash: contentHash(doc),
    }));
    return json({ posts });
  }
  if (path === "/api/posts/open" && request.method === "POST") {
    const data = await input(request);
    const doc = await readPost(env, user.token, String(data.path ?? ""));
    // Return an existing working copy instead of overwriting edits from another device.
    const existing = await env.DB.prepare("SELECT * FROM drafts WHERE json_extract(document, '$.sourcePath') = ? AND deleted_at IS NULL")
      .bind(doc.sourcePath)
      .first<DraftRow>();
    if (existing) return json(draft(await getDraft(env, existing.id)));
    const id = crypto.randomUUID();
    const updated = new Date().toISOString();
    await env.DB.prepare("INSERT INTO drafts (id, document, updated) VALUES (?, ?, ?)").bind(id, JSON.stringify(doc), updated).run();
    return json({ id, document: doc, version: 1, updated });
  }
  if (path === "/api/drafts" && request.method === "GET") {
    const collection = contentCollection(url.searchParams.get("collection") ?? "blog");
    const trash = url.searchParams.get("trash") === "1";
    // Keep old working copies visible while reading full documents in bounded batches.
    const query = env.DB.prepare(
      `SELECT drafts.*, ${scheduleColumns} FROM drafts ${scheduleJoin} WHERE id > ?
       AND COALESCE(json_extract(document, '$.collection'), 'blog') = ? AND deleted_at IS ${trash ? "NOT " : ""}NULL ORDER BY id LIMIT ?`
    );
    const batchSize = 50;
    const drafts: DraftSummary[] = [];
    let cursor = "";
    while (true) {
      const { results } = await query.bind(cursor, collection, batchSize).all<DraftRow>();
      for (const row of results) {
        const doc = JSON.parse(row.document) as PostDocument;
        drafts.push({
          id: row.id,
          schedule: scheduleInfo(row),
          title: doc.title,
          sourcePath: doc.sourcePath,
          sourceSha: doc.sourceSha,
          contentHash: doc.sourcePath && !trash ? contentHash(doc) : undefined,
          updated: row.updated,
          version: row.version,
          trashedAt: row.deleted_at,
          language: documentLanguage(doc),
          published: Boolean(doc.sourcePath) && doc.metadata.draft !== true,
        });
      }
      if (results.length < batchSize) break;
      cursor = results[results.length - 1].id;
    }
    drafts.sort((a, b) => b.updated.localeCompare(a.updated));
    const deleted = trash
      ? []
      : (
          await env.DB.prepare(
            `SELECT DISTINCT json_extract(document, '$.sourcePath') AS path FROM drafts WHERE deleted_at IS NOT NULL
       AND COALESCE(json_extract(document, '$.collection'), 'blog') = ? AND json_extract(document, '$.sourcePath') IS NOT NULL`
          )
            .bind(collection)
            .all<{ path: string }>()
        ).results;
    return json({ drafts, trashedPaths: deleted.map((row) => row.path) });
  }
  if (path === "/api/drafts" && request.method === "POST") {
    const data = await input(request);
    const doc = validateDocument(data.document);
    if (doc.sourcePath) throw new HttpError(400, "기존 글은 글 목록에서 불러와 주세요.");
    // Retrying a first save after losing the response must not create another copy.
    const id = typeof data.clientId === "string" ? data.clientId : crypto.randomUUID();
    validId(id);
    const serialized = JSON.stringify(doc);
    const created = await env.DB.prepare("INSERT INTO drafts (id, document, updated) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING RETURNING *")
      .bind(id, serialized, new Date().toISOString())
      .first<DraftRow>();
    if (created) return json({ id, document: doc, version: created.version, updated: created.updated }, 201);
    const existing = await getDraft(env, id);
    if (existing.document !== serialized) throw new HttpError(409, "이미 저장된 초안이 있습니다. 내용을 내려받고 목록에서 다시 열어 주세요.");
    return json({ id, document: doc, version: existing.version, updated: existing.updated });
  }
  const match = path.match(/^\/api\/drafts\/([^/]+)(?:\/(publish|unpublish|media|restore|schedule|publication-preview)(?:\/([a-f0-9-]{36}))?)?$/);
  if (match) {
    const [, id, action, mediaId] = match;
    if (mediaId && action !== "media") throw new HttpError(404, "요청한 기능을 찾을 수 없습니다.");
    const row = await getDraft(env, id, action === "restore");
    if ((action === "schedule" || action === "publication-preview") && request.method === "GET")
      return json(
        (await publicationPreview(env, user.token, row, action === "publication-preview" && url.searchParams.get("action") === "unpublish")).preview
      );
    if (action === "schedule" && (request.method === "POST" || request.method === "DELETE")) {
      const data = await input(request);
      if (row.version !== data.version) throw new HttpError(409, "초안이 변경되었습니다. 다시 열어 주세요.");
      if (request.method === "POST") {
        const due = Number(data.due);
        validateDue(due);
        if (row.state === "pending" || row.state === "running") throw new HttpError(409, "이미 예약된 글입니다. 목록에서 확인해 주세요.");
        const { peer } = await confirmedPeer(env, user.token, row, data.peer);
        await enqueue(env, row, due, user.token, seal, peer);
      } else await cancelSchedule(env, id, row.version, Number(data.due));
      return json(draft(await getDraft(env, id)));
    }
    if (request.method !== "GET" && (row.state === "pending" || row.state === "running"))
      throw new HttpError(409, "예약을 취소한 후 수정해 주세요. 발행 중에는 취소할 수 없습니다.");
    if (!action && request.method === "DELETE") {
      const data = await input(request);
      const deletedAt = new Date().toISOString();
      const deleted = await env.DB.prepare(
        `UPDATE drafts SET deleted_at = ?, updated = ?, version = version + 1 WHERE id = ? AND version = ? AND publishing <= ? AND ${unscheduled} AND deleted_at IS NULL RETURNING id`
      )
        .bind(deletedAt, deletedAt, id, Number(data.version), Date.now())
        .first();
      if (!deleted) throw new HttpError(409, "초안이 변경되었거나 발행 중입니다. 다시 열어 확인해 주세요.");
      return json({ id, trashedAt: deletedAt });
    }
    if (action === "restore" && request.method === "POST") {
      const data = await input(request);
      if (!row.deleted_at) throw new HttpError(409, "이미 복원된 초안입니다.");
      const original = JSON.parse(row.document) as PostDocument;
      if (original.sourcePath) {
        const active = await env.DB.prepare("SELECT id FROM drafts WHERE deleted_at IS NULL AND json_extract(document, '$.sourcePath') = ?")
          .bind(original.sourcePath)
          .first();
        if (active) throw new HttpError(409, "이 글의 다른 작업본이 있습니다. 기존 작업본을 먼저 확인해 주세요.");
      }
      const restored = await env.DB.prepare(
        `UPDATE drafts SET deleted_at = NULL, updated = ?, version = version + 1 WHERE id = ? AND version = ? AND publishing <= ? AND ${unscheduled} AND deleted_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM drafts AS active WHERE active.deleted_at IS NULL AND json_extract(active.document, '$.sourcePath') = ? AND active.id <> ?) RETURNING *`
      )
        .bind(new Date().toISOString(), id, Number(data.version), Date.now(), original.sourcePath, id)
        .first<DraftRow>();
      if (!restored) throw new HttpError(409, "휴지통 상태가 변경되었습니다. 목록을 다시 확인해 주세요.");
      return json(draft(restored));
    }
    if (!action && request.method === "GET") return json(draft(row));
    if (!action && request.method === "PUT") {
      const data = await input(request);
      const doc = validateDocument(data.document);
      const original = JSON.parse(row.document) as PostDocument;
      if (documentCollection(doc) !== documentCollection(original)) throw new HttpError(400, "초안의 콘텐츠 종류는 변경할 수 없습니다.");
      if (Number(data.version) !== row.version)
        throw new HttpError(409, "다른 기기에서 변경했거나 공지 설정이 변경된 글입니다. 내용을 내려받고 초안을 다시 열어 주세요.");
      if (doc.sourcePath !== original.sourcePath || doc.sourceSha !== original.sourceSha)
        throw new HttpError(400, "원본 글 정보는 변경할 수 없습니다.");
      if (original.sourcePath && documentCollection(original) !== "blog" && documentLanguage(doc) !== documentLanguage(original))
        throw new HttpError(400, "이 콘텐츠의 다른 언어 버전을 추가해 주세요.");
      if (original.sourcePath && (doc.date !== original.date || doc.slug !== original.slug))
        throw new HttpError(400, "기존 글의 날짜와 주소는 저장소에서 변경해 주세요.");
      const updated = new Date().toISOString();
      const result = await env.DB.prepare(
        `UPDATE drafts SET document = ?, updated = ?, version = version + 1 WHERE id = ? AND version = ? AND deleted_at IS NULL AND publishing <= ? AND ${unscheduled} RETURNING *`
      )
        .bind(JSON.stringify(doc), updated, id, Number(data.version), Date.now())
        .first<DraftRow>();
      if (!result) throw new HttpError(409, "다른 기기에서 변경했거나 발행 중인 글입니다. 내용을 내려받고 초안을 다시 열어 주세요.");
      return json({ ...draft(result), contentHash: doc.sourcePath ? contentHash(doc) : undefined });
    }
    if (action === "media" && !mediaId && request.method === "GET") {
      const files = await env.DB.prepare("SELECT id, mime, size FROM media WHERE draft_id = ? ORDER BY id").bind(id).all<MediaFile>();
      return json({
        version: row.version,
        media: files.results.map((file) => ({
          id: file.id,
          url: `/api/media/${file.id}`,
          mime: file.mime,
          size: file.size,
          used: row.document.includes(`/api/media/${file.id}`),
        })),
      });
    }
    if (action === "media" && mediaId && request.method === "DELETE") {
      const data = await input(request);
      const file = await env.DB.prepare("SELECT id FROM media WHERE id = ? AND draft_id = ?").bind(mediaId, id).first();
      if (!file) throw new HttpError(404, "첨부 이미지를 찾을 수 없습니다.");
      const reference = `/api/media/${mediaId}`;
      if (row.document.includes(reference)) throw new HttpError(422, "사용 중인 이미지입니다. 본문이나 표지에서 먼저 제거하고 저장해 주세요.");
      const now = Date.now();
      // One transaction checks the revision, deletes all chunks through the FK,
      // and advances the working copy so an older editor cannot reuse the image.
      const results = await env.DB.batch([
        env.DB.prepare(
          `DELETE FROM media WHERE id = ? AND draft_id = ? AND EXISTS (SELECT 1 FROM drafts WHERE id = ? AND version = ? AND publishing <= ? AND ${unscheduled} AND deleted_at IS NULL AND instr(document, ?) = 0) RETURNING id`
        ).bind(mediaId, id, id, Number(data.version), now, reference),
        env.DB.prepare(
          `UPDATE drafts SET version = version + 1, updated = ? WHERE id = ? AND version = ? AND publishing <= ? AND ${unscheduled} AND deleted_at IS NULL AND instr(document, ?) = 0 AND NOT EXISTS (SELECT 1 FROM media WHERE id = ?) RETURNING *`
        ).bind(new Date().toISOString(), id, Number(data.version), now, reference, mediaId),
      ]);
      if (!results[0].results.length || !results[1].results.length)
        throw new HttpError(409, "초안이 변경되었거나 발행 중입니다. 다시 열어 확인해 주세요.");
      return json({ draft: draft(results[1].results[0] as unknown as DraftRow) });
    }
    if (action === "media" && !mediaId && request.method === "POST") {
      if (row.publishing > Date.now()) throw new HttpError(409, "발행 중에는 이미지를 첨부할 수 없습니다.");
      const mime = request.headers.get("Content-Type")?.split(";")[0] ?? "";
      const extensions: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
      if (!extensions[mime]) throw new HttpError(415, "PNG, JPG, WebP, GIF 이미지만 첨부할 수 있습니다.");
      const count = await env.DB.prepare("SELECT count(*) AS total FROM media WHERE draft_id = ?").bind(id).first<{ total: number }>();
      if (count && count.total >= 20) throw new HttpError(422, "초안당 이미지는 20개까지 첨부할 수 있습니다.");
      const bytes = await boundedBody(request, IMAGE_LIMIT);
      if (!bytes.length) throw new HttpError(400, "빈 이미지는 첨부할 수 없습니다.");
      const fileId = crypto.randomUUID();
      const filename = `${id}/${fileId}.${extensions[mime]}`;
      const statements = [
        env.DB.prepare("INSERT INTO media (id, draft_id, filename, mime, size, data) VALUES (?, ?, ?, ?, ?, ?)").bind(
          fileId,
          id,
          filename,
          mime,
          bytes.length,
          bytes.slice(0, MEDIA_CHUNK_SIZE).buffer
        ),
      ];
      for (let offset = MEDIA_CHUNK_SIZE, position = 1; offset < bytes.length; offset += MEDIA_CHUNK_SIZE, position++) {
        statements.push(
          env.DB.prepare("INSERT INTO media_chunks (media_id, position, data) VALUES (?, ?, ?)").bind(
            fileId,
            position,
            bytes.slice(offset, offset + MEDIA_CHUNK_SIZE).buffer
          )
        );
      }
      await env.DB.batch(statements);
      return json({ url: `/api/media/${fileId}` }, 201);
    }
    if ((action === "publish" || action === "unpublish") && request.method === "POST") {
      const data = await input(request);
      if (row.version !== data.version || row.publishing > Date.now())
        throw new HttpError(409, "초안이 변경되었거나 이미 발행 중입니다. 초안을 다시 열어 주세요.");
      const pair =
        documentCollection(JSON.parse(row.document)) === "blog"
          ? await confirmedPeer(env, user.token, row, data.peer, action === "unpublish")
          : undefined;
      return json(await publishDraft(env, id, row.version, user.token, action, pair?.peer, pair?.snapshot));
    }
  }
  const mediaMatch = path.match(/^\/api\/media\/([a-f0-9-]{36})$/);
  if (mediaMatch && request.method === "GET") {
    const object = await env.DB.prepare(
      "SELECT media.mime FROM media JOIN drafts ON drafts.id = media.draft_id WHERE media.id = ? AND drafts.deleted_at IS NULL"
    )
      .bind(mediaMatch[1])
      .first<{ mime: string }>();
    if (!object) throw new HttpError(404, "이미지를 찾을 수 없습니다.");
    return new Response(await readMedia(env.DB, mediaMatch[1]), {
      headers: { "Content-Type": object.mime, "Content-Disposition": "inline" },
    });
  }
  throw new HttpError(404, "요청한 기능을 찾을 수 없습니다.");
}

async function publicationInput(env: Env, row: ScheduleRow, unpublish = false) {
  const { id } = row;
  const doc = validateDocument(JSON.parse(row.document), !unpublish);
  const files = unpublish
    ? []
    : (await env.DB.prepare("SELECT id, filename, mime, size FROM media WHERE draft_id = ?").bind(id).all<MediaFile>()).results;
  const referenced = files.filter(
    (file) => doc.body.includes(`/api/media/${file.id}`) || contentImages(doc.metadata).includes(`/api/media/${file.id}`)
  );
  return { doc, media: referenced };
}

async function publishDraft(
  env: Env,
  id: string,
  version: number,
  token: string,
  action: "publish" | "unpublish" | "scheduled",
  peer?: ScheduleRow,
  snapshot?: BlogSnapshot
) {
  const now = Date.now();
  const lease = now + 600_000;
  const guard =
    action === "scheduled"
      ? "EXISTS (SELECT 1 FROM publication_schedule WHERE draft_id=drafts.id AND state='running' AND version=drafts.version)"
      : unscheduled;
  const members = peer ? [{ id, version }, peer] : [{ id, version }];
  const match = members.map(() => "(id=? AND version=?)").join(" OR ");
  const args = members.flatMap((m) => [m.id, m.version]);
  const locked = await env.DB.prepare(
    `UPDATE drafts SET publishing=? WHERE (${match}) AND deleted_at IS NULL AND publishing<=? AND ${guard} RETURNING *`
  )
    .bind(lease, ...args, now)
    .all<DraftRow>();
  try {
    if (locked.results.length !== members.length) throw new HttpError(409, "초안이 변경되었거나 이미 발행 중입니다. 초안을 다시 열어 주세요.");
    const inputs = await Promise.all(
      members.map((member) =>
        publicationInput(
          env,
          locked.results.find((r) => r.id === member.id)!,
          action === "unpublish"
        )
      )
    );
    const { doc, media } = inputs[0];
    const result =
      action === "unpublish"
        ? await unpublishPost(env, token, doc, inputs[1]?.doc, snapshot)
        : await publishPost(env, token, doc, media, inputs[1], snapshot);
    const documents = [result.document];
    if (result.translation) documents.push(result.translation);
    const updated = new Date().toISOString();
    const writes = members.map((member, index) =>
      env.DB.prepare(
        "UPDATE drafts SET document = ?, updated = ?, version = version + 1, publishing = 0 WHERE id = ? AND version = ? AND publishing = ? RETURNING *"
      ).bind(JSON.stringify(documents[index]), updated, member.id, member.version, lease)
    );
    if (result.pairedPin) {
      const { path, previousSha, sha, pinned } = result.pairedPin;
      // Preserve the other editor's body, attachments and private metadata. Scheduled
      // snapshots are immutable and reconcile pin-only revisions when they run.
      const patch = pinned ? "json_set(document, '$.metadata.pinned', json('true'))" : "json_remove(document, '$.metadata.pinned')";
      writes.push(
        env.DB.prepare(
          `UPDATE drafts SET document=json_set(${patch}, '$.sourceSha', ?), version=version+1
         WHERE json_extract(document,'$.sourcePath')=? AND json_extract(document,'$.sourceSha')=?
         AND deleted_at IS NULL AND publishing<=? AND ${unscheduled}`
        ).bind(sha, path, previousSha, Date.now())
      );
    }
    const results = await env.DB.batch<DraftRow>(writes);
    const saved = results[0].results[0];
    if (members.some((_, i) => !results[i].results.length))
      throw new HttpError(409, "발행 후 작업본 저장에 실패했습니다. 발행 내역을 확인해 주세요.");
    return { ...result, draft: draft(saved), workflowUrl: `https://github.com/${env.GITHUB_REPOSITORY}/actions?query=workflow%3A%22Deploy+site%22` };
  } catch (error) {
    if (locked.results.length)
      await env.DB.prepare(`UPDATE drafts SET publishing=0 WHERE id IN (${locked.results.map(() => "?").join(",")}) AND publishing=?`)
        .bind(...locked.results.map((r) => r.id), lease)
        .run();
    throw error;
  }
}
export default {
  async scheduled(_controller, env) {
    await runScheduled(env, unseal, (row, token, peer) => publishDraft(env, row.id, row.version, token, "scheduled", peer));
  },
  async fetch(request, env): Promise<Response> {
    let response: Response;
    try {
      response = await route(request, env);
    } catch (error) {
      const expected = error instanceof HttpError;
      if (!expected) console.error(JSON.stringify({ event: "writer_request_failed", type: error instanceof Error ? error.name : "Unknown" }));
      response = json({ error: expected ? error.message : "처리하지 못했습니다. 잠시 후 다시 시도해 주세요." }, expected ? error.status : 500);
    }
    const result = new Response(response.body, response);
    result.headers.set("Cache-Control", "no-store");
    result.headers.set("X-Content-Type-Options", "nosniff");
    result.headers.set("Referrer-Policy", "no-referrer");
    result.headers.set("X-Robots-Tag", "noindex, nofollow");
    const origin = request.headers.get("Origin");
    if (origin && allowedOrigin(request, env)) {
      result.headers.set("Access-Control-Allow-Origin", origin);
      result.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
      result.headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type, X-CSRF-Token");
      result.headers.set("Vary", "Origin");
    }
    result.headers.set(
      "Content-Security-Policy",
      `default-src 'self'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' https: blob:; connect-src 'self'; frame-src ${youtubePlayerOrigin}; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`
    );
    return result;
  },
} satisfies ExportedHandler<Env>;

function allowedOrigin(request: Request, env: Env): boolean {
  const origin = request.headers.get("Origin");
  return origin === new URL(env.SITE_URL).origin || origin === new URL(request.url).origin;
}
