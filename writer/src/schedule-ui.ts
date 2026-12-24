import { element } from "./workspace-ui";
import type { PublicationSchedule, PublicationPreview } from "./model";

export function publicationControls(loadPreview: (action: "publish" | "unpublish") => Promise<PublicationPreview>) {
  const target = element("schedule-target");
  let preview: PublicationPreview | undefined;
  let request = 0;
  const toggle = element<HTMLInputElement>("schedule-toggle");
  const time = element<HTMLInputElement>("schedule-time");
  const submit = element("publish-dialog").querySelector<HTMLButtonElement>('button[value="publish"]')!;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  function localMinute(date: Date) {
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
  function chosenTime() {
    return toggle.checked ? new Date(time.value).getTime() : null;
  }
  function validateTime() {
    const due = chosenTime();
    time.setCustomValidity(
      due !== null && (!Number.isFinite(due) || due <= Date.now() || localMinute(new Date(due)) !== time.value)
        ? "지금보다 늦은 유효한 시각을 선택해 주세요."
        : ""
    );
  }
  function renderOptions() {
    const scheduled = toggle.checked;
    element("schedule-fields").hidden = !scheduled;
    time.disabled = !scheduled;
    validateTime();
    submit.textContent = scheduled ? "예약하기" : "발행하기";
    if (toggle.disabled) return;
    const heading = element("publish-heading");
    heading.textContent = scheduled ? "발행을 예약할까요?" : "이 글을 발행할까요?";
    if (!preview) return;
    const peer = preview.peer;
    if (peer) {
      const status = { draft: "비공개 초안", revision: "미발행 수정본", unpublished: "발행 취소한 글", published: "발행됨" }[peer.status];
      const stamp = peer.updated
        ? new Date(peer.updated).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" }) + " 저장"
        : "저장소 원본";
      const detail = scheduled ? "두 글은 같은 시각에 발행되며 예약 취소도 함께 적용됩니다." : "이 번역본의 저장된 내용도 함께 공개됩니다.";
      target.textContent = `${peer.language === "ko" ? "한국어" : "영어"} · ${peer.title}\n${status} · ${stamp}\n${detail}`;
      heading.textContent = scheduled ? "두 글을 함께 예약할까요?" : "두 글을 함께 발행할까요?";
      submit.textContent = scheduled ? "두 글 예약하기" : "두 글 발행하기";
    } else {
      target.hidden = !scheduled && !preview.alreadyPublished;
      target.textContent = preview.alreadyPublished
        ? "번역본은 이미 공개되어 있어 본문은 그대로 유지됩니다."
        : "함께 예약할 번역본이 없어 이 글만 예약합니다.";
    }
  }
  async function resetScheduleOptions(available: boolean) {
    const revision = ++request;
    preview = undefined;
    toggle.checked = false;
    toggle.disabled = !available;
    element("schedule-options").hidden = !available;
    element("schedule-zone").textContent = zone;
    time.min = localMinute(new Date(Date.now() + 60_000));
    time.value = localMinute(new Date(Date.now() + 3600_000));
    target.hidden = !available;
    renderOptions();
    if (!available) return;
    submit.disabled = true;
    target.textContent = "저장된 번역본을 확인하고 있습니다…";
    try {
      const plan = await loadPreview("publish");
      if (revision !== request) return;
      preview = plan;
      renderOptions();
      submit.disabled = false;
    } catch (error) {
      if (revision === request) target.textContent = error instanceof Error ? error.message : "번역본을 확인할 수 없습니다.";
    }
  }

  let unpublishPreview: PublicationPreview | undefined;
  async function resetUnpublish(blog: boolean) {
    const revision = ++request;
    unpublishPreview = undefined;
    const heading = element("unpublish-heading");
    const summary = element("unpublish-target");
    const button = element<HTMLButtonElement>("confirm-unpublish");
    heading.textContent = blog ? "이 글의 발행을 취소할까요?" : "이 콘텐츠의 발행을 취소할까요?";
    button.textContent = "발행 취소";
    summary.hidden = !blog;
    button.disabled = blog;
    if (!blog) return;
    summary.textContent = "공개된 번역본을 확인하고 있습니다…";
    try {
      const plan = await loadPreview("unpublish");
      if (revision !== request) return;
      unpublishPreview = plan;
      summary.textContent = plan.publishedTitle ?? "";
      if (plan.peer) {
        const ko = plan.peer.language === "ko";
        heading.textContent = "두 글의 발행을 취소할까요?";
        summary.textContent = `한국어 · ${ko ? plan.peer.title : plan.publishedTitle}\n영어 · ${ko ? plan.publishedTitle : plan.peer.title}`;
        button.textContent = "두 글 발행 취소";
      }
      button.disabled = false;
    } catch (error) {
      if (revision === request) summary.textContent = error instanceof Error ? error.message : "번역본을 확인할 수 없습니다.";
    }
  }
  time.addEventListener("input", validateTime);
  toggle.addEventListener("change", renderOptions);
  function scheduleLabel(schedule: PublicationSchedule) {
    if (schedule.state === "failed") return "예약 발행 실패";
    if (schedule.state === "running") return "예약 발행 중";
    return (
      (schedule.paired ? "한·영 동시 발행 예약 · " : "발행 예약 · ") +
      new Date(schedule.due).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" })
    );
  }
  function showSchedule(schedule?: PublicationSchedule) {
    element("schedule-status").hidden = !schedule;
    if (!schedule) return;
    element("cancel-schedule").textContent = schedule.paired ? "두 글 예약 취소" : "예약 취소";
    const detail = schedule.state === "pending" ? ` (${zone}) · 수정하려면 예약을 취소하세요.` : schedule.error;
    element("schedule-message").textContent = [scheduleLabel(schedule), detail].filter(Boolean).join(" ");
    element("cancel-schedule").hidden = schedule.state !== "pending";
  }

  return {
    resetUnpublish,
    unpublishPlan: () => unpublishPreview,
    publishPlan: () => preview,
    chosenTime,
    resetScheduleOptions,
    scheduleLabel,
    showSchedule,
  };
}
