import { element } from "./workspace-ui";
import type { PublicationSchedule, SchedulePreview } from "./model";

export function scheduleControls(loadPreview: () => Promise<SchedulePreview>) {
  const target = element("schedule-target");
  let preview: SchedulePreview | undefined;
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
  async function renderOptions() {
    const revision = ++request;
    preview = undefined;
    element("schedule-fields").hidden = !toggle.checked;
    time.disabled = !toggle.checked;
    if (!toggle.disabled) element("publish-heading").textContent = toggle.checked ? "발행을 예약할까요?" : "이 글을 발행할까요?";
    submit.textContent = toggle.checked ? "예약하기" : "발행하기";
    validateTime();
    if (!toggle.checked) {
      if (!toggle.disabled) submit.disabled = false;
      return;
    }
    submit.disabled = true;
    target.textContent = "저장된 번역본을 확인하고 있습니다…";
    try {
      const plan = await loadPreview();
      if (revision !== request) return;
      preview = plan;
      const peer = plan.peer;
      if (peer) {
        const status = { draft: "비공개 초안", revision: "미발행 수정본", unpublished: "발행 취소한 글" }[peer.status];
        const stamp = peer.updated ? new Date(peer.updated).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" }) : "저장소 원본";
        target.textContent = `${peer.language === "ko" ? "한국어" : "영어"} · ${peer.title}\n${status} · ${stamp}\n두 글은 같은 시각에 발행되며 예약 취소도 함께 적용됩니다.`;
        element("publish-heading").textContent = "두 글을 함께 예약할까요?";
        submit.textContent = "두 글 예약하기";
      } else
        target.textContent = plan.alreadyPublished
          ? "번역본은 이미 발행되어 있습니다. 이 글만 예약합니다."
          : "함께 예약할 번역본이 없어 이 글만 예약합니다.";
      submit.disabled = false;
    } catch (error) {
      if (revision === request) target.textContent = error instanceof Error ? error.message : "번역본을 확인할 수 없습니다.";
    }
  }
  function resetScheduleOptions(available: boolean) {
    toggle.checked = false;
    toggle.disabled = !available;
    element("schedule-options").hidden = !available;
    element("schedule-zone").textContent = zone;
    time.min = localMinute(new Date(Date.now() + 60_000));
    time.value = localMinute(new Date(Date.now() + 3600_000));
    renderOptions();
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

  return { schedulePlan: () => preview, chosenTime, resetScheduleOptions, scheduleLabel, showSchedule };
}
