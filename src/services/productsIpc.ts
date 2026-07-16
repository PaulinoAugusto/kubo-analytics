import {
  ipcMain,
} from 'electron';

import {
  PRODUCTS_IPC_CHANNELS,
} from '../shared/productsApi';

import {
  changeProductStatus,
  createProduct,
  getProductDetails,
  listProductLinkIssues,
  listProductMappings,
  listProducts,
  updateProduct,
  upsertProductMapping,
} from './productsQueries';

export function registerProductsIpcHandlers():
void {
  Object
    .values(
      PRODUCTS_IPC_CHANNELS,
    )
    .forEach(
      (channel) => {
        ipcMain.removeHandler(
          channel,
        );
      },
    );

  ipcMain.handle(
    PRODUCTS_IPC_CHANNELS
      .listProducts,
    (
      _event,
      request,
    ) =>
      listProducts(
        request,
      ),
  );

  ipcMain.handle(
    PRODUCTS_IPC_CHANNELS
      .getProductDetails,
    (
      _event,
      request,
    ) =>
      getProductDetails(
        request,
      ),
  );

  ipcMain.handle(
    PRODUCTS_IPC_CHANNELS
      .createProduct,
    (
      _event,
      request,
    ) =>
      createProduct(
        request,
      ),
  );

  ipcMain.handle(
    PRODUCTS_IPC_CHANNELS
      .updateProduct,
    (
      _event,
      request,
    ) =>
      updateProduct(
        request,
      ),
  );

  ipcMain.handle(
    PRODUCTS_IPC_CHANNELS
      .changeProductStatus,
    (
      _event,
      request,
    ) =>
      changeProductStatus(
        request,
      ),
  );

  ipcMain.handle(
    PRODUCTS_IPC_CHANNELS
      .upsertProductMapping,
    (
      _event,
      request,
    ) =>
      upsertProductMapping(
        request,
      ),
  );

  ipcMain.handle(
    PRODUCTS_IPC_CHANNELS
      .listProductMappings,
    (
      _event,
      request,
    ) =>
      listProductMappings(
        request,
      ),
  );

  ipcMain.handle(
    PRODUCTS_IPC_CHANNELS
      .listProductLinkIssues,
    (
      _event,
      request,
    ) =>
      listProductLinkIssues(
        request,
      ),
  );
}
