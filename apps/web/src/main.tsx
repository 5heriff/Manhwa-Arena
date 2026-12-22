import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/lalezar/arabic.css';
import '@fontsource/lalezar/latin.css';
import '@fontsource/estedad/arabic-400.css';
import '@fontsource/estedad/arabic-500.css';
import '@fontsource/estedad/arabic-600.css';
import '@fontsource/estedad/arabic-700.css';
import '@fontsource/estedad/arabic-800.css';
import '@fontsource/estedad/latin-400.css';
import '@fontsource/estedad/latin-500.css';
import '@fontsource/estedad/latin-600.css';
import '@fontsource/estedad/latin-700.css';
import '@fontsource/estedad/latin-800.css';
import 'vazirmatn/misc/Farsi-Digits/Vazirmatn-FD-font-face.css';
import { App } from './App';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
