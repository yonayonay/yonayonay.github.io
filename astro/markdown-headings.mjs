import { raw } from "hast-util-raw";

// The page template already supplies the document title. Preserve the hierarchy
// of sections pasted into the editor, including headings with text alignment.
export function bodyHeadings() {
  return (tree, file) => {
    // Astro normally parses raw HTML after collecting the table of contents.
    if (/<h1[\s>]/i.test(String(file))) tree = raw(tree, { file });

    let nested = false;
    function visit(node) {
      if (node.type === "element" && /^h[1-6]$/.test(node.tagName)) {
        if (node.tagName === "h1") nested = true;
        if (nested) node.tagName = `h${Math.min(6, Number(node.tagName[1]) + 1)}`;
      }
      node.children?.forEach(visit);
    }
    visit(tree);
    return tree;
  };
}
