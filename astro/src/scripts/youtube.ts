import { pixelWidth, youtubeFrameAttributes, youtubeVideo } from "../../../shared/youtube.mjs";

const korean = document.documentElement.lang === "ko";

function formatTimestamp(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}` : `${minutes}:${pad(seconds % 60)}`;
}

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
  const actions = document.createElement("div");
  actions.className = "youtube-actions";
  const url = new URL(video.src);
  const start = Number(url.searchParams.get("start"));
  if (start > 0) {
    // Keep the original timestamp on the direct link even if seeking fails inside the embed.
    const time = formatTimestamp(start);
    link.textContent = korean ? `YouTube에서 ${time}부터 보기 ↗` : `Watch on YouTube at ${time} ↗`;
    url.searchParams.delete("start");
    const restart = document.createElement("button");
    restart.type = "button";
    const beginning = korean ? "처음부터 보기" : "From beginning";
    const timestamp = korean ? "지정 시점부터" : `From ${time}`;
    restart.textContent = beginning;
    restart.addEventListener("click", () => {
      const fromStart = frame.src === video.src;
      frame.src = fromStart ? url.href : video.src;
      restart.textContent = fromStart ? timestamp : beginning;
    });
    actions.append(restart);
  }
  link.replaceWith(wrapper);
  actions.append(link);
  wrapper.append(frame, actions);
}
