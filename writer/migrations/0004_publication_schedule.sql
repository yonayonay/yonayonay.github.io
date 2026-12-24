CREATE TABLE publication_schedule (
  draft_id TEXT PRIMARY KEY REFERENCES drafts(id),
  version INTEGER NOT NULL,
  due INTEGER NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('pending', 'running', 'failed')),
  credential TEXT,
  started INTEGER,
  error TEXT
);
CREATE INDEX schedule_due ON publication_schedule(state, due);
