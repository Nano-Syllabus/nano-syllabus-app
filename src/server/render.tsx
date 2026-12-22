// Renders a screen to HTML for a signed-out visitor, with the same component tree the browser runs (main.tsx).
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { App, preloadPage } from '../App';
import { renderWith } from '../lib/api';
import { AuthProvider } from '../lib/auth';
import { config, type RuntimeConfig } from '../lib/config';

export async function renderApp(url: URL, data: Record<string, unknown>, settings?: Partial<RuntimeConfig>): Promise<string> {
  await preloadPage(url.pathname);
  // From here on nothing awaits: the data cache belongs to this render only.
  Object.assign(config, settings);
  return renderWith(data, () =>
    renderToString(
      <StaticRouter location={url.pathname + url.search}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </StaticRouter>,
    ),
  );
}
