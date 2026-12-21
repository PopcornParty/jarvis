CREATE TABLE IF NOT EXISTS agent_settings (
 github_login TEXT NOT NULL,
 device_id TEXT NOT NULL,
 enabled_roles TEXT NOT NULL,
 updated_at INTEGER NOT NULL,
 PRIMARY KEY(github_login,device_id)
);
CREATE TABLE IF NOT EXISTS agent_progress (
 request_id TEXT PRIMARY KEY,
 github_login TEXT NOT NULL,
 device_id TEXT NOT NULL,
 payload TEXT NOT NULL,
 updated_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS agent_progress_owner_idx
ON agent_progress(github_login,device_id,expires_at);
