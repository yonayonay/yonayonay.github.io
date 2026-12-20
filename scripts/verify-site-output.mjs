#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";

const repoRoot = process.cwd();
const distRoot = path.join(repoRoot, "astro", "dist");
const requiredFiles = [
  ".nojekyll",
  "404.html",
  "sitemap.xml",
  "rss.xml",
  "robots.txt",
  "google00ac8e9b5e2f863a.html",
  "resources/index.html",
  "ko/resources/index.html",
  "blog/search/index.html",
  "blog/search-index.json",
  "admin/index.html",
  "edit/index.html",
];

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function listHtmlFiles(directory) {
  if (!(await exists(directory))) {
    return [];
  }

  const entries = await fs.readdir(directory, { withFileTypes: true });
  const nestedFiles = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        return listHtmlFiles(entryPath);
      }

      return entry.isFile() && entry.name.endsWith(".html") ? [entryPath] : [];
    })
  );

  return nestedFiles.flat();
}

function hasNoindexFollow(html) {
  return /<meta\s+name="robots"\s+content="noindex, follow"\s*\/?\s*>/.test(html);
}

async function verifyAnalytics() {
  if (await exists(path.join(distRoot, "ads.txt"))) throw new Error("Unexpected ads.txt in site output");
  for (const file of await listHtmlFiles(distRoot)) {
    const html = await fs.readFile(file, "utf8");
    const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
    if (scripts.some((script) => /googletagmanager\.com|google-analytics\.com|googlesyndication\.com|window\.(gtag|siteAnalytics)\b/.test(script))) {
      throw new Error(`Unexpected Google tracking or advertising code in ${file}`);
    }
    if (
      /<(?:iframe|img|script)\b[^>]*\bsrc=["'](?:https?:)?\/\/(?:[\w-]+\.)*(?:youtube(?:-nocookie)?\.com|ytimg\.com|cloud\.umami\.is)\//i.test(html)
    ) {
      throw new Error(`Embedded video, thumbnail or tracker loads without a privacy check in ${file}`);
    }
    const trackers = scripts.filter((script) => script.includes("https://cloud.umami.is/script.js"));
    const publicPage = html.includes('class="site-layout"');
    if (trackers.length !== (publicPage ? 1 : 0)) throw new Error(`Unexpected Umami script count in ${file}`);
    if (publicPage) {
      if (!html.includes('name="referrer" content="strict-origin"')) throw new Error(`Missing referrer policy in ${file}`);
      const required = [
        "39f00217-9557-4a69-aa71-5204aebc0527",
        "navigator.globalPrivacyControl",
        "navigator.doNotTrack",
        'excludeSearch: "true"',
        'excludeHash: "true"',
        'doNotTrack: "true"',
      ];
      if (!required.every((attr) => trackers[0].includes(attr))) throw new Error(`Incorrect Umami configuration in ${file}`);
    }
  }
}

async function run() {
  const missing = [];

  for (const fileName of requiredFiles) {
    const fullPath = path.join(distRoot, fileName);
    if (!(await exists(fullPath))) {
      missing.push(fileName);
    }
  }

  if (missing.length > 0) {
    console.error(`[verify-site-output] missing files: ${missing.join(", ")}`);
    process.exit(1);
  }

  for (const icon of ["favicon.ico", "favicon.svg", "favicon-32x32.png", "apple-touch-icon.png"]) {
    if (await exists(path.join(distRoot, icon))) throw new Error(`[verify-site-output] unexpected icon: ${icon}`);
  }

  await verifyAnalytics();
  const searchHtml = await fs.readFile(path.join(distRoot, "blog", "search", "index.html"), "utf8");
  const adminHtml = await fs.readFile(path.join(distRoot, "admin", "index.html"), "utf8");
  if (
    !adminHtml.includes('name="writer-api"') ||
    !adminHtml.includes('id="workspace"') ||
    !adminHtml.includes('name="robots" content="noindex, nofollow"')
  ) {
    console.error("[verify-site-output] admin must contain the editor, API configuration, and noindex");
    process.exit(1);
  }
  const searchScriptSrc = searchHtml.match(/<script[^>]+src="([^"]*blog-search[^"]*)"[^>]*>/)?.[1];
  if (!searchScriptSrc) {
    console.error("[verify-site-output] blog search script reference is missing");
    process.exit(1);
  }

  const searchScriptPath = path.join(distRoot, searchScriptSrc.replace(/^\//, ""));
  if (!(await exists(searchScriptPath))) {
    console.error(`[verify-site-output] blog search script is missing: ${searchScriptSrc}`);
    process.exit(1);
  }

  if (!hasNoindexFollow(searchHtml)) {
    console.error("[verify-site-output] blog search page must be noindex, follow");
    process.exit(1);
  }

  const notFoundHtml = await fs.readFile(path.join(distRoot, "404.html"), "utf8");
  if (!hasNoindexFollow(notFoundHtml) || /http-equiv="refresh"/i.test(notFoundHtml)) {
    console.error("[verify-site-output] 404 page must be noindex and free of automatic redirects");
    process.exit(1);
  }

  if (await exists(path.join(distRoot, "repositories", "index.html"))) {
    console.error("[verify-site-output] removed repositories template page was generated");
    process.exit(1);
  }

  const paginationFiles = (await listHtmlFiles(path.join(distRoot, "blog"))).filter((filePath) => /\/page-\d+\/index\.html$/.test(filePath));
  for (const filePath of paginationFiles) {
    const html = await fs.readFile(filePath, "utf8");
    if (!hasNoindexFollow(html)) {
      console.error(`[verify-site-output] pagination page must be noindex, follow: ${path.relative(distRoot, filePath)}`);
      process.exit(1);
    }
  }

  const categoryFiles = await listHtmlFiles(path.join(distRoot, "blog", "category"));
  for (const filePath of categoryFiles) {
    const html = await fs.readFile(filePath, "utf8");
    if (html.includes("No posts found for this category.")) {
      console.error(`[verify-site-output] empty category page was generated: ${path.relative(distRoot, filePath)}`);
      process.exit(1);
    }
  }

  const sitemap = await fs.readFile(path.join(distRoot, "sitemap.xml"), "utf8");
  if (sitemap.includes("/blog/search/") || sitemap.includes("/repositories/") || /\/page-\d+\//.test(sitemap)) {
    console.error("[verify-site-output] noindex search or pagination URL found in sitemap.xml");
    process.exit(1);
  }

  console.log(
    `[verify-site-output] OK (${requiredFiles.join(", ")}; search asset; public analytics; noindex pages; no empty categories; no removed templates)`
  );
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
