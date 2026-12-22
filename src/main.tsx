import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App, preloadPage } from './App';
import { AuthProvider, rememberedUser } from './lib/auth';
import { loadRuntimeConfig } from './lib/config';
import { applyMotion } from './lib/prefs';
import { catchInstallPrompt } from './components/InstallApp';

applyMotion();
catchInstallPrompt(); // before anything else: Chrome fires it once, early

async function bootstrap() {
  // Both at once: the settings (usually already in the page) and this address's code.
  await Promise.all([loadRuntimeConfig(), preloadPage(location.pathname).catch(() => {})]);
  const root = document.getElementById('root')!;
  const app = (
    <StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </StrictMode>
  );
  // The server rendered this page for a signed-out visitor: take it over as it is. Someone this browser remembers
  // sees a different header, so their page is drawn afresh.
  if (root.dataset.ssr !== undefined && !rememberedUser()) {
    hydrateRoot(root, app);
    return;
  }
  root.innerHTML = '';
  createRoot(root).render(app);
}

void bootstrap();
