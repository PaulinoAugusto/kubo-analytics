import {
  app,
} from 'electron';
import os from 'node:os';

import packageJson from '../../package.json';
import type {
  AboutInfo,
  GetAboutInfoResponse,
} from '../shared/about';
import {
  getDatabaseFilePath,
  getDatabaseHealthReport,
} from './database';

function getErrorMessage(
  error:
    unknown,
): string {
  return error instanceof Error
    ? error.message
    : String(error);
}

function createDiagnostic(
  info:
    AboutInfo,
): string {
  return JSON.stringify(
    {
      app:
        info.productName,
      version:
        info.version,
      build:
        info.build,
      schemaVersion:
        info.schemaVersion,
      electron:
        info.electronVersion,
      node:
        info.nodeVersion,
      chrome:
        info.chromeVersion,
      platform:
        info.platform,
      arch:
        info.arch,
      dataDirectory:
        info.dataDirectory,
    },
    null,
    2,
  );
}

export function getAboutInfo():
GetAboutInfoResponse {
  try {
    const health =
      getDatabaseHealthReport();
    const info:
    AboutInfo = {
      name:
        packageJson.name,
      productName:
        packageJson.productName,
      version:
        app.getVersion(),
      build:
        process.env.KUBO_BUILD_ID ?? 'local',
      databasePath:
        getDatabaseFilePath(),
      schemaVersion:
        health.schemaVersion,
      electronVersion:
        process.versions.electron,
      nodeVersion:
        process.versions.node,
      chromeVersion:
        process.versions.chrome,
      platform:
        `${os.type()} ${os.release()}`,
      arch:
        os.arch(),
      dataDirectory:
        app.getPath('userData'),
      license:
        packageJson.license,
    };

    return {
      info,
      diagnostic:
        createDiagnostic(info),
    };
  } catch (error) {
    return {
      info:
        null,
      diagnostic:
        null,
      error:
        `Nao foi possivel consultar informacoes do aplicativo. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}
