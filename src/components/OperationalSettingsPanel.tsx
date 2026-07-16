import {
  FormEvent,
  useEffect,
  useState,
} from 'react';

import type {
  AppLogLevel,
  AppMarketplace,
  AppUpdateChannel,
  OperationalSettings,
} from '../shared/settings';

const PROJECT_ID =
  1;

function OperationalSettingsPanel() {
  const [
    settings,
    setSettings,
  ] = useState<OperationalSettings | null>(null);
  const [
    message,
    setMessage,
  ] = useState<string | null>(null);
  const [
    isSaving,
    setIsSaving,
  ] = useState(false);
  const [
    isRestoring,
    setIsRestoring,
  ] = useState(false);

  async function loadSettings() {
    const response =
      await window.kuboAPI
        .getOperationalSettings({
          projectId:
            PROJECT_ID,
        });

    setSettings(response.settings);
    setMessage(response.error ?? null);
  }

  useEffect(
    () => {
      void loadSettings();
    },
    [],
  );

  function updateSetting<
    Key extends keyof OperationalSettings
  >(
    key:
      Key,
    value:
      OperationalSettings[Key],
  ) {
    setSettings(
      (current) =>
        current
          ? {
              ...current,
              [key]:
                value,
            }
          : current,
    );
  }

  async function save(
    event:
      FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!settings) {
      return;
    }

    setIsSaving(true);

    const response =
      await window.kuboAPI
        .saveOperationalSettings({
          projectId:
            PROJECT_ID,
          patch: {
            lowMarginThreshold:
              settings.lowMarginThreshold,
            criticalMarginThreshold:
              settings.criticalMarginThreshold,
            lowCoverageDays:
              settings.lowCoverageDays,
            excessiveCoverageDays:
              settings.excessiveCoverageDays,
            defaultSafetyStock:
              settings.defaultSafetyStock,
            salesAveragePeriodDays:
              settings.salesAveragePeriodDays,
            allowNegativeStock:
              settings.allowNegativeStock,
            backupRetentionCount:
              settings.backupRetentionCount,
            defaultExportFolder:
              settings.defaultExportFolder,
            defaultMarketplace:
              settings.defaultMarketplace,
            autoUpdateEnabled:
              settings.autoUpdateEnabled,
            updateChannel:
              settings.updateChannel,
            logLevel:
              settings.logLevel,
            localDiagnosticsEnabled:
              settings.localDiagnosticsEnabled,
          },
        });

    setSettings(response.settings);
    setMessage(
      response.error ??
      (
        response.restartRequired
          ? 'Configuracoes salvas. Reinicio recomendado para aplicar tudo.'
          : 'Configuracoes salvas.'
      ),
    );
    setIsSaving(false);
  }

  async function restoreDefaults() {
    if (
      !window.confirm(
        'Restaurar as configuracoes operacionais padrao?',
      )
    ) {
      return;
    }

    setIsRestoring(true);

    try {
      const response =
        await window.kuboAPI
          .restoreOperationalSettings({
            projectId:
              PROJECT_ID,
          });

      setSettings(response.settings);
      setMessage(
        response.error ??
        'Padroes restaurados. Reinicio recomendado.',
      );
    } finally {
      setIsRestoring(false);
    }
  }

  if (!settings) {
    return (
      <section className="panel">
        <div className="empty-chart">
          <strong>
            Carregando configuracoes
          </strong>
        </div>
      </section>
    );
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-eyebrow">
            Preferencias
          </span>

          <h2>
            Configuracoes operacionais
          </h2>
        </div>
      </div>

      {message && (
        <div
          aria-live="polite"
          className="alert-card"
          role="status"
        >
          {message}
        </div>
      )}

      <form onSubmit={save}>
        <div className="controls-grid">
          <label>
            Margem baixa
            <input
              type="number"
              disabled={isSaving || isRestoring}
              step="0.01"
              min="-1"
              max="1"
              value={settings.lowMarginThreshold}
              onChange={(event) =>
                updateSetting(
                  'lowMarginThreshold',
                  Number(event.target.value),
                )
              }
            />
          </label>

          <label>
            Cobertura baixa
            <input
              type="number"
              disabled={isSaving || isRestoring}
              min="0"
              value={settings.lowCoverageDays}
              onChange={(event) =>
                updateSetting(
                  'lowCoverageDays',
                  Number(event.target.value),
                )
              }
            />
          </label>

          <label>
            Cobertura excessiva
            <input
              type="number"
              disabled={isSaving || isRestoring}
              min="1"
              value={settings.excessiveCoverageDays}
              onChange={(event) =>
                updateSetting(
                  'excessiveCoverageDays',
                  Number(event.target.value),
                )
              }
            />
          </label>

          <label>
            Media de vendas
            <input
              type="number"
              disabled={isSaving || isRestoring}
              min="1"
              value={settings.salesAveragePeriodDays}
              onChange={(event) =>
                updateSetting(
                  'salesAveragePeriodDays',
                  Number(event.target.value),
                )
              }
            />
          </label>

          <label>
            Backups mantidos
            <input
              type="number"
              disabled={isSaving || isRestoring}
              min="1"
              value={settings.backupRetentionCount}
              onChange={(event) =>
                updateSetting(
                  'backupRetentionCount',
                  Number(event.target.value),
                )
              }
            />
          </label>

          <label>
            Marketplace padrao
            <select
              disabled={isSaving || isRestoring}
              value={settings.defaultMarketplace}
              onChange={(event) =>
                updateSetting(
                  'defaultMarketplace',
                  event.target.value as AppMarketplace,
                )
              }
            >
              <option value="shopee">
                Shopee
              </option>
              <option value="tiktok">
                TikTok
              </option>
              <option value="consolidated">
                Consolidado
              </option>
            </select>
          </label>

          <label>
            Canal de atualizacao
            <select
              disabled={isSaving || isRestoring}
              value={settings.updateChannel}
              onChange={(event) =>
                updateSetting(
                  'updateChannel',
                  event.target.value as AppUpdateChannel,
                )
              }
            >
              <option value="stable">
                Estavel
              </option>
              <option value="beta">
                Beta
              </option>
            </select>
          </label>

          <label>
            Nivel de logs
            <select
              disabled={isSaving || isRestoring}
              value={settings.logLevel}
              onChange={(event) =>
                updateSetting(
                  'logLevel',
                  event.target.value as AppLogLevel,
                )
              }
            >
              <option value="error">
                Erro
              </option>
              <option value="warn">
                Aviso
              </option>
              <option value="info">
                Info
              </option>
              <option value="debug">
                Debug
              </option>
            </select>
          </label>

          <label className="checkbox-line">
            <input
              type="checkbox"
              disabled={isSaving || isRestoring}
              checked={settings.allowNegativeStock}
              onChange={(event) =>
                updateSetting(
                  'allowNegativeStock',
                  event.target.checked,
                )
              }
            />
            Permitir estoque negativo
          </label>

          <label className="checkbox-line">
            <input
              type="checkbox"
              disabled={isSaving || isRestoring}
              checked={settings.autoUpdateEnabled}
              onChange={(event) =>
                updateSetting(
                  'autoUpdateEnabled',
                  event.target.checked,
                )
              }
            />
            Atualizacao automatica
          </label>

          <label className="checkbox-line">
            <input
              type="checkbox"
              disabled={isSaving || isRestoring}
              checked={settings.localDiagnosticsEnabled}
              onChange={(event) =>
                updateSetting(
                  'localDiagnosticsEnabled',
                  event.target.checked,
                )
              }
            />
            Diagnostico local
          </label>
        </div>

        <div className="panel-actions">
          <button
            className="primary-button"
            type="submit"
            disabled={isSaving || isRestoring}
          >
            {isSaving
              ? 'Salvando...'
              : 'Salvar configuracoes'}
          </button>

          <button
            className="secondary-button"
            disabled={isSaving || isRestoring}
            type="button"
            onClick={() => {
              void restoreDefaults();
            }}
          >
            {isRestoring
              ? 'Restaurando...'
              : 'Restaurar padroes'}
          </button>
        </div>
      </form>
    </section>
  );
}

export default OperationalSettingsPanel;
