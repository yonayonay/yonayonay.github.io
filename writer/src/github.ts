import { blogTranslationKey, noticeLimitReached, publicationInfo } from "./publication";
import {
  HttpError,
  PIN_LIMIT_MESSAGE,
  isContentPath,
  documentCollection,
  pathCollection,
  parsePost,
  postPath,
  renderPost,
  contentImages,
  documentLanguage,
  documentContent,
  documentTranslationKey,
  rebaseBookDateBackfill,
  type PostDocument,
} from "./model";
import { format } from "prettier/standalone";
import markdown from "prettier/plugins/markdown";
import yaml from "prettier/plugins/yaml";
import { readMedia } from "./media-storage";
import { assertWritableCategory, SETTINGS_PATH, validateSettings } from "./site-settings";
import { parseDocument } from "yaml";

export async function boundedBody(response: Response | Request, max = 1_000_000): Promise<Uint8Array> {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > max) throw new HttpError(413, "파일이 너무 큽니다.");
      chunks.push(chunk.value);
    }
  } finally {
    await reader.cancel();
  }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

export async function github<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`https://api.github.com${path}`, {
    ...init,
    signal: AbortSignal.timeout(20_000),
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "nefertt-writer",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
  });
  if (!response.ok) {
    if (response.status === 401) throw new HttpError(401, "GitHub 로그인이 만료되었습니다. 다시 로그인해 주세요.");
    if (response.status === 404) throw new HttpError(404, "저장소 또는 글을 찾을 수 없습니다.");
    if (response.status === 409 || response.status === 422)
      throw new HttpError(409, "저장소에 새 변경이 있습니다. 새로 불러온 후 다시 발행해 주세요.");
    throw new HttpError(502, "GitHub 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  }
  return JSON.parse(new TextDecoder().decode(await boundedBody(response, 12_000_000))) as T;
}

interface GitTree {
  tree: { path: string; sha: string; type: string }[];
  truncated: boolean;
}

export async function repositoryTree(env: Env, token: string) {
  const root = `/repos/${env.GITHUB_REPOSITORY}`;
  const head = await github<{ object: { sha: string } }>(token, `${root}/git/ref/heads/${env.GITHUB_BRANCH}`);
  const commit = await github<{ tree: { sha: string } }>(token, `${root}/git/commits/${head.object.sha}`);
  const tree = await github<GitTree>(token, `${root}/git/trees/${commit.tree.sha}?recursive=1`);
  if (tree.truncated) throw new HttpError(502, "저장소 파일 목록이 너무 큽니다.");
  return { root, head: head.object.sha, treeSha: commit.tree.sha, files: tree.tree };
}

export async function readPost(env: Env, token: string, path: string): Promise<PostDocument> {
  if (!isContentPath(path)) throw new HttpError(400, "콘텐츠 경로가 올바르지 않습니다.");
  const file = await github<{ content: string; sha: string; size: number }>(
    token,
    `/repos/${env.GITHUB_REPOSITORY}/contents/${path}?ref=${env.GITHUB_BRANCH}`
  );
  if (file.size > 600_000) throw new HttpError(413, "이 글은 웹 편집기로 열기에는 너무 큽니다.");
  return parsePost(new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\s/g, "")), (c) => c.charCodeAt(0))), path, file.sha);
}

