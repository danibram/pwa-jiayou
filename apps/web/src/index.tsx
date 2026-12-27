import { openHostedDictionary, usingHostedDictionary } from './utils/hostedDictionary';
/* @refresh reload */
import { render } from 'solid-js/web';
import './index.css';
import App, { initialGate } from './App';
import { accountNotice, dismissNotice, startAccount } from './account/account';
import Toast from './components/Toast';
import UpdateNotice from './components/UpdateNotice';
import { initTheme } from './utils/theme';
import { initAnalytics } from './analytics';
import { loadSelectedWords } from './utils/levelPacks';
import { learningStore } from './stores/learningStore';
import { removeObsoleteKeys } from './persistence/obsoleteKeys';
import { storage } from './persistence/keyValue';
import { KEYS } from './persistence/keys';

function openingEditor() {
  if (!import.meta.env.VITE_KONAE_MEDIA_ROOT || import.meta.env.VITE_PRIVATE_BETA === '1') return false;
  if (/^\/editor\/?$/.test(location.pathname)) return true;
  try {
    const started = Number(sessionStorage.getItem(KEYS.editorSignIn));
    sessionStorage.removeItem(KEYS.editorSignIn);
    return location.pathname === '/' && Date.now() - started < 15 * 60_000;
  } catch {
    return false;
  }
}

initAnalytics();
initTheme();
removeObsoleteKeys(storage);

document.documentElement.addEventListener('pointerdown', () => {
  document.documentElement.dataset.pointer = '';
});
document.documentElement.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') delete document.documentElement.dataset.pointer;
});

// The learning log opens in the background. No top-level await: the FSRS-7 model loads with a
// dynamic import that imports this entry chunk back, so awaiting here would never settle. Word
// screens wait for `learningStore.ready()` and show a retry if IndexedDB fails.
void learningStore.init().catch(() => {});

const root = document.getElementById('root');

if (!(root instanceof HTMLElement)) {
  throw new Error(
    'Root element not found. Did you forget to add it to your index.html? Or maybe the id attribute got misspelled?'
  );
}

async function start(target: HTMLElement) {
  const account = startAccount().catch(() => {});
  const hosted = import.meta.env.VITE_KONAE_MEDIA_ROOT && import.meta.env.VITE_PRIVATE_BETA !== '1';
  if (hosted) {
    target.textContent = 'Abriendo el diccionario…';
    await (initialGate() === 'app' ? loadSelectedWords() : openHostedDictionary([1])).catch(() => {});
    if (!usingHostedDictionary()) {
      target.textContent = 'No se pudo abrir el diccionario. Comprueba la conexión. ';
      const retry = document.createElement('button');
      retry.textContent = 'Reintentar';
      retry.onclick = () => location.reload();
      target.append(retry);
      window.addEventListener('online', () => location.reload(), { once: true });
      return;
    }
    target.textContent = '';
  } else {
    const wait = location.pathname === import.meta.env.BASE_URL ? 120 : 1500;
    await Promise.race([Promise.all([initialGate() === 'app' && loadSelectedWords(), account]), new Promise(resolve => setTimeout(resolve, wait))]).catch(() => {});
  }
  render(() => <>
    <App />
    <Toast open={!!accountNotice()} title={accountNotice()} onClose={dismissNotice} />
    <UpdateNotice />
  </>, target);
}

if (openingEditor()) location.replace('/editor.html');
else void start(root);
