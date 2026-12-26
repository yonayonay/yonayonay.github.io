const list = document.querySelector<HTMLElement>(".post-outline-desktop ul");
const body = document.querySelector<HTMLElement>(".post-body");

if (list && body) {
  const sections = [...list.querySelectorAll("a")].flatMap((link) => {
    const heading = document.getElementById(link.getAttribute("href")?.slice(1) ?? "");
    return heading && body.contains(heading) ? [{ heading, link }] : [];
  });
  let current: HTMLAnchorElement | undefined;
  let frame = 0;

  // Scroll only the outline, leaving the reader's position and keyboard focus alone.
  const revealCurrent = () => {
    if (!current || !list.clientHeight) return;
    const top = current.offsetTop;
    const height = current.offsetHeight;
    if (top < list.scrollTop || top + height > list.scrollTop + list.clientHeight) {
      list.scrollTop = top - (list.clientHeight - height) / 2;
    }
  };

  const update = () => {
    frame = 0;
    if (!list.clientHeight || !sections.length) return;

    // A heading reached via a fragment link sits at its scroll margin below the sticky header.
    const margin = parseFloat(getComputedStyle(sections[0].heading).scrollMarginTop);
    // Short final sections can reach the end of the page before their heading reaches the reading line.
    const atBottom = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
    const readingLine = atBottom ? innerHeight : Math.max(margin + 1, Math.min(innerHeight * 0.2, 160));
    let next: HTMLAnchorElement | undefined;
    for (const { heading, link } of sections) {
      if (heading.getBoundingClientRect().top > readingLine) break;
      next = link;
    }
    if (next === current) return;
    current?.removeAttribute("aria-current");
    current = next;
    current?.setAttribute("aria-current", "location");
    revealCurrent();
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  window.addEventListener("pageshow", schedule);
  new ResizeObserver(schedule).observe(body);
  new ResizeObserver(revealCurrent).observe(list);
  schedule();
}
