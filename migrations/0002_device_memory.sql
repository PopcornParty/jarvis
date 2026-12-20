-- Device-specific memory partitioning. Existing memories are assigned to a legacy bucket and are not exposed to any newly registered device.
ALTER TABLE memories ADD COLUMN device_id TEXT NOT NULL DEFAULT 'legacy';
CREATE INDEX IF NOT EXISTS memories_device_idx ON memories(github_login, device_id, created_at);
