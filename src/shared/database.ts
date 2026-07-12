export interface DatabaseProjectSummary {
  id: number;
  name: string;
  marketplace: string | null;
}

export interface DatabaseTableHealth {
  name: string;
  exists: boolean;
  rowCount: number;
}

export interface DatabaseHealthReport {
  filePath: string;
  schemaVersion: number;
  projectCount: number;
  defaultProject: DatabaseProjectSummary | null;
  tables: DatabaseTableHealth[];
}

export interface DatabaseHealthResponse {
  report: DatabaseHealthReport | null;
  error?: string;
}