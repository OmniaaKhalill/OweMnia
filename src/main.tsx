import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';
import { AppProvider } from './state/AppProvider';
import { ErrorBoundary } from './components/ErrorBoundary';
import { applyTheme, loadTheme } from './lib/settings';

applyTheme(loadTheme());

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element not found.');

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <AppProvider>
        <App />
      </AppProvider>
    </ErrorBoundary>
  </StrictMode>,
);

registerSW({ immediate: true });
