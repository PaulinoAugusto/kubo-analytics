import {
  FormEvent,
  useEffect,
  useState,
} from 'react';

import type {
  BlingDiagnostic,
  BlingIntegrationConfig,
  BlingIntegrationEnvironment,
  BlingSourceAuthority,
} from '../shared/bling';

const PROJECT_ID = 1;

function BlingIntegrationPanel() {
  const [
    config,
    setConfig,
  ] = useState<BlingIntegrationConfig | null>(null);
  const [
    diagnostic,
    setDiagnostic,
  ] = useState<BlingDiagnostic | null>(null);
  const [
    enabled,
    setEnabled,
  ] = useState(false);
  const [
    environment,
    setEnvironment,
  ] = useState<BlingIntegrationEnvironment>('sandbox');
  const [
    accountId,
    setAccountId,
  ] = useState('');
  const [
    dryRun,
    setDryRun,
  ] = useState(true);
  const [
    stockAuthority,
    setStockAuthority,
  ] = useState<BlingSourceAuthority>('kubo');
  const [
    productsAuthority,
    setProductsAuthority,
  ] = useState<BlingSourceAuthority>('kubo');
  const [
    costsAuthority,
    setCostsAuthority,
  ] = useState<BlingSourceAuthority>('kubo');
  const [
    ordersAuthority,
    setOrdersAuthority,
  ] = useState<BlingSourceAuthority>('kubo');
  const [
    message,
    setMessage,
  ] = useState<string | null>(null);

  async function load() {
    const [
      configResponse,
      diagnosticResponse,
    ] = await Promise.all([
      window.kuboAPI.getBlingConfig({
        projectId:
          PROJECT_ID,
      }),
      window.kuboAPI.getBlingDiagnostic({
        projectId:
          PROJECT_ID,
      }),
    ]);

    if (configResponse.config) {
      setConfig(configResponse.config);
      setEnabled(configResponse.config.enabled);
      setEnvironment(configResponse.config.environment);
      setAccountId(configResponse.config.accountId ?? '');
      setDryRun(configResponse.config.dryRun);
      setStockAuthority(configResponse.config.stockAuthority);
      setProductsAuthority(configResponse.config.productsAuthority);
      setCostsAuthority(configResponse.config.costsAuthority);
      setOrdersAuthority(configResponse.config.ordersAuthority);
    }

    setDiagnostic(diagnosticResponse.diagnostic);
    setMessage(configResponse.error ?? diagnosticResponse.error ?? null);
  }

  useEffect(
    () => {
      void load();
    },
    [],
  );

  async function save(
    event:
      FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    const response =
      await window.kuboAPI.saveBlingConfig({
        projectId:
          PROJECT_ID,
        enabled,
        environment,
        accountId:
          accountId || null,
        stockAuthority,
        productsAuthority,
        costsAuthority,
        ordersAuthority,
        dryRun,
      });

    setMessage(
      response.error ??
      'Configuracao Bling salva.',
    );
    await load();
  }

  async function simulateQueue() {
    const enqueue =
      await window.kuboAPI.enqueueBlingSync({
        projectId:
          PROJECT_ID,
        entity:
          'products',
        action:
          'manual-dry-run',
        idempotencyKey:
          `bling:manual-dry-run:${new Date().toISOString().slice(0, 10)}`,
        dryRun:
          true,
      });

    if (enqueue.error) {
      setMessage(enqueue.error);
      return;
    }

    const run =
      await window.kuboAPI.runBlingQueue({
        projectId:
          PROJECT_ID,
        limit:
          5,
      });

    setMessage(
      run.error ??
      `Dry-run processado: ${run.completed} concluido(s), ${run.failed} falha(s).`,
    );
    await load();
  }

  function renderAuthoritySelect(
    label:
      string,
    value:
      BlingSourceAuthority,
    onChange:
      (value: BlingSourceAuthority) => void,
  ) {
    return (
      <label>
        {label}
        <select
          value={value}
          onChange={(event) =>
            onChange(
              event.target.value as BlingSourceAuthority,
            )
          }
        >
          <option value="kubo">Kubo</option>
          <option value="bling">Bling</option>
          <option value="manual">Manual</option>
        </select>
      </label>
    );
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-eyebrow">
            Integracao
          </span>
          <h2>
            Bling
          </h2>
        </div>
        <span className="status-badge">
          {config?.authenticationState ?? 'not_configured'}
        </span>
      </div>

      {message && (
        <div className="alert-card">
          {message}
        </div>
      )}

      <form onSubmit={save}>
        <div className="controls-grid">
          <label className="checkbox-line">
            <input
              checked={enabled}
              type="checkbox"
              onChange={(event) =>
                setEnabled(event.target.checked)
              }
            />
            Habilitar integracao
          </label>
          <label>
            Ambiente
            <select
              value={environment}
              onChange={(event) =>
                setEnvironment(
                  event.target.value as BlingIntegrationEnvironment,
                )
              }
            >
              <option value="sandbox">Sandbox</option>
              <option value="production">Producao</option>
            </select>
          </label>
          <label>
            Conta
            <input
              value={accountId}
              onChange={(event) =>
                setAccountId(event.target.value)
              }
              placeholder="Identificador da conta"
            />
          </label>
          <label className="checkbox-line">
            <input
              checked={dryRun}
              type="checkbox"
              onChange={(event) =>
                setDryRun(event.target.checked)
              }
            />
            Dry-run
          </label>
          {renderAuthoritySelect('Produtos', productsAuthority, setProductsAuthority)}
          {renderAuthoritySelect('Estoque', stockAuthority, setStockAuthority)}
          {renderAuthoritySelect('Custos', costsAuthority, setCostsAuthority)}
          {renderAuthoritySelect('Pedidos', ordersAuthority, setOrdersAuthority)}
        </div>

        <div className="panel-actions">
          <button
            className="primary-button"
            type="submit"
          >
            Salvar configuracao
          </button>
          <button
            className="secondary-button"
            type="button"
            onClick={() =>
              void simulateQueue()
            }
          >
            Simular dry-run
          </button>
        </div>
      </form>

      <div className="steps-list">
        {diagnostic?.warnings.map(
          (warning) => (
            <div
              className="step-item"
              key={warning}
            >
              <span className="step-number">
                !
              </span>
              <span className="step-information">
                <strong>
                  Diagnostico
                </strong>
                <span>
                  {warning}
                </span>
              </span>
            </div>
          ),
        )}
      </div>
    </section>
  );
}

export default BlingIntegrationPanel;
