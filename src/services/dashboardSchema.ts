import type {
  DatabaseSync,
} from 'node:sqlite';

export function ensureDashboardSchema(
  database:
    DatabaseSync,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS dashboard_alert_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      alert_id TEXT NOT NULL,
      status TEXT NOT NULL
        CHECK (status IN ('open', 'reviewed')),
      note TEXT,
      reviewed_at TEXT,
      updated_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE,

      UNIQUE (project_id, alert_id)
    );

    CREATE TABLE IF NOT EXISTS dashboard_alert_review_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      alert_id TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_dashboard_alert_reviews_project
      ON dashboard_alert_reviews (project_id, status);

    CREATE INDEX IF NOT EXISTS idx_dashboard_alert_review_history_project
      ON dashboard_alert_review_history (project_id, alert_id, created_at);
  `);
}
