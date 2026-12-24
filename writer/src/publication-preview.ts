import {
  HttpError,
  documentCollection,
  documentContent,
  documentLanguage,
  documentTranslationKey,
  isPostPath,
  validateDocument,
  type PostDocument,
  type PublicationPreview,
} from "./model";
import { readDocuments, repositoryTree } from "./github";
import { blogTranslationKey, publicationInfo } from "./publication";
import { type ScheduleRow, unscheduled } from "./schedule";

type Candidate = ScheduleRow & { updated: string; busy: number };
const changed = () => new HttpError(409, "연결된 번역본이 변경되었습니다. 두 글을 다시 확인해 주세요.");

export async function publicationPreview(env: Env, token: string, row: ScheduleRow, hide = false) {
  let doc = validateDocument(JSON.parse(row.document), !hide);
  if (documentCollection(doc) !== "blog") throw new HttpError(422, "블로그 글만 함께 처리할 수 있습니다.");
  if (hide && !doc.sourcePath) throw new HttpError(422, "발행된 글만 발행을 취소할 수 있습니다.");
  const repo = await repositoryTree(env, token);
  if (hide && !repo.files.some((f) => f.type === "blob" && f.path === doc.sourcePath && f.sha === doc.sourceSha)) throw changed();
  const files = repo.files.filter((f) => f.type === "blob" && isPostPath(f.path));
  const originals = await readDocuments(env, token, repo, files);
  const snapshot = { repo, originals };
  if (hide) {
    // Follow the published language and key even when the working copy has private edits.
    const source = originals.find((p) => p.sourcePath === doc.sourcePath);
    if (!source || source.metadata.draft === true) throw changed();
    doc = source;
  }
  const posts = originals.map(publicationInfo);
  const key = blogTranslationKey(doc, posts);
  const language = documentLanguage(doc) === "ko" ? "en" : "ko";
  const partners = originals.filter(
    (p) =>
      (!hide || p.metadata.draft !== true) && documentLanguage(p) === language && documentTranslationKey(p) === key && p.sourcePath !== doc.sourcePath
  );
  const original = partners.at(0);
  const preview: PublicationPreview = { version: row.version };
  if (hide) {
    preview.publishedTitle = doc.title;
    if (!original) return { preview, snapshot };
  }
  // Only read likely partners. Check the resolved translation key again, including legacy dated keys.
  const { results } = await env.DB.prepare(
    `SELECT id,version,updated,document,(publishing>? OR NOT ${unscheduled}) AS busy FROM drafts
      WHERE deleted_at IS NULL AND id<>? AND COALESCE(json_extract(document,'$.collection'),'blog')='blog'
      AND (json_extract(document,'$.metadata.translation_key')=? OR json_extract(document,'$.slug')=?
        OR json_extract(document,'$.slug')=? OR json_extract(document,'$.sourcePath')=?)`
  )
    .bind(Date.now(), row.id, key, key, original?.slug ?? doc.slug, original?.sourcePath ?? null)
    .all<Candidate>();
  const matches = results.filter((candidate) => {
    const other = JSON.parse(candidate.document) as PostDocument;
    if (hide) return other.sourcePath === original?.sourcePath;
    return documentLanguage(other) === language && blogTranslationKey(other, posts) === key;
  });
  if (partners.length > 1 || matches.length > 1) throw new HttpError(409, "같은 언어의 번역본이 여러 개입니다. 글 주소와 번역 연결을 확인해 주세요.");
  const working = matches.at(0);
  if (working?.busy) throw new HttpError(409, "번역본이 이미 예약되었거나 발행 중입니다. 목록에서 확인해 주세요.");
  const other: PostDocument | undefined = working ? JSON.parse(working.document) : original;
  if (!other) return { preview, snapshot };
  if ((other.sourcePath ?? null) !== (original?.sourcePath ?? null) || (original && other.sourceSha !== original.sourceSha)) throw changed();
  if (hide && original) {
    preview.peer = {
      id: working?.id ?? original.sourceSha!,
      version: working?.version ?? 0,
      title: original.title,
      language,
      updated: "",
      status: "published",
    };
    return { preview, snapshot, working, original };
  }
  if (original && original.metadata.draft !== true && documentContent(original) === documentContent(other)) {
    preview.alreadyPublished = true;
    return { preview, snapshot };
  }
  if (!working && original) {
    const trash = await env.DB.prepare("SELECT id FROM drafts WHERE deleted_at IS NOT NULL AND json_extract(document,'$.sourcePath')=? LIMIT 1")
      .bind(original.sourcePath)
      .first();
    if (trash) throw new HttpError(409, "발행 취소한 번역본의 작업본이 휴지통에 있습니다. 복원한 뒤 다시 시도해 주세요.");
  }
  try {
    validateDocument(other, true);
  } catch (error) {
    if (error instanceof HttpError)
      throw new HttpError(422, `${language === "ko" ? "한국어" : "영어"} 번역본을 먼저 완성해 주세요. ${error.message}`);
    throw error;
  }
  preview.peer = {
    id: working?.id ?? original!.sourceSha!,
    version: working?.version ?? 0,
    title: other.title,
    language,
    updated: working?.updated ?? "",
    status: !original ? "draft" : original.metadata.draft === true ? "unpublished" : "revision",
  };
  return { preview, working, original, snapshot };
}

// Never include an unseen translation or a newer version than the one shown in the dialog.
export async function confirmedPeer(env: Env, token: string, row: ScheduleRow, confirmation: unknown, hide = false) {
  const { preview, working, original, snapshot } = await publicationPreview(env, token, row, hide);
  const expected = confirmation as { id?: string; version?: number } | undefined;
  if (preview.peer?.id !== expected?.id || preview.peer?.version !== expected?.version) throw changed();
  if (!preview.peer || working) return { peer: working, snapshot };
  if (!original) throw changed();
  const created = await env.DB.prepare(
    `INSERT INTO drafts (id,document,updated) SELECT ?,?,? WHERE NOT EXISTS
    (SELECT 1 FROM drafts WHERE json_extract(document,'$.sourcePath')=? AND (? OR deleted_at IS NULL)) RETURNING id,document,version`
  )
    .bind(crypto.randomUUID(), JSON.stringify(original), new Date().toISOString(), original.sourcePath, hide ? 0 : 1)
    .first<ScheduleRow>();
  if (!created) throw changed();
  return { peer: created, snapshot };
}
