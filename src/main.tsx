import '@fontsource/rozha-one/latin-400.css';
import '@fontsource/rozha-one/devanagari-400.css';
import '@fontsource-variable/anek-latin/wght.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import { setupPwa } from './lib/pwa';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

setupPwa();
