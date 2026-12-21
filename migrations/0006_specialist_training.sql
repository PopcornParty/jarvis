CREATE TABLE IF NOT EXISTS agent_specialists (
 github_login TEXT NOT NULL,
 device_id TEXT NOT NULL,
 role TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 1,
 profile_json TEXT NOT NULL,
 lessons_json TEXT NOT NULL DEFAULT '[]',
 successful_runs INTEGER NOT NULL DEFAULT 0,
 average_score REAL NOT NULL DEFAULT 0,
 status TEXT NOT NULL DEFAULT 'provisional' CHECK(status IN ('provisional','certified')),
 updated_at INTEGER NOT NULL,
 PRIMARY KEY(github_login,device_id,role)
);
CREATE INDEX IF NOT EXISTS agent_specialists_owner_idx
ON agent_specialists(github_login,device_id,updated_at);
