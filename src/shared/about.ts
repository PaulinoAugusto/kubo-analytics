export interface AboutInfo {
  name:
    string;
  productName:
    string;
  version:
    string;
  build:
    string;
  databasePath:
    string;
  schemaVersion:
    number;
  electronVersion:
    string;
  nodeVersion:
    string;
  chromeVersion:
    string;
  platform:
    string;
  arch:
    string;
  dataDirectory:
    string;
  license:
    string;
}

export interface GetAboutInfoResponse {
  info:
    AboutInfo | null;
  diagnostic:
    string | null;
  error?:
    string;
}
