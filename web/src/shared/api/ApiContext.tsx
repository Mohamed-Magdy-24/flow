import { createContext, useContext, type ReactNode } from 'react';
import { api, downloadFile, fetchBlobUrl, uploadFile } from './client';

export interface ApiServices {
  api: typeof api;
  uploadFile: typeof uploadFile;
  downloadFile: typeof downloadFile;
  fetchBlobUrl: typeof fetchBlobUrl;
}

export const defaultApiServices: ApiServices = {
  api,
  uploadFile,
  downloadFile,
  fetchBlobUrl,
};

const ApiContext = createContext<ApiServices>(defaultApiServices);

export function ApiProvider({
  children,
  services = defaultApiServices,
}: {
  children: ReactNode;
  services?: ApiServices;
}) {
  return <ApiContext.Provider value={services}>{children}</ApiContext.Provider>;
}

export function useApiServices(): ApiServices {
  return useContext(ApiContext);
}
