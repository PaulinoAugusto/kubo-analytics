import type {
  DatabaseSync,
} from 'node:sqlite';

export function ensureAutoUpdateSchema(
  database:
    DatabaseSync,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS auto_update_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      state TEXT NOT NULL,
      message TEXT,
      created_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_auto_update_history_project
      ON auto_update_history (project_id, created_at);
  `);
}
