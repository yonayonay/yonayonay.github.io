import { documentCollection, HttpError, validateDocument, type PublicationSchedule } from "./model";

export interface ScheduleRow {
  id: string;
  document: string;
  version: number;
}
interface Job extends PublicationSchedule {
  draft_id: string;
  version: number;
  credential: string | null;
  group_id: string | null;
}

export const scheduleJoin = "LEFT JOIN publication_schedule s ON s.draft_id = drafts.id AND s.version = drafts.version";
export const scheduleColumns = "s.due, s.state, s.error, s.group_id IS NOT NULL AS paired";
export const unscheduled = "NOT EXISTS (SELECT 1 FROM publication_schedule WHERE draft_id = drafts.id AND state <> 'failed')";
export function scheduleInfo(row: Partial<PublicationSchedule>): PublicationSchedule | undefined {
  if (row.due && row.state) return { due: row.due, state: row.state, error: row.error || undefined, paired: row.paired ? true : undefined };
}

type Cipher = (value: string, secret: string) => Promise<string>;
function jobSecret(env: Env, row: ScheduleRow, due: number, group: string | null, peer?: ScheduleRow) {
  // Retain the original binding for single jobs, including those already in the queue.
  const parts = [
    "writer-schedule",
    env.SESSION_SECRET,
    env.OWNER_ID,
    env.GITHUB_REPOSITORY,
    env.GITHUB_BRANCH,
    row.id,
    row.version,
    due,
    row.document,
  ];
  if (group && peer) parts.push(group, peer.id, peer.version, peer.document);
  return JSON.stringify(parts);
}

export function validateDue(due: number) {
  if (!Number.isSafeInteger(due) || !Number.isFinite(new Date(due).getTime()) || due <= Date.now())
    throw new HttpError(422, "지금보다 늦은 발행 시각을 선택해 주세요.");
}

export async function enqueue(env: Env, row: ScheduleRow, due: number, token: string, seal: Cipher, peer?: ScheduleRow) {
  const members = peer ? [row, peer] : [row];
  for (const member of members) {
    const doc = validateDocument(JSON.parse(member.document), true);
    if (documentCollection(doc) !== "blog") throw new HttpError(422, "블로그 글만 예약할 수 있습니다.");
  }
  validateDue(due);
  const group = peer ? crypto.randomUUID() : null;
  const credential = await seal(token, jobSecret(env, row, due, group, peer));
  // One INSERT reserves all confirmed versions or none. Only the initiating row holds a credential.
  const match = members.map(() => "(id=? AND version=?)").join(" OR ");
  const result = await env.DB.prepare(
    `WITH eligible AS MATERIALIZED (
       SELECT id,version FROM drafts WHERE (${match}) AND deleted_at IS NULL AND publishing<=? AND ${unscheduled}
     )
     INSERT INTO publication_schedule (draft_id,version,due,state,credential,group_id)
     SELECT id,version,?,'pending',CASE WHEN id=? THEN ? END,? FROM eligible WHERE (SELECT COUNT(*) FROM eligible)=?
     ON CONFLICT(draft_id) DO UPDATE SET version=excluded.version, due=excluded.due, state='pending', credential=excluded.credential,
       group_id=excluded.group_id, started=NULL, error=NULL WHERE publication_schedule.state='failed' RETURNING draft_id`
  )
    .bind(...members.flatMap((m) => [m.id, m.version]), Date.now(), due, row.id, credential, group, members.length)
    .all();
  if (result.results.length !== members.length) throw new HttpError(409, "변경되었거나 이미 예약된 글입니다. 다시 열어 주세요.");
}

export async function cancelSchedule(env: Env, id: string, version: number, due: number) {
  const result = await env.DB.prepare(
    `DELETE FROM publication_schedule WHERE state='pending' AND COALESCE(group_id,draft_id)=(
      SELECT COALESCE(group_id,draft_id) FROM publication_schedule WHERE draft_id=? AND version=? AND due=? AND state='pending'
    ) RETURNING draft_id`
  )
    .bind(id, version, due)
    .first();
  if (!result) throw new HttpError(409, "예약이 변경되었거나 이미 발행 중입니다. 글을 다시 열어 주세요.");
}

async function snapshot(env: Env, job: Job) {
  const row = await env.DB.prepare("SELECT id,version,document FROM drafts WHERE id=? AND version=? AND deleted_at IS NULL")
    .bind(job.draft_id, job.version)
    .first<ScheduleRow>();
  if (!row) throw new HttpError(409, "예약한 초안이 변경되었습니다.");
  return row;
}

export async function runScheduled(env: Env, unseal: Cipher, publish: (row: ScheduleRow, token: string, peer?: ScheduleRow) => Promise<unknown>) {
  // Never replay an interrupted GitHub write. It may have committed before the Worker stopped.
  await env.DB.prepare("UPDATE publication_schedule SET state='failed', credential=NULL, error=? WHERE state='running' AND started < ?")
    .bind("발행 확인 중 연결이 끊겼습니다. 발행됨 목록을 확인해 주세요.", Date.now() - 15 * 60_000)
    .run();
  for (let i = 0; i < 3; i++) {
    const now = Date.now();
    const { results: jobs } = await env.DB.prepare(
      `UPDATE publication_schedule SET state='running', started=? WHERE state='pending' AND COALESCE(group_id,draft_id)=(
         SELECT COALESCE(group_id,draft_id) FROM publication_schedule WHERE state='pending' AND due<=? ORDER BY due, draft_id LIMIT 1
       ) AND NOT EXISTS (SELECT 1 FROM publication_schedule WHERE state='running') RETURNING *`
    )
      .bind(now, now)
      .all<Job>();
    if (!jobs.length) return;
    const group = jobs[0].group_id ?? jobs[0].draft_id;
    try {
      const job = jobs.find((j) => j.credential);
      if (!job?.credential || jobs.length !== (job.group_id ? 2 : 1) || jobs.some((j) => j.due !== job.due))
        throw new HttpError(409, "예약된 글 구성을 확인해 주세요.");
      const other = jobs.find((j) => j !== job);
      const row = await snapshot(env, job);
      const peer = other ? await snapshot(env, other) : undefined;
      const token = await unseal(job.credential, jobSecret(env, row, job.due, job.group_id, peer));
      await publish(row, token, peer);
      await env.DB.prepare("DELETE FROM publication_schedule WHERE COALESCE(group_id,draft_id)=? AND state='running' AND started=?")
        .bind(group, now)
        .run();
    } catch (error) {
      const message =
        error instanceof HttpError && [409, 422].includes(error.status) ? error.message : "로그인과 발행 내역을 확인하고 다시 예약해 주세요.";
      await env.DB.prepare(
        "UPDATE publication_schedule SET state='failed', credential=NULL, error=? WHERE COALESCE(group_id,draft_id)=? AND state='running' AND started=?"
      )
        .bind(message, group, now)
        .run();
    }
  }
}
