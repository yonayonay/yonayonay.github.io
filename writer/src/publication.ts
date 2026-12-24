import { documentCollection, documentLanguage, documentTranslationKey, postPath, type PostDocument } from "./model";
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

export function publicationIssues(doc: PostDocument, posts: PostSummary[] | null) {
  const issues: Array<[string, string]> = [];
  const kind = documentCollection(doc);
  if (!doc.title.trim()) issues.push(["title", "제목을 입력해 주세요."]);
  if (kind === "blog") {
    if (!doc.category) issues.push(["category", "하위 분류를 선택해 주세요."]);
    if (!doc.description.trim()) issues.push(["description", "한 줄 요약을 입력해 주세요."]);
    if (!doc.body.trim()) issues.push(["body", "본문을 입력해 주세요."]);
    if (!doc.tags.length) issues.push(["tags", "태그를 한 개 이상 입력해 주세요."]);
    if (!doc.date) issues.push(["date", "날짜를 선택해 주세요."]);
  }
  if (!doc.sourcePath && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(doc.slug)) issues.push(["slug", "글 주소에 영문 소문자, 숫자, 하이픈을 사용해 주세요."]);
  const key = documentTranslationKey(doc);
  if (key && !/^[\p{L}\p{N}_-]{1,200}$/u.test(key)) issues.push(["translation-key", "번역 연결 주소를 확인해 주세요."]);
  const others = posts?.filter((p) => p.path !== doc.sourcePath && p.language === documentLanguage(doc)) ?? [];
  if (doc.slug && others.some((p) => p.path === postPath(doc) || p.publicPath === publicPath(doc)))
    issues.push(["slug", "같은 언어에 이미 사용 중인 주소입니다."]);
  else if (key && others.some((p) => p.translationKey === key)) issues.push(["translation-key", "같은 언어에 이미 연결된 번역이 있습니다."]);
  return issues;
}
