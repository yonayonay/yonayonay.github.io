import { pixelWidth, youtubeFrameAttributes, youtubeVideo } from "../../../shared/youtube.mjs";

const korean = document.documentElement.lang === "ko";
for (const link of document.querySelectorAll<HTMLAnchorElement>("a.youtube-preview")) {
  const video = youtubeVideo(link.href);
  if (!video) continue;

  const wrapper = document.createElement("div");
  wrapper.className = "youtube-media";
  const width = pixelWidth(link.dataset.width);
  if (width) wrapper.style.width = `${width}px`;

  const frame = document.createElement("iframe");
  for (const [key, value] of Object.entries(youtubeFrameAttributes(video, width))) frame.setAttribute(key, value);

  link.textContent = korean ? "YouTube에서 열기 ↗" : "Open on YouTube ↗";
  link.replaceWith(wrapper);
  wrapper.append(frame, link);
}
