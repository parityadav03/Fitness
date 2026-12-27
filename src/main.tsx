import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './index.css';
import { hydrate, snapshot } from './store/store';

declare global {
  interface Window {
    /** Present when the page runs as an artifact on claude.ai. */
    claude?: {
      hot?: {
        data?: unknown;
        snapshot?: (read: () => unknown) => void;
        ready?: (start: (data?: unknown) => void) => void;
      };
    };
  }
}

function start(data?: unknown) {
  hydrate(data);
  createRoot(document.getElementById('root')!).render(<App />);
}

// Publishing a new version reloads open pages. This carries the demo across the reload.
const hot = window.claude?.hot;
hot?.snapshot?.(snapshot);
if (hot?.ready) hot.ready(start);
else start(hot?.data);
