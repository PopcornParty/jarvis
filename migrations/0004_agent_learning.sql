CREATE TABLE IF NOT EXISTS agent_feedback (
 id TEXT PRIMARY KEY,
 github_login TEXT NOT NULL,
 device_id TEXT NOT NULL,
 rating TEXT NOT NULL CHECK(rating IN ('helpful','needs_work')),
 comment TEXT NOT NULL DEFAULT '',
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS agent_feedback_device_idx
ON agent_feedback(github_login,device_id,created_at);

CREATE TABLE IF NOT EXISTS agent_lessons (
 id TEXT PRIMARY KEY,
 github_login TEXT NOT NULL,
 device_id TEXT NOT NULL,
 lesson TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS agent_lessons_device_idx
ON agent_lessons(github_login,device_id,created_at);
