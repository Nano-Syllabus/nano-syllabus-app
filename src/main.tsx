import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { AuthProvider } from './lib/auth';
import { loadRuntimeConfig } from './lib/config';
// ui.css also brings in styles.css (as a lower layer).
import './ui/ui.css';
import { applyMotion } from './lib/prefs';
import { catchInstallPrompt } from './components/InstallApp';

applyMotion();
catchInstallPrompt(); // before anything else: Chrome fires it once, early

async function bootstrap() {
  await loadRuntimeConfig();
  const root = document.getElementById('root')!;
  // #root holds the server's crawlable HTML; React takes over from here.
  root.innerHTML = '';
  createRoot(root).render(
    <StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </StrictMode>,
  );
}

void bootstrap();
