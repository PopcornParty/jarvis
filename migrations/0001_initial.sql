CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, access_token TEXT NOT NULL, github_login TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS memories (id TEXT PRIMARY KEY, github_login TEXT NOT NULL, content TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS memories_user_idx ON memories(github_login, created_at);