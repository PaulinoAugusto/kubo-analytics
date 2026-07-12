import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
} from 'electron';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import started from 'electron-squirrel-startup';

import {
  IPC_CHANNELS,
  SelectImportFilesResult,
  SelectedImportFile,
} from './shared/imports';

if (started) {
  app.quit();
}

async function selectImportFiles(): Promise<SelectImportFilesResult> {
  try {
    const dialogResult = await dialog.showOpenDialog({
      title: 'Selecionar relatórios para importação',
      buttonLabel: 'Selecionar arquivos',
      properties: [
        'openFile',
        'multiSelections',
      ],
      filters: [
        {
          name: 'Planilhas e relatórios',
          extensions: [
            'xlsx',
            'xls',
            'csv',
          ],
        },
        {
          name: 'Todos os arquivos',
          extensions: ['*'],
        },
      ],
    });

    if (dialogResult.canceled) {
      return {
        canceled: true,
        files: [],
      };
    }

    const files: SelectedImportFile[] = await Promise.all(
      dialogResult.filePaths.map(async (filePath) => {
        const fileInformation = await stat(filePath);

        return {
          name: path.basename(filePath),
          path: filePath,
          extension: path
            .extname(filePath)
            .replace('.', '')
            .toLowerCase(),
          size: fileInformation.size,
        };
      }),
    );

    return {
      canceled: false,
      files,
    };
  } catch (error) {
    console.error(
      'Erro ao selecionar os arquivos de importação:',
      error,
    );

    return {
      canceled: false,
      files: [],
      error:
        'Não foi possível selecionar os arquivos. Tente novamente.',
    };
  }
}

function registerIpcHandlers() {
  ipcMain.handle(
    IPC_CHANNELS.selectImportFiles,
    selectImportFiles,
  );
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1050,
    minHeight: 700,
    autoHideMenuBar: true,
    backgroundColor: '#070a0f',
    title: 'Kubo Analytics',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(
      MAIN_WINDOW_VITE_DEV_SERVER_URL,
    );
  } else {
    void mainWindow.loadFile(
      path.join(
        __dirname,
        `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`,
      ),
    );
  }
}

registerIpcHandlers();

void app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});