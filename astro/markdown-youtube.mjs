import { parseFragment, serialize } from "parse5";
import { pixelWidth, youtubeVideo } from "../shared/youtube.mts";

// A plain link works without JavaScript and never loads an embedded player on its own.
function videoLink(video, width) {
  const pixels = pixelWidth(width);
  return {
    class: "youtube-preview",
    href: video.url,
    rel: "noopener noreferrer",
    target: "_blank",
    ...(pixels ? { "data-width": pixels } : {}),
  };
}

// Sized videos and videos inside rich tables are stored as HTML markers.
function renderHtmlVideos(html) {
  const fragment = parseFragment(html);
  function visit(node) {
    const attr = (name) => node.attrs?.find((item) => item.name === name)?.value;
    const marker = node.tagName === "p" && attr("data-youtube") !== undefined && node.childNodes.length === 1;
    const source = marker ? node.childNodes[0].value : node.tagName === "iframe" ? attr("src") : null;
    const video = source && youtubeVideo(source);
    if (video) {
      node.tagName = node.nodeName = "a";
      node.attrs = Object.entries(videoLink(video, attr(marker ? "data-width" : "width"))).map(([name, value]) => ({ name, value }));
      node.childNodes = [{ nodeName: "#text", value: "YouTube", parentNode: node }];
      return;
    }
    node.childNodes?.forEach(visit);
  }
  visit(fragment);
  return serialize(fragment);
}

// Match the original paragraph so explicit Markdown links and code stay as written.
export function markdownYoutube() {
  return (tree, file) => {
    const source = String(file);
    function visit(node) {
      if (node.type === "paragraph" && node.children.length === 1 && node.position) {
        const video = youtubeVideo(source.slice(node.position.start.offset, node.position.end.offset).trim());
        if (video) {
          node.data = { hName: "a", hProperties: videoLink(video), hChildren: [{ type: "text", value: "YouTube" }] };
          return;
        }
      }
      if (node.type === "html" && /<p\s[^>]*\bdata-youtube[=\s>]|<iframe\b/i.test(node.value)) node.value = renderHtmlVideos(node.value);
      node.children?.forEach(visit);
    }
    visit(tree);
  };
}
