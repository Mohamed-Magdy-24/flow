import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './design-system/tokens/index.css';
import './i18n';
import { applyLanguage, storedLanguage } from './i18n';
import { App } from './App';
import { ToastProvider } from './design-system/components';
import { AuthProvider } from './shared/auth/AuthContext';
import { ThemeProvider } from './shared/theme/ThemeProvider';
import { env } from './config/env';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: env.queryStaleMs, retry: 1, refetchOnWindowFocus: false } } });
applyLanguage(storedLanguage());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <BrowserRouter>
            <AuthProvider>
              <App />
            </AuthProvider>
          </BrowserRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
);