import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/styles/index.css';
import { App } from './app/App';
import { createAppContainer } from './app/container';

const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('Root mount element "#root" was not found in index.html.');
}

const container = createAppContainer();

createRoot(rootElement).render(
  <StrictMode>
    <App container={container} />
  </StrictMode>,
);
