export type BlingIntegrationEnvironment =
  | 'sandbox'
  | 'production';

export type BlingAuthenticationState =
  | 'not_configured'
  | 'pending'
  | 'authenticated'
  | 'expired'
  | 'error';

export type BlingSourceAuthority =
  | 'kubo'
  | 'bling'
  | 'manual';

export type BlingSyncEntity =
  | 'products'
  | 'stock'
  | 'orders'
  | 'costs'
  | 'suppliers'
  | 'documents';

export type BlingQueueStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface BlingIntegrationConfig {
  projectId:
    number;
  enabled:
    boolean;
  environment:
    BlingIntegrationEnvironment;
  accountId:
    string | null;
  authenticationState:
    BlingAuthenticationState;
  lastSyncAt:
    string | null;
  stockAuthority:
    BlingSourceAuthority;
  productsAuthority:
    BlingSourceAuthority;
  costsAuthority:
    BlingSourceAuthority;
  ordersAuthority:
    BlingSourceAuthority;
  dryRun:
    boolean;
  updatedAt:
    string;
}

export interface BlingQueueItem {
  id:
    number;
  projectId:
    number;
  entity:
    BlingSyncEntity;
  action:
    string;
  idempotencyKey:
    string;
  status:
    BlingQueueStatus;
  attempts:
    number;
  maxAttempts:
    number;
  dryRun:
    boolean;
  lastError:
    string | null;
  createdAt:
    string;
  updatedAt:
    string;
}

export interface BlingDiagnostic {
  enabled:
    boolean;
  environment:
    BlingIntegrationEnvironment;
  authenticationState:
    BlingAuthenticationState;
  accountConfigured:
    boolean;
  dryRun:
    boolean;
  pendingQueueItems:
    number;
  failedQueueItems:
    number;
  lastSyncAt:
    string | null;
  warnings:
    string[];
}

export interface GetBlingConfigRequest {
  projectId:
    number;
}

export interface GetBlingConfigResponse {
  config:
    BlingIntegrationConfig | null;
  error?:
    string;
}

export interface SaveBlingConfigRequest {
  projectId:
    number;
  enabled:
    boolean;
  environment:
    BlingIntegrationEnvironment;
  accountId?:
    string | null;
  stockAuthority:
    BlingSourceAuthority;
  productsAuthority:
    BlingSourceAuthority;
  costsAuthority:
    BlingSourceAuthority;
  ordersAuthority:
    BlingSourceAuthority;
  dryRun:
    boolean;
}

export interface SaveBlingConfigResponse {
  config:
    BlingIntegrationConfig | null;
  error?:
    string;
}

export interface EnqueueBlingSyncRequest {
  projectId:
    number;
  entity:
    BlingSyncEntity;
  action:
    string;
  idempotencyKey:
    string;
  dryRun?:
    boolean;
}

export interface EnqueueBlingSyncResponse {
  item:
    BlingQueueItem | null;
  duplicate:
    boolean;
  error?:
    string;
}

export interface RunBlingQueueRequest {
  projectId:
    number;
  limit?:
    number;
}

export interface RunBlingQueueResponse {
  processed:
    number;
  completed:
    number;
  failed:
    number;
  items:
    BlingQueueItem[];
  error?:
    string;
}

export interface GetBlingDiagnosticRequest {
  projectId:
    number;
}

export interface GetBlingDiagnosticResponse {
  diagnostic:
    BlingDiagnostic | null;
  error?:
    string;
}
