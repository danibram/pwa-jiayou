import { konaeRuntime } from '@jiayou/content';
import { createEffect, createRoot, createSignal, on } from 'solid-js';
import { deviceStorage, profile, storage } from '../persistence/keyValue';
import { deviceIdIn } from '../persistence/deviceId';
import { KEYS } from '../persistence/keys';
import { databaseFor, profileStorage } from '../persistence/profiles';
import { learningSettings, LEARNING_SETTINGS_KEY } from '../persistence/learningSettings';
import { personalLists } from '../stores/personalLists';
import { vocabularyStore } from '../stores/vocabularyStore';
import { characterStore } from '../stores/characterStore';
import { loadSelectedWords, saveStudyMedia } from '../utils/levelPacks';
import { checkStudyOwner, mergeGuestStudy, syncStudy } from './study';
import { createLearningStore, learningStore } from '../stores/learningStore';
import { progressSync } from './progress';

const runtime = import.meta.env.VITE_PRIVATE_BETA === '1' ? undefined : konaeRuntime();
export const accountsEnabled = !!runtime;
export const hostedLogin = !!runtime && !runtime.auth.options;
export async function signInOptions() {
  try { return await runtime?.auth.options?.(); } catch { return undefined; }
}
export const signedIn = !!profile.owner;

const [loginError, setLoginError] = createSignal('');
export { loginError };
const [name, setName] = createSignal('');
const [notice, setNotice] = createSignal('');
export { notice as accountNotice };
export const dismissNotice = () => setNotice('');
const [status, setStatus] = createSignal<'idle' | 'busy' | 'saved' | 'pending' | 'error'>('idle');
export { name as accountName, status as accountStatus };

export function clearLoginError() {
  if (!signedIn && status() === 'error') setStatus('idle');
  setLoginError('');
}

function restart() {
  location.replace('/');
}

function leave() {
  profile.leave();
  restart();
}

async function link(userId: string) {
  const { repo } = await learningStore.init();
  checkStudyOwner(storage, userId);
  const checkpoint = await repo.loadSync();
  if (checkpoint && checkpoint.account !== userId) throw new Error('El historial pertenece a otra cuenta.');
  await profile.claim(userId, async target => {
    const destination = profileStorage(deviceStorage, target);
    checkStudyOwner(destination, userId);
    const previous = createLearningStore({
      dbName: databaseFor(target), deviceId: () => deviceIdIn(destination), channel: null,
    });
    try {
      const { repo: prior } = await previous.init();
      const checkpoint = await prior.loadSync();
      if (checkpoint && checkpoint.account !== userId) throw Error('El historial pertenece a otra cuenta.');
      const backup = await learningStore.exportBackup();
      if (!profile.current()) throw Error('Ha cambiado el perfil.');
      if (backup.events.length) await previous.mergeBackup(backup);
      if (!profile.current()) throw Error('Ha cambiado el perfil.');
      mergeGuestStudy(storage, destination);
    } finally {
      previous.close();
    }
  });
  sessionStorage.setItem(KEYS.signingIn, 'linked');
  restart();
}

type Login =
  | { method: 'google' | 'hosted' | 'passkey' }
  | { method: 'new-passkey'; name: string }
  | { method: 'password'; email: string; password: string }
  | { method: 'register'; email: string; password?: string };

const callback = new URLSearchParams(location.search).get('jiayouLogin');
if (callback) history.replaceState(history.state, '', '/');

