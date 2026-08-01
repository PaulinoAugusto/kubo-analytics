import type {
  ImportReportType,
} from './imports';

export type ImportProblemLevel =
  | 'warning'
  | 'error';

export interface ImportProblem {
  reportType: ImportReportType;
  fileName: string | null;
  sheetName: string | null;
  rowNumber: number | null;
  columnName: string | null;
  receivedValue: string | null;
  code: string;
  level: ImportProblemLevel;
  technicalMessage: string;
  friendlyMessage: string;
  suggestion: string;
  occurredAt: string;
  context: Record<string, string | number | boolean | null>;
}

export interface ImportProblemSummary {
  validRows: number;
  rejectedRows: number;
  warningCount: number;
  errorCount: number;
  partialImport: boolean;
}

function sanitizeCsvValue(
  value:
    unknown,
): string {
  if (
    value === null ||
    value === undefined
  ) {
    return '';
  }

  return String(value)
    .replace(/\r?\n/g, ' ')
    .slice(0, 300);
}

function escapeCsvCell(
  value:
    unknown,
): string {
  const text =
    sanitizeCsvValue(
      value,
    );

  if (/[;"\r\n,]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

export function summarizeImportProblems({
  validRows,
  rejectedRows,
  problems,
}: {
  validRows:
    number;
  rejectedRows:
    number;
  problems:
    ImportProblem[];
}): ImportProblemSummary {
  const warningCount =
    problems.filter(
      (problem) =>
        problem.level === 'warning',
    ).length;

  const errorCount =
    problems.filter(
      (problem) =>
        problem.level === 'error',
    ).length;

  return {
    validRows,
    rejectedRows,
    warningCount,
    errorCount,
    partialImport:
      validRows > 0 &&
      rejectedRows > 0,
  };
}

export function exportImportProblemsToCsv(
  problems:
    ImportProblem[],
): string {
  const headers = [
    'tipo_relatorio',
    'arquivo',
    'planilha',
    'linha',
    'coluna',
    'valor_recebido',
    'codigo',
    'nivel',
    'mensagem_tecnica',
    'mensagem_usuario',
    'sugestao',
    'data',
    'contexto',
  ];

  const rows =
    problems.map(
      (problem) => [
        problem.reportType,
        problem.fileName,
        problem.sheetName,
        problem.rowNumber,
        problem.columnName,
        problem.receivedValue,
        problem.code,
        problem.level,
        problem.technicalMessage,
        problem.friendlyMessage,
        problem.suggestion,
        problem.occurredAt,
        JSON.stringify(
          problem.context,
        ),
      ],
    );

  return (
    '\uFEFF' +
    [
      headers,
      ...rows,
    ]
      .map(
        (row) =>
          row.map(
            escapeCsvCell,
          ).join(';'),
      )
      .join('\r\n')
  );
}

export function createImportProblemsCsvFileName(
  reportType:
    ImportReportType,
  now:
    Date = new Date(),
): string {
  const timestamp =
    now
      .toISOString()
      .replace(/[:.]/g, '-');

  return `kubo-problemas-importacao-${reportType}-${timestamp}.csv`;
}
