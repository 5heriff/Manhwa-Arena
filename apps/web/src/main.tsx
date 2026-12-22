import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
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
