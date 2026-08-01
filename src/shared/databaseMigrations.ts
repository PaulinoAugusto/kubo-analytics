export interface DatabaseSchemaVersionResponse {
  schemaVersion: number | null;
  currentApplicationSchemaVersion: number;
  error?: string;
}
