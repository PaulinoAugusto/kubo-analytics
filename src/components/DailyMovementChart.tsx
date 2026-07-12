import {
  useEffect,
  useMemo,
  useState,
} from 'react';

import type {
  OverviewDailyMovement,
} from '../shared/dashboard';

interface DailyMovementChartProps {
  movements:
    OverviewDailyMovement[];
}

const currencyFormatter =
  new Intl.NumberFormat(
    'pt-BR',
    {
      style: 'currency',
      currency: 'BRL',
    },
  );

const compactCurrencyFormatter =
  new Intl.NumberFormat(
    'pt-BR',
    {
      style: 'currency',
      currency: 'BRL',
      notation: 'compact',
      maximumFractionDigits: 1,
    },
  );

const dateFormatter =
  new Intl.DateTimeFormat(
    'pt-BR',
    {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    },
  );

const compactDateFormatter =
  new Intl.DateTimeFormat(
    'pt-BR',
    {
      day: '2-digit',
      month: '2-digit',
    },
  );

function createLocalDate(
  value: string,
): Date | null {
  const match =
    value
      .slice(0, 10)
      .match(
        /^(\d{4})-(\d{2})-(\d{2})$/,
      );

  if (!match) {
    return null;
  }

  const date =
    new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
    );

  return Number.isNaN(
    date.getTime(),
  )
    ? null
    : date;
}

function formatDate(
  value: string,
  compact = false,
): string {
  const date =
    createLocalDate(value);

  if (!date) {
    return value;
  }

  return compact
    ? compactDateFormatter.format(
        date,
      )
    : dateFormatter.format(
        date,
      );
}

function formatCurrency(
  value: number | null,
): string {
  if (value === null) {
    return 'Não disponível';
  }

  return currencyFormatter.format(
    value,
  );
}

function formatCompactCurrency(
  value: number,
): string {
  return compactCurrencyFormatter.format(
    value,
  );
}

function createPoints(
  movements:
    OverviewDailyMovement[],
  valueSelector:
    (
      movement:
        OverviewDailyMovement,
    ) => number,
  width: number,
  height: number,
  leftPadding: number,
  rightPadding: number,
  topPadding: number,
  bottomPadding: number,
  maximumValue: number,
): string {
  const availableWidth =
    width -
    leftPadding -
    rightPadding;

  const availableHeight =
    height -
    topPadding -
    bottomPadding;

  const divisor =
    Math.max(
      movements.length - 1,
      1,
    );

  return movements
    .map(
      (
        movement,
        index,
      ) => {
        const x =
          leftPadding +
          (
            index /
            divisor
          ) *
          availableWidth;

        const normalizedValue =
          maximumValue > 0
            ? Math.abs(
                valueSelector(
                  movement,
                ),
              ) /
              maximumValue
            : 0;

        const y =
          topPadding +
          availableHeight -
          normalizedValue *
            availableHeight;

        return `${x},${y}`;
      },
    )
    .join(' ');
}

