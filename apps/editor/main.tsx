import { createResource, Match, Switch } from 'solid-js';
import { render } from 'solid-js/web';
import { dictionaryAction, konaeRuntime } from '@jiayou/content';
import Editor from './Editor';
import './base.css';
import './tailwind.css';
import './content-editor.css';

async function permission() {
  const runtime = konaeRuntime();
  if (!runtime) return 'editor';
  try {
    const session = await runtime.auth.session();
    if (session.role === 'anonymous') return 'sign-in';
    const rows = await dictionaryAction('editor');
    return Array.isArray(rows) && rows.length === 1 ? 'editor' : 'forbidden';
  } catch {
    return 'unavailable';
  }
}

function App() {
  const [access, { refetch }] = createResource(permission);
  return (
    <Switch fallback={<p class="loading">Comprobando el acceso al editor…</p>}>
      <Match when={access() === 'editor'}><Editor /></Match>
      <Match when={access() === 'sign-in'}>
        <main class="ed loading">
          <h1>Editor de contenidos</h1>
          <p>Entra con tu cuenta de Jiāyóu para editar el diccionario.</p>
          <a class="btn btn-ink" href="/_konae/login">Entrar</a>
        </main>
      </Match>
      <Match when={access() === 'forbidden'}>
        <main class="ed loading">
          <h1>Editor de contenidos</h1>
          <p>Tu cuenta de Jiāyóu no tiene permiso para publicar en el diccionario.</p>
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
