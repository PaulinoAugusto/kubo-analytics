import {
  useEffect,
  useState,
} from 'react';

import type {
  AutoUpdateStatus,
} from '../shared/autoUpdate';

const PROJECT_ID =
  1;

function AutoUpdatePanel() {
  const [
    status,
    setStatus,
  ] = useState<AutoUpdateStatus | null>(null);
  const [
    updateUrl,
    setUpdateUrl,
  ] = useState('');
  const [
    message,
    setMessage,
  ] = useState<string | null>(null);
  const [
    isChecking,
    setIsChecking,
  ] = useState(false);

  async function loadStatus() {
    const response =
      await window.kuboAPI
        .getAutoUpdateStatus({
          projectId:
            PROJECT_ID,
        });

    setStatus(response.status);
    setMessage(response.error ?? null);
  }

  useEffect(
    () => {
      void loadStatus();
    },
    [],
  );

  async function checkUpdate() {
    setIsChecking(true);
    setMessage(null);

    const response =
      await window.kuboAPI
        .checkForUpdate({
          projectId:
            PROJECT_ID,
          updateUrl:
            updateUrl || null,
        });

    setStatus(response.status);
    setMessage(
      response.error ??
      response.status?.error ??
      'Verificacao registrada.',
    );
    setIsChecking(false);
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-eyebrow">
            Atualizacao
          </span>

          <h2>
            Atualizacao automatica
          </h2>
        </div>

        <span className="status-badge">
          {status?.state ?? 'unavailable'}
        </span>
      </div>

      {message && (
        <div className="alert-card">
          {message}
        </div>
      )}

      <div className="controls-grid">
        <label>
          URL HTTPS de atualizacao
          <input
            value={updateUrl}
            placeholder="https://..."
            onChange={(event) =>
              setUpdateUrl(event.target.value)
            }
          />
        </label>
      </div>

      <div className="steps-list">
        <div className="step-item">
          <span className="step-number">
            APP
          </span>

          <span className="step-information">
            <strong>
              Versao instalada
            </strong>

            <span>
              {status?.installedVersion ?? 'indisponivel'}
            </span>
          </span>
        </div>

        <div className="step-item">
          <span className="step-number">
            CFG
          </span>

          <span className="step-information">
            <strong>
              Configuracao
            </strong>

            <span>
              {status?.enabled
                ? `Habilitada no canal ${status.channel}`
                : 'Desabilitada por padrao'}
            </span>
          </span>
        </div>
      </div>

      <div className="panel-actions">
        <button
          className="primary-button"
          type="button"
          disabled={isChecking}
          onClick={() => {
            void checkUpdate();
          }}
        >
          {isChecking
            ? 'Verificando...'
            : 'Verificar manualmente'}
        </button>
      </div>
    </section>
  );
}

export default AutoUpdatePanel;
