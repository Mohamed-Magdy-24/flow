import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './design-system/tokens/index.css';
import './design-system/tokens/themes.css';
import './i18n';
import { applyLanguage, storedLanguage } from './i18n';
import { App } from './App';
import { ToastProvider } from './design-system/components';
import { AuthProvider } from './shared/auth/AuthContext';
import { env } from './config/env';
import { ApiProvider } from './shared/api/ApiContext';

// Retries live in the API client, which knows which requests are safe to repeat;
// a second retry layer here would multiply attempts and could replay a write.
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: env.queryStaleMs, retry: 0, refetchOnWindowFocus: false }, mutations: { retry: 0 } } });
applyLanguage(storedLanguage());

// Light is the only theme; drop any saved dark choice from earlier versions.
localStorage.removeItem('flow.theme');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <BrowserRouter>
            <ApiProvider>
              <AuthProvider>
                <App />
              </AuthProvider>
            </ApiProvider>
          </BrowserRouter>
        </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);