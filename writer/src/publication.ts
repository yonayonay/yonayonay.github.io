import { HttpError, MAX_PINNED_POSTS, documentCollection, documentLanguage, documentTranslationKey, postPath, type PostDocument } from "./model";
import { slugify } from "../../shared/slug";
import type { PostSummary } from "./library";

export function publicPath(doc: PostDocument) {
  const prefix = documentLanguage(doc) === "ko" ? "/ko" : "";
  const kind = documentCollection(doc);
  if (kind === "about") return prefix + "/about/";
  const slug = encodeURIComponent(kind === "blog" && doc.metadata.slug ? slugify(String(doc.metadata.slug)) : doc.slug);
  if (kind !== "blog") return prefix + "/" + kind + "/" + slug + "/";
  return prefix + "/blog/" + (doc.category.includes("/") ? "category/" + doc.category : doc.date.slice(0, 4)) + "/" + slug + "/";
}

// Use the same translation identity for the editor, immediate posts and scheduled posts.
export function publicationInfo(doc: PostDocument) {
  return {
    path: doc.sourcePath ?? postPath(doc),
    slug: doc.slug,
    language: documentLanguage(doc),
    translationKey: documentTranslationKey(doc),
    published: doc.metadata.draft !== true,
    pinned: doc.metadata.pinned === true,
  };
}
type PublicationInfo = Pick<PostSummary, "path" | "slug" | "language" | "translationKey" | "published" | "pinned">;

export function blogTranslationKey(doc: PostDocument, posts: PublicationInfo[]) {
  const key = documentTranslationKey(doc);
  if (doc.sourcePath) return key;
  // Older translations may use dated filename keys instead of the current slug.
  const matches = posts.filter((post) => post.slug === doc.slug && post.language !== documentLanguage(doc));
  if (!matches.length && key === `${doc.date}-${doc.slug}` && !posts.some((post) => post.translationKey === key)) return doc.slug;
  if (matches.length === 1 && key === doc.slug) return matches[0].translationKey || key;
  if (matches.length > 1 && !matches.some((post) => post.translationKey === key))
    throw new HttpError(409, "다른 언어에 같은 주소가 여러 개 있습니다. 원본에서 번역 추가를 선택해 주세요.");
  return key;
}

export function noticeGroups<T extends PublicationInfo>(posts: T[], excludePath?: string | null) {
  const groups = new Map<string, T[]>();
  for (const post of posts) {
    if (!post.published || !post.pinned || post.path === excludePath) continue;
    const key = post.translationKey || post.path;
    const group = groups.get(key);
    if (group) group.push(post);
    else groups.set(key, [post]);
  }
  return groups;
}

export function noticeLimitReached(posts: PublicationInfo[], key: string, excludePath?: string | null) {
  const groups = noticeGroups(posts, excludePath);
  return groups.size >= MAX_PINNED_POSTS && !groups.has(key);
}

export function publicationIssues(doc: PostDocument, posts: PostSummary[] | null) {
  const issues: Array<[string, string]> = [];
  const kind = documentCollection(doc);
  if (!doc.title.trim()) issues.push(["title", "제목을 입력해 주세요."]);
  if (kind === "blog") {
    if (!doc.category) issues.push(["category", "하위 분류를 선택해 주세요."]);
    if (!doc.body.trim()) issues.push(["body", "본문을 입력해 주세요."]);
    if (!doc.date) issues.push(["date", "날짜를 선택해 주세요."]);
  }
  if (!doc.sourcePath && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(doc.slug)) issues.push(["slug", "글 주소에 영문 소문자, 숫자, 하이픈을 사용해 주세요."]);
  const key = documentTranslationKey(doc);
  if (key && !/^[\p{L}\p{N}_-]{1,200}$/u.test(key)) issues.push([kind === "blog" ? "slug" : "translation-key", "번역 연결 주소를 확인해 주세요."]);
  const others = posts?.filter((p) => p.path !== doc.sourcePath && p.language === documentLanguage(doc)) ?? [];
  if (doc.slug && others.some((p) => p.path === postPath(doc) || p.publicPath === publicPath(doc)))
    issues.push(["slug", "같은 언어에 이미 사용 중인 주소입니다."]);
  else if (key && others.some((p) => p.translationKey === key))
    issues.push([kind === "blog" ? "slug" : "translation-key", "같은 언어에 이미 연결된 번역이 있습니다."]);
  return issues;
}