function DailyMovementChart({
  movements,
}: DailyMovementChartProps) {
  const chartWidth = 920;
  const chartHeight = 300;
  const leftPadding = 70;
  const rightPadding = 24;
  const topPadding = 24;
  const bottomPadding = 48;

  const sortedMovements =
    useMemo(
      () =>
        [...movements].sort(
          (
            firstMovement,
            secondMovement,
          ) =>
            firstMovement.date.localeCompare(
              secondMovement.date,
            ),
        ),
      [
        movements,
      ],
    );

  const [
    selectedDate,
    setSelectedDate,
  ] = useState<string | null>(
    null,
  );

  useEffect(
    () => {
      if (
        sortedMovements.length ===
        0
      ) {
        setSelectedDate(null);
        return;
      }

      const dateStillExists =
        selectedDate !== null &&
        sortedMovements.some(
          (movement) =>
            movement.date ===
            selectedDate,
        );

      if (!dateStillExists) {
        setSelectedDate(
          sortedMovements[
            sortedMovements.length -
              1
          ].date,
        );
      }
    },
    [
      selectedDate,
      sortedMovements,
    ],
  );

  const selectedMovement =
    useMemo(
      () =>
        sortedMovements.find(
          (movement) =>
            movement.date ===
            selectedDate,
        ) ??
        sortedMovements[
          sortedMovements.length -
            1
        ] ??
        null,
      [
        selectedDate,
        sortedMovements,
      ],
    );

  const maximumValue =
    useMemo(
      () =>
        Math.max(
          1,
          ...sortedMovements.flatMap(
            (movement) => [
              Math.abs(
                movement.inflow,
              ),
              Math.abs(
                movement.outflow,
              ),
            ],
          ),
        ),
      [
        sortedMovements,
      ],
    );

  const inflowPoints =
    useMemo(
      () =>
        createPoints(
          sortedMovements,
          (movement) =>
            movement.inflow,
          chartWidth,
          chartHeight,
          leftPadding,
          rightPadding,
          topPadding,
          bottomPadding,
          maximumValue,
        ),
      [
        maximumValue,
        sortedMovements,
      ],
    );

  const outflowPoints =
    useMemo(
      () =>
        createPoints(
          sortedMovements,
          (movement) =>
            movement.outflow,
          chartWidth,
          chartHeight,
          leftPadding,
          rightPadding,
          topPadding,
          bottomPadding,
          maximumValue,
        ),
      [
        maximumValue,
        sortedMovements,
      ],
    );

  if (
    sortedMovements.length ===
    0
  ) {
    return (
      <div className="empty-chart">
        <div className="placeholder-icon">
          GR
        </div>

        <strong>
          Nenhuma movimentação diária
        </strong>

        <p>
          Os dados aparecerão quando
          houver transações armazenadas.
        </p>
      </div>
    );
  }

  const availableWidth =
    chartWidth -
    leftPadding -
    rightPadding;

  const availableHeight =
    chartHeight -
    topPadding -
    bottomPadding;

  const horizontalDivisor =
    Math.max(
      sortedMovements.length - 1,
      1,
    );

  const labelInterval =
    Math.max(
      1,
      Math.ceil(
        sortedMovements.length /
          7,
      ),
    );

  return (
    <div>
      <div
        aria-label="Legenda do gráfico"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '16px',
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: '18px',
              height: '3px',
              borderRadius: '999px',
              background: '#00aeef',
            }}
          />

          Entradas
        </span>

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: '18px',
              height: '3px',
              borderRadius: '999px',
              background: '#f59e0b',
            }}
          />

          Saídas
        </span>
      </div>

      <div
        style={{
          width: '100%',
          overflowX: 'auto',
        }}
      >
        <svg
          aria-label="Gráfico de entradas e saídas por dia"
          role="img"
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          style={{
            display: 'block',
            width: '100%',
            minWidth: '720px',
            height: 'auto',
          }}
        >
          {[0, 0.25, 0.5, 0.75, 1].map(
            (ratio) => {
              const y =
                topPadding +
                availableHeight -
                ratio *
                  availableHeight;

              return (
                <g key={ratio}>
                  <line
                    x1={leftPadding}
                    x2={
                      chartWidth -
                      rightPadding
                    }
                    y1={y}
                    y2={y}
                    stroke="rgba(255, 255, 255, 0.09)"
                    strokeWidth="1"
                  />

                  <text
                    x={
                      leftPadding -
                      12
                    }
                    y={y + 4}
                    fill="rgba(255, 255, 255, 0.58)"
                    fontSize="12"
                    textAnchor="end"
                  >
                    {formatCompactCurrency(
                      maximumValue *
                        ratio,
                    )}
                  </text>
                </g>
              );
            },
          )}

          <polyline
            points={inflowPoints}
            fill="none"
            stroke="#00aeef"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="4"
          />

          <polyline
            points={outflowPoints}
            fill="none"
            stroke="#f59e0b"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="4"
          />

          {sortedMovements.map(
            (
              movement,
              index,
            ) => {
              const x =
                leftPadding +
                (
                  index /
                  horizontalDivisor
                ) *
                  availableWidth;

              const inflowY =
                topPadding +
                availableHeight -
                (
                  Math.abs(
                    movement.inflow,
                  ) /
                  maximumValue
                ) *
                  availableHeight;

              const outflowY =
                topPadding +
                availableHeight -
                (
                  Math.abs(
                    movement.outflow,
                  ) /
                  maximumValue
                ) *
                  availableHeight;

              const isSelected =
                movement.date ===
                selectedMovement?.date;

              const shouldShowLabel =
                index === 0 ||
                index ===
                  sortedMovements.length -
                    1 ||
                index %
                  labelInterval ===
                  0;

              const selectionWidth =
                availableWidth /
                Math.max(
                  sortedMovements.length,
                  1,
                );

              return (
                <g
                  key={movement.date}
                  role="button"
                  tabIndex={0}
                  aria-label={
                    `${formatDate(movement.date)}. ` +
                    `Entradas ${formatCurrency(movement.inflow)}. ` +
                    `Saídas ${formatCurrency(movement.outflow)}.`
                  }
                  onClick={() =>
                    setSelectedDate(
                      movement.date,
                    )
                  }
                  onKeyDown={(
                    event,
                  ) => {
                    if (
                      event.key ===
                        'Enter' ||
                      event.key === ' '
                    ) {
                      event.preventDefault();

                      setSelectedDate(
                        movement.date,
                      );
                    }
                  }}
                  style={{
                    cursor: 'pointer',
                    outline: 'none',
                  }}
                >
                  <rect
                    x={
                      x -
                      selectionWidth /
                        2
                    }
                    y={topPadding}
                    width={
                      selectionWidth
                    }
                    height={
                      availableHeight
                    }
                    fill="transparent"
                  />

                  {isSelected && (
                    <line
                      x1={x}
                      x2={x}
                      y1={topPadding}
                      y2={
                        chartHeight -
                        bottomPadding
                      }
                      stroke="rgba(255, 255, 255, 0.32)"
                      strokeDasharray="5 5"
                      strokeWidth="1"
                    />
                  )}

                  <circle
                    cx={x}
                    cy={inflowY}
                    r={
                      isSelected
                        ? 7
                        : 4
                    }
                    fill="#00aeef"
                    stroke="#071018"
                    strokeWidth="3"
                  />

                  <circle
                    cx={x}
                    cy={outflowY}
                    r={
                      isSelected
                        ? 7
                        : 4
                    }
                    fill="#f59e0b"
                    stroke="#071018"
                    strokeWidth="3"
                  />

                  {shouldShowLabel && (
                    <text
                      x={x}
                      y={
                        chartHeight -
                        18
                      }
                      fill="rgba(255, 255, 255, 0.62)"
                      fontSize="12"
                      textAnchor="middle"
                    >
                      {formatDate(
                        movement.date,
                        true,
                      )}
                    </text>
                  )}
                </g>
              );
            },
          )}
        </svg>
      </div>

      {selectedMovement && (
        <div
          className="step-item"
          style={{
            marginTop: '16px',
          }}
        >
          <span className="step-number">
            {formatDate(
              selectedMovement.date,
              true,
            )}
          </span>

          <span className="step-information">
            <strong>
              {formatDate(
                selectedMovement.date,
              )}
            </strong>

            <span>
              {selectedMovement.transactionCount.toLocaleString(
                'pt-BR',
              )}{' '}
              transação(ões)
            </span>

            <span>
              Entradas:{' '}
              {formatCurrency(
                selectedMovement.inflow,
              )}
              {' · '}
              Saídas:{' '}
              {formatCurrency(
                selectedMovement.outflow,
              )}
            </span>

            <span>
              Movimento líquido:{' '}
              {formatCurrency(
                selectedMovement.netMovement,
              )}
              {' · '}
              Saldo:{' '}
              {formatCurrency(
                selectedMovement.endingBalance,
              )}
            </span>
          </span>

          <span className="step-arrow">
            {selectedMovement.netMovement >=
            0
              ? '↑'
              : '↓'}
          </span>
        </div>
      )}
    </div>
  );
}

export default DailyMovementChart;