export async function signIn(input: Login) {
  if (!runtime || signedIn || status() === 'busy') return;
  setStatus('busy');
  setLoginError('');
  const auth = runtime.auth;
  try {
    const session = await auth.session();
    if (session.role !== 'anonymous') {
      if (confirm(`Ya has iniciado sesión como ${session.name}. ¿Guardar tus listas y tu progreso en esa cuenta?`)) {
        await link(session.userId);
      } else setStatus('idle');
      return;
    }
    switch (input.method) {
      case 'google':
      case 'hosted': {
        const id = crypto.randomUUID();
        const returnTo = '/?jiayouLogin=' + id;
        sessionStorage.setItem(KEYS.signingIn, JSON.stringify({ id, profile: profile.active, at: Date.now() }));
        if (input.method === 'google') auth.signInWithGoogle({ returnTo });
        else await auth.signIn({ returnTo });
        return;
      }
      case 'passkey':
        return await link((await auth.signInWithPasskey()).userId);
      case 'new-passkey':
        return await link((await auth.signUpWithPasskey({ name: input.name })).userId);
      case 'password':
        return await link((await auth.signInWithPassword({ email: input.email, password: input.password })).userId);
      case 'register': {
        const result = await auth.signUp({ email: input.email, password: input.password });
        if (result.status === 'signed-in') return await link(result.session.userId);
        setStatus('idle');
        return 'link-sent';
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/No passkey confirmed|NotAllowedError/i.test(message)) {
      setLoginError(input.method === 'new-passkey'
        ? 'No se guardó la clave de acceso. Puedes volver a intentarlo.'
        : 'No se confirmó el acceso. Puedes volver a intentarlo.');
    } else if (/passkey|PublicKeyCredential/i.test(message)) setLoginError('No se pudo usar la clave de acceso. Prueba con otro navegador.');
    else if (/email or password|incorrect/i.test(message)) setLoginError('Comprueba tu correo y contraseña.');
    else if (/already exists/i.test(message)) setLoginError('Ya hay una cuenta con ese correo. Prueba a iniciar sesión.');
    else if (/confirm your email|invitation/i.test(message)) setLoginError('Abre el enlace que recibiste por correo para activar la cuenta.');
    else if (/too many/i.test(message)) setLoginError('Demasiados intentos. Espera unos minutos antes de volver a entrar.');
    setStatus('error');
  }
}

async function finishSignIn() {
  if (!runtime || !callback) return;
  try {
    const raw = sessionStorage.getItem(KEYS.signingIn);
    if (!raw || raw === 'linked') return;
    const intent = JSON.parse(raw);
    if (intent.id !== callback || intent.profile !== profile.active || Date.now() - intent.at > 15 * 60_000) return;
    sessionStorage.removeItem(KEYS.signingIn);
    setStatus('busy');
    const session = await runtime.auth.session();
    if (session.role !== 'anonymous') await link(session.userId);
    else setStatus('idle');
  } catch {
    setStatus('error');
  }
}

const transfer = runtime && profile.owner && progressSync(runtime.actions, profile.owner, learningStore);
const [restoredPlan, setRestoredPlan] = createSignal(false);
export { restoredPlan };

function refreshStudy() {
  personalLists.reload();
  learningSettings.reload();
  const before = vocabularyStore.state.selectedLists.join();
  vocabularyStore.reloadSelection();
  const levels = vocabularyStore.studiedLevels();
  if (levels.length && before !== vocabularyStore.state.selectedLists.join()) characterStore.selectLevels(levels);
  setRestoredPlan(true);
  void loadSelectedWords().then(saveStudyMedia).catch(() => {});
}

let running: Promise<void> | undefined;
let timer: number | undefined;
let signingOut = false;

export function syncProgress() {
  const account = profile.owner;
  if (!runtime || !account || !transfer || signingOut) return;
  if (running) return running;
  clearTimeout(timer);
  timer = undefined;
  setStatus('busy');
  running = (async () => {
    try {
      const session = await runtime.auth.session();
      if (!profile.current()) return restart();
      if (session.userId !== profile.owner || session.role === 'anonymous') return leave();
      setName(session.name);
      const results = await Promise.allSettled([transfer(), syncStudy(runtime.actions, account, storage, refreshStudy)]);
      if (results.some(result => result.status === 'rejected')) throw Error('Sincronización pendiente.');
      setStatus(timer === undefined ? 'saved' : 'idle');
    } catch {
      setStatus('pending');
      timer = window.setTimeout(syncProgress, 60_000);
    }
  })().finally(() => { running = undefined; });
  return running;
}

export async function signOut() {
  if (!runtime || !signedIn || signingOut) return;
  await running;
  await syncProgress();
  if (status() !== 'saved' && !confirm('Quedan cambios en este navegador. Para subirlos tendrás que volver a entrar aquí con la misma cuenta. ¿Cerrar sesión?')) return;
  signingOut = true;
  setStatus('busy');
  try {
    const session = await runtime.auth.session();
    if (session.userId === profile.owner && !(await runtime.auth.signOut()).ok) throw new Error();
    leave();
  } catch {
    signingOut = false;
    setStatus('error');
  }
}

export function managePasskeys() {
  if (runtime?.auth.managePasskeys) runtime.auth.managePasskeys();
  else location.assign('/_konae/passkeys');
}

export async function startAccount() {
  if (!runtime) return;
  window.addEventListener('storage', event => {
    if (event.key === KEYS.profiles || event.key === null) restart();
    if (signedIn && (event.key === profile.key(KEYS.studyLists) || event.key === profile.key(LEARNING_SETTINGS_KEY))) refreshStudy();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });
  if (!signedIn) return finishSignIn();
  const schedule = () => {
    if (signingOut) return;
    if (!running) setStatus('idle');
    clearTimeout(timer);
    timer = window.setTimeout(async () => {
      await running;
      await syncProgress();
    }, 1500);
  };
  window.addEventListener('online', syncProgress);
  document.addEventListener('visibilitychange', () => void syncProgress());
  createRoot(() => createEffect(on([
    () => learningStore.events().length,
    personalLists.lists,
    () => vocabularyStore.state.selectedLists.join(),
    learningSettings.settings,
  ], schedule, { defer: true })));
  await syncProgress();
  if (sessionStorage.getItem(KEYS.signingIn) === 'linked') {
    sessionStorage.removeItem(KEYS.signingIn);
    setNotice(status() === 'saved' ? 'Tus listas y tu progreso ya están en tu cuenta.' : 'Tus datos siguen aquí. Falta sincronizarlos con tu cuenta.');
  }
}
