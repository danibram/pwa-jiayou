import { createResource, lazy, Match, onCleanup, Switch } from 'solid-js';
import { render } from 'solid-js/web';
import { editorAccess, konaeRuntime } from '@jiayou/content';
import { KEYS } from '../web/src/persistence/keys';
import './base.css';
import './tailwind.css';
import './content-editor.css';

const Editor = lazy(() => import('./Editor'));
const permission = async () => !import.meta.env.VITE_KONAE_MEDIA_ROOT && !konaeRuntime() ? 'editor' : editorAccess();

function App() {
  try { sessionStorage.removeItem(KEYS.editorSignIn); } catch { /* The login link also works without storage. */ }
  const [access, { refetch }] = createResource(permission);
  const recheck = () => { if (!document.hidden) void refetch(); };
  document.addEventListener('visibilitychange', recheck);
  onCleanup(() => document.removeEventListener('visibilitychange', recheck));
  return (
    <Switch fallback={<p class="loading">Comprobando el acceso al editor…</p>}>
      <Match when={access() === 'editor'}><Editor /></Match>
      <Match when={access() === 'sign-in'}>
        <main class="ed loading">
          <h1>Editor de contenidos</h1>
          <p>Entra con tu cuenta de Jiāyóu para editar el diccionario.</p>
          <a class="btn btn-ink" href="/_konae/login" onClick={() => {
            try { sessionStorage.setItem(KEYS.editorSignIn, String(Date.now())); } catch { /* Konae will return to the app. */ }
          }}>Entrar</a>
          <a class="btn btn-ghost" href="/">Volver a Jiāyóu</a>
        </main>
      </Match>
      <Match when={access() === 'forbidden'}>
        <main class="ed loading">
          <h1>Editor de contenidos</h1>
          <p>Tu cuenta de Jiāyóu no tiene permiso para abrir el editor.</p>
          <a class="btn btn-ghost" href="/">Volver a Jiāyóu</a>
        </main>
      </Match>
      <Match when={access() === 'unavailable'}>
        <main class="ed loading">
          <p role="alert">No se pudo comprobar el acceso a Konae.</p>
          <button type="button" class="btn btn-ink" onClick={() => void refetch()}>Reintentar</button>
        </main>
      </Match>
    </Switch>
  );
}

render(() => <App />, document.getElementById('root')!);
