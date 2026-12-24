import { documentCollection, HttpError, validateDocument, type PublicationSchedule } from "./model";

interface Job extends PublicationSchedule {
  draft_id: string;
  version: number;
  credential: string;
}

export const scheduleJoin = "LEFT JOIN publication_schedule s ON s.draft_id = drafts.id AND s.version = drafts.version";
export const scheduleColumns = "s.due, s.state, s.error";
// Check inside the write statement as well as on the initial read, in case another tab just queued the draft.
export const unscheduled = "NOT EXISTS (SELECT 1 FROM publication_schedule WHERE draft_id = drafts.id AND state <> 'failed')";

export function scheduleInfo(row: Partial<PublicationSchedule>): PublicationSchedule | undefined {
  if (row.due && row.state) return { due: row.due, state: row.state, error: row.error || undefined };
}

type Cipher = (value: string, secret: string) => Promise<string>;
function jobSecret(env: Env, id: string, version: number, due: number, document: string) {
  return JSON.stringify(["writer-schedule", env.SESSION_SECRET, env.OWNER_ID, env.GITHUB_REPOSITORY, env.GITHUB_BRANCH, id, version, due, document]);
}

export async function enqueue(env: Env, row: { id: string; document: string; version: number }, due: number, token: string, seal: Cipher) {
  const doc = validateDocument(JSON.parse(row.document), true);
  if (documentCollection(doc) !== "blog") throw new HttpError(422, "블로그 글만 예약할 수 있습니다.");
  if (!Number.isSafeInteger(due) || !Number.isFinite(new Date(due).getTime()) || due <= Date.now())
    throw new HttpError(422, "지금보다 늦은 발행 시각을 선택해 주세요.");
  const credential = await seal(token, jobSecret(env, row.id, row.version, due, row.document));
  const result = await env.DB.prepare(
    `INSERT INTO publication_schedule (draft_id,version,due,state,credential)
      SELECT id, version, ?, 'pending', ? FROM drafts WHERE id = ? AND version = ? AND deleted_at IS NULL AND publishing <= ?
      ON CONFLICT(draft_id) DO UPDATE SET version=excluded.version, due=excluded.due, state='pending', credential=excluded.credential, started=NULL, error=NULL
      WHERE publication_schedule.state='failed' RETURNING draft_id`
  )
    .bind(due, credential, row.id, row.version, Date.now())
    .first();
  if (!result) throw new HttpError(409, "변경되었거나 이미 예약된 글입니다. 다시 열어 주세요.");
}

export async function cancelSchedule(env: Env, id: string, version: number, due: number) {
  const result = await env.DB.prepare(
    "DELETE FROM publication_schedule WHERE draft_id=? AND version=? AND due=? AND state='pending' RETURNING draft_id"
  )
    .bind(id, version, due)
    .first();
  if (!result) throw new HttpError(409, "예약이 변경되었거나 이미 발행 중입니다. 글을 다시 열어 주세요.");
}

export async function runScheduled(env: Env, unseal: Cipher, publish: (id: string, version: number, token: string) => Promise<unknown>) {
  // Never replay an interrupted GitHub write. It may have committed before the Worker stopped.
  await env.DB.prepare("UPDATE publication_schedule SET state='failed', credential=NULL, error=? WHERE state='running' AND started < ?")
    .bind("발행 확인 중 연결이 끊겼습니다. 발행됨 목록을 확인해 주세요.", Date.now() - 15 * 60_000)
    .run();
  for (let i = 0; i < 3; i++) {
    const now = Date.now();
    const job = await env.DB.prepare(
      `UPDATE publication_schedule SET state='running', started=? WHERE draft_id=(
         SELECT draft_id FROM publication_schedule WHERE state='pending' AND due<=? ORDER BY due, draft_id LIMIT 1
       ) AND NOT EXISTS (SELECT 1 FROM publication_schedule WHERE state='running') RETURNING *`
    )
      .bind(now, now)
      .first<Job>();
    if (!job) return;
    try {
      const row = await env.DB.prepare("SELECT document FROM drafts WHERE id=? AND version=? AND deleted_at IS NULL")
        .bind(job.draft_id, job.version)
        .first<{ document: string }>();
      if (!row) throw new HttpError(409, "예약한 초안이 변경되었습니다.");
      const token = await unseal(job.credential, jobSecret(env, job.draft_id, job.version, job.due, row.document));
      await publish(job.draft_id, job.version, token);
      await env.DB.prepare("DELETE FROM publication_schedule WHERE draft_id=? AND state='running' AND started=?").bind(job.draft_id, now).run();
    } catch (error) {
      const message =
        error instanceof HttpError && [409, 422].includes(error.status) ? error.message : "로그인과 발행 내역을 확인하고 다시 예약해 주세요.";
      await env.DB.prepare(
        "UPDATE publication_schedule SET state='failed', credential=NULL, error=? WHERE draft_id=? AND state='running' AND started=?"
      )
        .bind(message, job.draft_id, now)
        .run();
    }
  }
}
