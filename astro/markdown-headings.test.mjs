import assert from "node:assert/strict";
import test from "node:test";
import { createMarkdownProcessor } from "@astrojs/markdown-remark";
import { bodyHeadings } from "./markdown-headings.mjs";

const processor = await createMarkdownProcessor({ rehypePlugins: [bodyHeadings], syntaxHighlight: false });

test("the template owns the only H1 even with Markdown and styled editor headings", async () => {
  const { code, metadata } = await processor.render('# First\n\n## Child\n\n<h1 style="text-align: center">Second</h1>\n\n###### Last');
  assert.doesNotMatch(code, /<h1\b/);
  assert.match(code, /<h2[^>]*style="text-align: center"[^>]*>Second<\/h2>/);
  assert.deepEqual(
    metadata.headings.map(({ depth, slug }) => [depth, slug]),
    [
      [2, "first"],
      [3, "child"],
      [2, "second"],
      [6, "last"],
    ]
  );
});

test("code examples and ordinary section headings keep their original levels", async () => {
  const { code, metadata } = await processor.render("## Section\n\n```md\n# Example\n```\n\n### Child");
  assert.match(code, /# Example/);
  assert.deepEqual(
    metadata.headings.map(({ depth }) => depth),
    [2, 3]
  );
});
