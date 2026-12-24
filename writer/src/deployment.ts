import { element } from "./workspace-ui";

type Deployment = { commit: string; workflowUrl: string; path?: string; started: number };
type Progress = { state: "queued" | "building" | "publishing" | "live" | "failed" | "superseded"; run?: string; reason?: string; runId?: number };
const key = "writer.deployment";
const labels = {
  queued: "배포 대기 중",
  building: "사이트 검사·빌드 중",
  publishing: "GitHub Pages 반영 중",
  live: "사이트 반영 완료",
  failed: "배포 실패",
  superseded: "이후 변경이 배포됨",
};
export function deploymentTracker(api: <T>(path: string, init?: RequestInit) => Promise<T>) {
  let active: Deployment | null = null;
  let timer: ReturnType<typeof setTimeout>;
  const panel = element("deployment");
  const run = element<HTMLAnchorElement>("deployment-run");
  const open = element<HTMLAnchorElement>("deployment-open");
  const retry = element<HTMLButtonElement>("deployment-retry");
  let failedRun: number | undefined;
  const check = element<HTMLButtonElement>("deployment-check");
  const message = element("deployment-message");
  function close() {
    clearTimeout(timer);
    active = null;
    panel.hidden = true;
    sessionStorage.removeItem(key);
  }
  async function update() {
    const item = active;
    if (!item) return;
    clearTimeout(timer);
    check.disabled = true;
    retry.hidden = true;
    try {
      const result = await api<Progress>("/api/deployment/" + item.commit);
      if (active !== item) return;
      message.textContent = labels[result.state] + (result.reason ? " · " + result.reason : "");
      if (result.run) run.href = result.run;
      if (result.state === "live" || result.state === "superseded") {
        open.hidden = false;
        check.hidden = true;
        sessionStorage.removeItem(key);
        return;
      }
      if (result.state === "failed") {
        run.textContent = "오류 확인";
        failedRun = result.runId;
        retry.hidden = !failedRun;
        return;
      }
      run.textContent = "배포 기록";
      if (Date.now() - item.started < 15 * 60_000) timer = setTimeout(() => void update(), 15000);
      else message.textContent += " · 다시 확인을 눌러 주세요.";
    } catch {
      if (active === item) message.textContent = "상태를 가져오지 못했습니다. 배포 기록을 확인하거나 다시 시도하세요.";
    } finally {
      if (active === item) check.disabled = false;
    }
  }
  function track(item: Deployment) {
    if (!/^[a-f0-9]{40}$/.test(item.commit) || !item.workflowUrl.startsWith("https://github.com/")) return;
    active = item;
    try {
      sessionStorage.setItem(key, JSON.stringify(item));
    } catch {
      /* Continue tracking in memory if tab storage is full. */
    }
    retry.hidden = true;
    panel.hidden = false;
    check.hidden = false;
    open.hidden = true;
    run.textContent = "배포 기록";
    run.href = item.workflowUrl;
    const destination = new URL(item.path || "/", "https://yonayonay.github.io");
    open.href = destination.origin === "https://yonayonay.github.io" ? destination.href : "https://yonayonay.github.io/";
    open.textContent = item.path ? "발행된 페이지 보기" : "사이트 보기";
    message.textContent = labels.queued;
    void update();
  }
  element("deployment-close").onclick = close;
  retry.onclick = async () => {
    const item = active;
    if (!item || !failedRun || !window.confirm("최근 저장한 버전의 실패한 배포 작업을 다시 실행할까요?")) return;
    retry.hidden = true;
    check.disabled = true;
    try {
      await api("/api/deployment/" + item.commit, { method: "POST", body: JSON.stringify({ runId: failedRun }) });
      if (active !== item) return;
      item.started = Date.now();
      message.textContent = "배포 재시도 중";
      timer = setTimeout(() => void update(), 10000);
    } catch (error) {
      if (active === item) message.textContent = error instanceof Error ? error.message : "배포 기록에서 다시 시도해 주세요.";
    } finally {
      if (active === item) check.disabled = false;
    }
  };
  check.onclick = () => void update();
  return {
    start(result: { commit?: string; workflowUrl: string }, path?: string) {
      if (result.commit) track({ commit: result.commit, workflowUrl: result.workflowUrl, path, started: Date.now() });
    },
    resume() {
      const stored = sessionStorage.getItem(key);
      if (stored)
        try {
          track(JSON.parse(stored));
        } catch {
          close();
        }
    },
    close,
  };
}
