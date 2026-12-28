import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { connectHost } from '@openchamber/sdk';
import { applyHostReady, applyHostTheme } from '@openchamber/sdk/ui';
import { App } from './App.tsx';
import { PANEL_STYLES } from './styles.ts';

const style = document.createElement('style');
style.textContent = PANEL_STYLES;
document.head.appendChild(style);

const rootEl = document.getElementById('app');
if (rootEl) {
  const host = connectHost();
  const root = createRoot(rootEl);

  let mounted = false;
  host.onReady((ctx) => {
    applyHostReady(ctx, document.documentElement);
    if (!mounted) {
      mounted = true;
      root.render(
        <StrictMode>
          <App host={host} initialDirectory={null} />
        </StrictMode>,
      );
    }
  });

  window.addEventListener('message', (event) => {
    const data = event.data as { type?: string; theme?: Parameters<typeof applyHostTheme>[0] } | null;
    if (data && data.type === 'host-theme' && data.theme) {
      applyHostTheme(data.theme, document.documentElement);
    }
  });
}
