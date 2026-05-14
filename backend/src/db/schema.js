const schemaSql = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lists (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  visibility_type TEXT NOT NULL CHECK (visibility_type IN ('private', 'shared')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS list_members (
  list_id TEXT NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'collaborator')),
  granted_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (list_id, user_id)
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  list_id TEXT NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo',
  priority SMALLINT,
  position INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),
  due_date TIMESTAMPTZ,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 0),
  last_updated_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS change_logs (
  id TEXT PRIMARY KEY,
  list_id TEXT REFERENCES lists(id) ON DELETE SET NULL,
  actor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('list', 'task', 'membership')),
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  before_snapshot JSONB,
  after_snapshot JSONB,
  client_version INTEGER,
  server_version INTEGER,
  conflict_flag BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Idempotent migration: relax change_logs.list_id so list deletion tombstones survive cascade.
ALTER TABLE change_logs ALTER COLUMN list_id DROP NOT NULL;
ALTER TABLE change_logs DROP CONSTRAINT IF EXISTS change_logs_list_id_fkey;
ALTER TABLE change_logs
  ADD CONSTRAINT change_logs_list_id_fkey
  FOREIGN KEY (list_id) REFERENCES lists(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_lists_owner_updated ON lists (owner_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_tasks_list_position ON tasks (list_id, position);
CREATE INDEX IF NOT EXISTS idx_tasks_list_updated ON tasks (list_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_members_user ON list_members (user_id);
CREATE INDEX IF NOT EXISTS idx_history_list_time ON change_logs (list_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_history_entity ON change_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_history_actor ON change_logs (actor_user_id);
`;

export async function ensureSchema(pool) {
  await pool.query(schemaSql);
}