// A pair shares a parent, a tree, and a single non-forced branch update.
async function commitEntries(env: Env, token: string, repo: Repository, entries: Entry[], message: string) {
  const tree = await github<{ sha: string }>(token, `${repo.root}/git/trees`, {
    method: "POST",
    body: JSON.stringify({ base_tree: repo.treeSha, tree: entries }),
  });
  const commit = await github<{ sha: string }>(token, `${repo.root}/git/commits`, {
    method: "POST",
    body: JSON.stringify({
      message,
      tree: tree.sha,
      parents: [repo.head],
    }),
  });
  // Never force: a concurrent repository update must not be overwritten.
  await github(token, `${repo.root}/git/refs/heads/${env.GITHUB_BRANCH}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });
  return commit;
}

// Change only public front matter. Private titles, text and attachments stay in D1.
async function hiddenContent(repo: Repository, token: string, doc: PostDocument) {
  if (!doc.sourcePath || !isContentPath(doc.sourcePath) || pathCollection(doc.sourcePath) === "about")
    throw new HttpError(422, "발행된 글, 책, 프로젝트만 발행을 취소할 수 있습니다.");
  const current = repo.files.find((file) => file.path === doc.sourcePath && file.type === "blob");
  if (!current || current.sha !== doc.sourceSha) throw new HttpError(409, "원본이 변경되었습니다. 새로 불러온 후 발행을 취소해 주세요.");
  const source = (await readBlob(token, repo.root, current.sha)).replace(/\r\n/g, "\n");
  const header = source.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!header) throw new HttpError(422, "원본 글의 머리말을 확인해 주세요.");
  const metadata = parseDocument(header[1], { uniqueKeys: true });
  if (metadata.errors.length || !metadata.toJSON() || Array.isArray(metadata.toJSON()) || typeof metadata.toJSON() !== "object")
    throw new HttpError(422, "원본 글의 머리말을 확인해 주세요.");
  metadata.set("draft", true);
  const frontmatter = await format(metadata.toString(), {
    parser: "yaml",
    plugins: [yaml],
    printWidth: 150,
    trailingComma: "es5",
  });
  const content = `---\n${frontmatter.trimEnd()}\n---\n${source.slice(header[0].length)}`;
  return { path: doc.sourcePath, content, doc };
}

export async function unpublishPost(env: Env, token: string, doc: PostDocument, peer?: PostDocument, snapshot?: BlogSnapshot) {
  const repo = snapshot?.repo ?? (await repositoryTree(env, token));
  const members = peer ? [doc, peer] : [doc];
  const prepared = await Promise.all(members.map((member) => hiddenContent(repo, token, member)));
  const entries: Entry[] = [];
  const documents: PostDocument[] = [];
  for (const { path, content, doc: working } of prepared) {
    const saved = await github<{ sha: string }>(token, `${repo.root}/git/blobs`, {
      method: "POST",
      body: JSON.stringify({ content, encoding: "utf-8" }),
    });
    entries.push({ path, mode: "100644", type: "blob", sha: saved.sha });
    documents.push({ ...working, sourceSha: saved.sha, metadata: { ...working.metadata, draft: true } });
  }
  const commit = await commitEntries(env, token, repo, entries, peer ? "Unpublish linked translations" : `Unpublish ${prepared[0].path}`);
  const [document, translation] = documents;
  return { commit: commit.sha, document, translation, pairedPin: undefined };
}

// Batch metadata reads to stay within Workers subrequest limits as the library grows.
export async function readDocuments(
  env: Env,
  token: string,
  repo: Awaited<ReturnType<typeof repositoryTree>>,
  files: { path: string; sha: string }[]
): Promise<PostDocument[]> {
  const [owner, name] = env.GITHUB_REPOSITORY.split("/");
  const documents: PostDocument[] = [];
  for (let start = 0; start < files.length; start += 30) {
    const batch = files.slice(start, start + 30);
    const variables: Record<string, string> = { owner, name };
    batch.forEach((file, index) => (variables[`p${index}`] = `${repo.head}:${file.path}`));
    const expressions = batch.map((_, index) => `$p${index}:String!`).join(",");
    const fields = batch.map((_, index) => `p${index}:object(expression:$p${index}){... on Blob{text}}`).join(" ");
    const result = await github<{ data?: { repository: Record<string, { text: string } | null> }; errors?: unknown[] }>(token, "/graphql", {
      method: "POST",
      body: JSON.stringify({
        query: `query($owner:String!,$name:String!,${expressions}){repository(owner:$owner,name:$name){${fields}}}`,
        variables,
      }),
    });
    if (result.errors?.length || !result.data?.repository) throw new HttpError(502, "콘텐츠 언어 정보를 불러오지 못했습니다.");
    for (const [index, file] of batch.entries()) {
      const text = result.data.repository[`p${index}`]?.text;
      if (typeof text !== "string") throw new HttpError(502, "콘텐츠를 불러오지 못했습니다.");
      documents.push(parsePost(text, file.path, file.sha));
    }
  }
  return documents;
}

export interface MediaFile {
  id: string;
  filename: string;
  mime: string;
  size: number;
}

async function readBlob(token: string, root: string, sha: string) {
  const blob = await github<{ content: string; size: number }>(token, `${root}/git/blobs/${sha}`);
  if (blob.size > 600_000) throw new HttpError(413, "이 글은 웹 편집기로 열기에는 너무 큽니다.");
  return new TextDecoder().decode(Uint8Array.from(atob(blob.content.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
}

function withoutPin(doc: PostDocument) {
  const { pinned, ...metadata } = doc.metadata;
  return documentContent({ ...doc, metadata });
}

// A scheduled or restored copy may still point at the revision before a paired pin change.
// Only carry forward that flag. All other source changes still require manual reconciliation.
function rebaseNotice(doc: PostDocument, base: PostDocument, latest: PostDocument) {
  if ((base.metadata.pinned === true) === (latest.metadata.pinned === true) || withoutPin(base) !== withoutPin(latest)) return;
  const metadata = { ...doc.metadata };
  if (latest.metadata.pinned === true) metadata.pinned = true;
  else delete metadata.pinned;
  return { ...doc, sourceSha: latest.sourceSha, metadata };
}

// Use the public blob at the exact repository revision, never a translation's working copy.
async function changeTranslationPin(token: string, root: string, peer: PostDocument, pinned: boolean) {
  const source = await readBlob(token, root, peer.sourceSha!);
  const header = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!header) throw new HttpError(422, "번역본의 머리말을 확인해 주세요.");
  const metadata = parseDocument(header[1], { uniqueKeys: true });
  // Keep the original Markdown and unrelated front matter byte-for-byte for normal posts.
  let content: string;
  const simpleFlag = /^pinned: (?:true|false)\r?\n/m;
  if (pinned && !metadata.has("pinned")) {
    content = source.replace(/^---(\r?\n)/, "---$1pinned: true$1");
  } else if (simpleFlag.test(header[0])) {
    content = header[0].replace(simpleFlag, (line) => (pinned ? line.replace("false", "true") : "")) + source.slice(header[0].length);
  } else {
    if (pinned) metadata.set("pinned", true);
    else metadata.delete("pinned");
    const frontmatter = await format(metadata.toString({ lineWidth: 0 }), { parser: "yaml", plugins: [yaml], printWidth: 150, trailingComma: "es5" });
    content = `---\n${frontmatter.trimEnd()}\n---\n${source.slice(header[0].length)}`;
  }
  const updated = parsePost(content, peer.sourcePath!, peer.sourceSha!);
  if (withoutPin(updated) !== withoutPin(peer) || (updated.metadata.pinned === true) !== pinned)
    throw new HttpError(409, "번역본의 공지 설정을 안전하게 변경할 수 없습니다. 원본을 확인해 주세요.");
  const blob = await github<{ sha: string }>(token, `${root}/git/blobs`, { method: "POST", body: JSON.stringify({ content, encoding: "utf-8" }) });
  return { path: peer.sourcePath!, previousSha: peer.sourceSha!, sha: blob.sha, pinned };
}

type Repository = Awaited<ReturnType<typeof repositoryTree>>;
export type BlogSnapshot = { repo: Repository; originals: PostDocument[] };
type Publication = { doc: PostDocument; media: MediaFile[] };
type Entry = { path: string; mode: "100644"; type: "blob"; sha: string | null };

async function checkSource(repo: Repository, token: string, doc: PostDocument) {
  const path = postPath(doc);
  const sourcePath = doc.sourcePath ?? path;
  const current = repo.files.find((file) => file.path === sourcePath);
  if (path !== sourcePath && repo.files.some((file) => file.path === path))
    throw new HttpError(409, "선택한 언어에 같은 파일 주소를 사용하는 글이 있습니다.");
  const kind = documentCollection(doc);
  if (doc.sourcePath && current && current.sha !== doc.sourceSha && (kind === "books" || kind === "blog")) {
    const load = async (sha: string) => parsePost(await readBlob(token, repo.root, sha), sourcePath, sha);
    const [base, latest] = await Promise.all([load(doc.sourceSha!), load(current.sha)]);
    doc = (kind === "books" ? rebaseBookDateBackfill(doc, base, latest) : rebaseNotice(doc, base, latest)) ?? doc;
  }
  if (doc.sourcePath ? current?.sha !== doc.sourceSha : current)
    throw new HttpError(409, "같은 주소의 글이 있거나 원본이 변경되었습니다. 새로 불러온 후 발행해 주세요.");
  return doc;
}

async function preparePost(repo: Repository, { doc, media }: Publication, otherDocuments: PostDocument[]) {
  const path = postPath(doc);
  const sourcePath = doc.sourcePath ?? path;
  // Languages may share a slug; each language must have only one version of a translation group.
  for (const candidate of otherDocuments) {
    if (documentLanguage(candidate) !== documentLanguage(doc)) continue;
    if (
      documentTranslationKey(candidate) === documentTranslationKey(doc) ||
      (candidate.slug === doc.slug &&
        (documentCollection(doc) !== "blog" ||
          (candidate.category === doc.category && (doc.category.includes("/") || candidate.date.slice(0, 4) === doc.date.slice(0, 4)))))
    )
      throw new HttpError(409, "이 언어에 같은 주소나 번역 연결을 사용하는 글이 있습니다. 기존 글을 열어 수정해 주세요.");
  }
  const imageFolder = documentCollection(doc) === "blog" ? "posts" : documentCollection(doc);
  const mediaPaths = new Map(media.map((file) => [`/api/media/${file.id}`, `/assets/img/${imageFolder}/${file.filename}`]));
  const content = await format(renderPost(doc, mediaPaths), { parser: "markdown", plugins: [markdown, yaml], printWidth: 150, trailingComma: "es5" });
  // Validate local references before writing anything to the public repository.
  const publicMedia = new Set(mediaPaths.values());
  const images = [
    ...Array.from(content.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g), (match) => match[1].trim().replace(/^<|>$/g, "").split(/\s/)[0]),
    ...Array.from(content.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi), (match) => match[1]),
    ...contentImages(doc.metadata).map((image) => mediaPaths.get(image) ?? image),
  ];
  for (let image of images) {
    if (/^https?:\/\//i.test(image)) continue;
    if (/^(data:|blob:|\/api\/)/i.test(image)) throw new HttpError(422, "이미지는 첨부 버튼으로 추가해 주세요.");
    if (image.startsWith("assets/")) image = "/" + image;
    if (!image.includes("/")) image = "/assets/img/" + image;
    const imagePath = image.startsWith("/assets/")
      ? `astro/public${image}`
      : image.startsWith("/")
        ? image.slice(1)
        : `${path.slice(0, path.lastIndexOf("/"))}/${image}`;
    if (!publicMedia.has(image) && !repo.files.some((file) => file.path === imagePath))
      throw new HttpError(422, `이미지 파일을 찾을 수 없습니다: ${image}`);
  }
  return { path, sourcePath, media, imageFolder, content };
}

async function stagePost(env: Env, token: string, repo: Repository, entries: Entry[], post: Awaited<ReturnType<typeof preparePost>>) {
  const { path, sourcePath, media, imageFolder, content } = post;
  if (path !== sourcePath) entries.push({ path: sourcePath, mode: "100644", type: "blob", sha: null });
  for (const file of media) {
    const bytes = await readMedia(env.DB, file.id);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    const blob = await github<{ sha: string }>(token, `${repo.root}/git/blobs`, {
      method: "POST",
      body: JSON.stringify({ content: btoa(binary), encoding: "base64" }),
    });
    entries.push({ path: `astro/public/assets/img/${imageFolder}/${file.filename}`, mode: "100644", type: "blob", sha: blob.sha });
  }
  const blob = await github<{ sha: string }>(token, `${repo.root}/git/blobs`, {
    method: "POST",
    body: JSON.stringify({ content, encoding: "utf-8" }),
  });
  entries.push({ path, mode: "100644", type: "blob", sha: blob.sha });
  return parsePost(content, path, blob.sha);
}

export async function publishPost(env: Env, token: string, doc: PostDocument, media: MediaFile[], peer?: Publication, snapshot?: BlogSnapshot) {
  const kind = documentCollection(doc);
  const members = [{ doc, media }];
  if (peer) {
    if (kind !== "blog" || documentCollection(peer.doc) !== "blog" || documentLanguage(doc) === documentLanguage(peer.doc))
      throw new HttpError(409, "두 글의 번역 언어를 확인해 주세요.");
    members.push(peer);
  }
  const repo = snapshot?.repo ?? (await repositoryTree(env, token));
  if (kind === "blog") {
    const settingsFile = repo.files.find((file) => file.path === SETTINGS_PATH && file.type === "blob");
    if (!settingsFile) throw new HttpError(503, "사이트 분류 설정을 불러오지 못했습니다.");
    const blob = await github<{ content: string; size: number }>(token, `${repo.root}/git/blobs/${settingsFile.sha}`);
    if (blob.size > 650_000) throw new HttpError(413, "설정 파일이 너무 큽니다.");
    const settings = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(blob.content.replace(/\s/g, "")), (c) => c.charCodeAt(0))));
    const validated = validateSettings(settings);
    for (const { doc } of members) assertWritableCategory(validated, doc.category);
  }
  for (const member of members) member.doc = await checkSource(repo, token, member.doc);
  doc = members[0].doc;
  const paths = new Set(members.map((m) => m.doc.sourcePath ?? postPath(m.doc)));
  if (paths.size !== members.length) throw new HttpError(409, "두 글의 원본 경로가 같습니다.");
  const files = repo.files.filter(
    (file) => file.type === "blob" && !paths.has(file.path) && isContentPath(file.path) && pathCollection(file.path) === kind
  );
  const otherDocuments = snapshot ? snapshot.originals.filter((p) => !paths.has(p.sourcePath!)) : await readDocuments(env, token, repo, files);
  let pairedPost: PostDocument | undefined;
  if (kind === "blog") {
    const posts = otherDocuments.map(publicationInfo);
    const identities = peer ? [...posts, ...members.filter((m) => m.doc.sourcePath).map((m) => publicationInfo(m.doc))] : posts;
    const key = blogTranslationKey(doc, identities);
    if (peer && blogTranslationKey(peer.doc, identities) !== key) throw new HttpError(409, "예약한 두 글의 번역 연결이 변경되었습니다.");
    const matches = otherDocuments.filter(
      (other) => other.metadata.draft !== true && documentLanguage(other) !== documentLanguage(doc) && documentTranslationKey(other) === key
    );
    if (matches.length > 1) throw new HttpError(409, "연결된 번역본이 여러 개입니다. 번역 연결을 확인해 주세요.");
    const linked = peer?.doc ?? matches[0];
    const pin =
      doc.metadata.pinned === true ||
      (doc.metadata.pinned === undefined && (!doc.sourcePath || doc.metadata.draft === true) && linked?.metadata.pinned === true);
    if (!peer && linked && (linked.metadata.pinned === true) !== pin) pairedPost = linked;
    if (pin && noticeLimitReached(posts, key)) throw new HttpError(422, PIN_LIMIT_MESSAGE);
    for (const { doc: member } of members) {
      if (pin) member.metadata.pinned = true;
      else delete member.metadata.pinned;
      if (!member.sourcePath) member.metadata.translation_key = key;
    }
  }
  // Validate both texts and all image references before creating any public blobs.
  const prepared = [];
  for (const member of members) prepared.push(await preparePost(repo, member, otherDocuments));
  const entries: Entry[] = [];
  const pairedPin = pairedPost ? await changeTranslationPin(token, repo.root, pairedPost, doc.metadata.pinned === true) : undefined;
  if (pairedPin) entries.push({ path: pairedPin.path, mode: "100644", type: "blob", sha: pairedPin.sha });
  const documents: PostDocument[] = [];
  for (const item of prepared) documents.push(await stagePost(env, token, repo, entries, item));
  if (new Set(entries.map((e) => e.path)).size !== entries.length) throw new HttpError(409, "두 글의 파일 경로가 겹칩니다.");
  const commit = await commitEntries(
    env,
    token,
    repo,
    entries,
    `${peer ? "Publish translations" : doc.sourcePath ? "Update" : "Publish"} ${doc.title.trim().slice(0, 90)}`
  );
  const [document, translation] = documents;
  return { commit: commit.sha, path: document.sourcePath, sourceSha: document.sourceSha, pairedPin, document, translation };
}
