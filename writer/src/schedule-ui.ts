import { element } from "./workspace-ui";
import type { PublicationSchedule } from "./model";

export function scheduleControls() {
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
    element("schedule-fields").hidden = !toggle.checked;
    time.disabled = !toggle.checked;
    submit.textContent = toggle.checked ? "예약하기" : "발행하기";
    validateTime();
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
    return "발행 예약 · " + new Date(schedule.due).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });
  }
  function showSchedule(schedule?: PublicationSchedule) {
    element("schedule-status").hidden = !schedule;
    if (!schedule) return;
    const detail = schedule.state === "pending" ? ` (${zone}) · 수정하려면 예약을 취소하세요.` : schedule.error;
    element("schedule-message").textContent = [scheduleLabel(schedule), detail].filter(Boolean).join(" ");
    element("cancel-schedule").hidden = schedule.state !== "pending";
  }

  return { chosenTime, resetScheduleOptions, scheduleLabel, showSchedule };
}
