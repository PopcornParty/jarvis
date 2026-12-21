-- Persistent JARVIS master-prompt evolution and auditable self-training history.
CREATE TABLE IF NOT EXISTS jarvis_master_profiles (
 github_login TEXT NOT NULL,
 device_id TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 1,
 prompt_text TEXT NOT NULL,
 strengths_json TEXT NOT NULL DEFAULT '[]',
 weaknesses_json TEXT NOT NULL DEFAULT '[]',
 updated_at INTEGER NOT NULL,
 PRIMARY KEY(github_login,device_id)
);
CREATE TABLE IF NOT EXISTS jarvis_self_training_runs (
 id TEXT PRIMARY KEY,
 github_login TEXT NOT NULL,
 device_id TEXT NOT NULL,
 status TEXT NOT NULL,
 summary TEXT NOT NULL DEFAULT '',
 strengths_json TEXT NOT NULL DEFAULT '[]',
 weaknesses_json TEXT NOT NULL DEFAULT '[]',
 bugs_json TEXT NOT NULL DEFAULT '[]',
 improvements_json TEXT NOT NULL DEFAULT '[]',
 agents_json TEXT NOT NULL DEFAULT '[]',
 models_json TEXT NOT NULL DEFAULT '{}',
 sources_json TEXT NOT NULL DEFAULT '[]',
 agents_trained INTEGER NOT NULL DEFAULT 0,
 agents_failed INTEGER NOT NULL DEFAULT 0,
 sources_found INTEGER NOT NULL DEFAULT 0,
 quality_score REAL,
 prompt_version INTEGER,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS jarvis_self_training_owner_idx
ON jarvis_self_training_runs(github_login,device_id,created_at DESC);

-- Retire the old manually entered lesson store; automatic specialist learning uses agent_specialists.lessons_json.
DELETE FROM agent_lessons;
