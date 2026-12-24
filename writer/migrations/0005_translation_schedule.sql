ALTER TABLE publication_schedule ADD COLUMN group_id TEXT;
CREATE INDEX schedule_group ON publication_schedule(group_id);
