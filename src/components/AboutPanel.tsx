import {
  useEffect,
  useState,
} from 'react';

import type {
  AboutInfo,
} from '../shared/about';

function AboutPanel() {
  const [
    info,
    setInfo,
  ] = useState<AboutInfo | null>(null);
  const [
    diagnostic,
    setDiagnostic,
  ] = useState<string | null>(null);
  const [
    message,
    setMessage,
  ] = useState<string | null>(null);

  async function loadInfo() {
    const response =
      await window.kuboAPI
        .getAboutInfo();

    setInfo(response.info);
    setDiagnostic(response.diagnostic);
    setMessage(response.error ?? null);
  }

  useEffect(
    () => {
      void loadInfo();
    },
    [],
  );

  async function copyDiagnostic() {
    if (!diagnostic) {
      return;
    }

    await navigator.clipboard.writeText(
      diagnostic,
    );
    setMessage(
      'Diagnostico copiado.',
    );
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-eyebrow">
            Sobre
          </span>

          <h2>
            Kubo Analytics
          </h2>
        </div>
      </div>

      {message && (
        <div className="alert-card">
          {message}
        </div>
      )}

      <div className="steps-list">
        <div className="step-item">
          <span className="step-number">
            APP
          </span>

          <span className="step-information">
            <strong>
              Versao
            </strong>

            <span>
              {info?.version ?? 'indisponivel'} - build {info?.build ?? 'local'}
            </span>
          </span>
        </div>

        <div className="step-item">
          <span className="step-number">
            DB
          </span>

          <span className="step-information">
            <strong>
              Banco
            </strong>

            <span>
              Schema {info?.schemaVersion ?? 0}
            </span>

            <span>
              {info?.databasePath ?? 'indisponivel'}
            </span>
          </span>
        </div>

        <div className="step-item">
          <span className="step-number">
            SYS
          </span>

          <span className="step-information">
            <strong>
              Ambiente
            </strong>

            <span>
              Electron {info?.electronVersion ?? '-'} - {info?.platform ?? '-'}
            </span>
          </span>
        </div>
      </div>

      <div className="panel-actions">
        <button
          className="secondary-button"
          type="button"
          disabled={!diagnostic}
          onClick={() => {
            void copyDiagnostic();
          }}
        >
          Copiar diagnostico
        </button>
      </div>
    </section>
  );
}

export default AboutPanel;
