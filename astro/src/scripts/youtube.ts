import { pixelWidth, youtubeFrameAttributes, youtubeVideo } from "../../../shared/youtube.mjs";

const korean = document.documentElement.lang === "ko";
for (const link of document.querySelectorAll<HTMLAnchorElement>("a.youtube-preview")) {
  const video = youtubeVideo(link.href);
  if (!video) continue;

  const wrapper = document.createElement("div");
  wrapper.className = "youtube-media";
  const width = pixelWidth(link.dataset.width);
  if (width) wrapper.style.width = `${width}px`;

  const play = document.createElement("button");
  play.type = "button";
  play.className = "youtube-play";
  play.textContent = korean ? "영상 재생" : "Play video";
  const note = document.createElement("small");
  note.textContent = korean ? "재생하면 YouTube에 연결됩니다." : "Playing connects you to YouTube.";
  play.append(note);
  play.addEventListener("click", () => {
    const frame = document.createElement("iframe");
    const attributes = youtubeFrameAttributes(video, width);
    const url = new URL(video.src);
    url.searchParams.set("autoplay", "1");
    attributes.src = url.href;
    attributes.allow = "autoplay; " + attributes.allow;
    attributes.loading = "eager";
    for (const [key, value] of Object.entries(attributes)) frame.setAttribute(key, value);
    play.replaceWith(frame);
    frame.focus({ preventScroll: true });
  });

  link.textContent = korean ? "YouTube에서 열기 ↗" : "Open on YouTube ↗";
  link.replaceWith(wrapper);
  wrapper.append(play, link);
}
