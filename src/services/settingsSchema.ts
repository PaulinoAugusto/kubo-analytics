import type {
  DatabaseSync,
} from 'node:sqlite';

export function ensureSettingsSchema(
  database:
    DatabaseSync,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS operational_settings (
      project_id INTEGER PRIMARY KEY,
      version INTEGER NOT NULL,
      settings_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS operational_settings_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      changed_keys_json TEXT NOT NULL,
      created_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_operational_settings_audit_project
      ON operational_settings_audit_logs (project_id, created_at);
  `);
}
