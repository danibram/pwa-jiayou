import { createResource, createSignal, Match, Show, Switch } from 'solid-js';
import Icon from '../components/Icon';
import {
  accountName, accountsEnabled, accountStatus, clearLoginError, hostedLogin, loginError, managePasskeys,
  signedIn, signIn, signInOptions, signOut, syncProgress,
} from './account';

const field = 'mt-1 h-12 w-full rounded-tile border border-line bg-paper px-3 text-base font-normal text-ink';
const busy = () => accountStatus() === 'busy';

export type AccountMode = 'login' | 'register';
type LoginStep = 'choose' | 'name' | 'email' | 'sent';

export function AccountLinks(props: { open: (mode: AccountMode) => void }) {
  const [methods] = createResource(signInOptions);
  return (
    <div class="mt-2 grid auto-cols-fr grid-flow-col gap-2 text-sm text-ink">
      <Show when={methods()?.passkeySignup || methods()?.emailSignup} fallback={methods.loading && <span aria-hidden="true" />}>
        <button type="button" class="btn-quiet min-h-11" onClick={() => props.open('register')}>Crear cuenta</button>
      </Show>
      <button type="button" class="btn-quiet min-h-11" onClick={() => props.open('login')}>Iniciar sesión</button>
    </div>
  );
}

function Login(props: { initialMode?: AccountMode }) {
  const [methods, { refetch }] = createResource(signInOptions);
  const [mode, setMode] = createSignal<AccountMode>(props.initialMode ?? 'login');
  const [step, setStep] = createSignal<LoginStep>('choose');
  const [name, setName] = createSignal('');
  const [email, setEmail] = createSignal('');
  const [password, setPassword] = createSignal('');
  const canRegister = () => methods()?.passkeySignup || methods()?.emailSignup;
  const register = () => mode() === 'register' && canRegister();
  const needsPassword = () => !register() || !methods()?.verifiesEmail;
  const title = () => register() ? 'Crear cuenta' : 'Iniciar sesión';
  const choose = (next: LoginStep, nextMode = mode()) => {
    clearLoginError();
    setPassword('');
    setMode(nextMode);
    setStep(next);
  };
  const submitEmail = async () => {
    const result = register()
      ? await signIn({ method: 'register', email: email().trim(), password: needsPassword() ? password() : undefined })
      : await signIn({ method: 'password', email: email().trim(), password: password() });
    if (result === 'link-sent') choose('sent');
  };

  clearLoginError();
  if (hostedLogin) return (
    <button type="button" class="btn-ink min-h-12 w-full" disabled={busy()} onClick={() => void signIn({ method: 'hosted' })}>
      Continuar a Jiāyóu
    </button>
  );
  return (
    <Show when={!methods.loading} fallback={<p role="status">Comprobando la conexión…</p>}>
      <Show when={methods()} fallback={
        <div class="grid gap-3">
          <p role="alert">Necesitas conexión para entrar. Puedes seguir estudiando en este navegador.</p>
          <button type="button" class="btn-quiet h-12" onClick={() => void refetch()}>Reintentar</button>
        </div>
      }>
        {options => (
          <fieldset disabled={busy()} class="grid min-w-0 gap-4">
            <div>
              <h1 class="font-display text-2xl font-semibold">{step() === 'sent' ? 'Revisa tu correo' : title()}</h1>
              <Show when={step() === 'choose'}>
                <p class="mt-1 text-ink-soft">{register()
                  ? 'Guardaremos tus listas y tu progreso en tu nueva cuenta.'
                  : 'Las listas y el progreso de este navegador se sumarán a tu cuenta.'}</p>
              </Show>
            </div>
            <Switch>
              <Match when={step() === 'choose'}>
                <div class="grid gap-3">
                  <Show when={register() ? options().passkeySignup : options().passkey}>
                    <button type="button" class="btn-ink min-h-12" aria-describedby="device-help"
                      onClick={() => register() ? choose('name') : void signIn({ method: 'passkey' })}>
                      <Icon name="fingerprint" size={22} />
                      {register() ? 'Sin contraseña' : 'Entrar sin contraseña'}
                    </button>
                    <p id="device-help" class="-mt-1 px-1 text-ink-soft">
                      {register() ? 'Usa tu huella, tu cara o el PIN de tu dispositivo. No necesitas correo.'
                        : 'Si ya guardaste una clave para Jiāyóu, usa tu huella, tu cara o tu PIN.'}
                    </p>
                  </Show>
                  <Show when={options().google}>
                    <button type="button" class="btn-quiet min-h-12" onClick={() => void signIn({ method: 'google' })}>Continuar con Google</button>
                  </Show>
                  <Show when={register() ? options().emailSignup : options().password}>
                    <button type="button" class="btn-quiet min-h-12" onClick={() => choose('email')}>
                      <Icon name="mail" /> {register() ? 'Con correo electrónico' : 'Entrar con correo'}
                    </button>
                  </Show>
                </div>
              </Match>
              <Match when={step() === 'name'}>
                <form class="grid gap-4" onSubmit={event => {
                  event.preventDefault();
                  if (name().trim()) void signIn({ method: 'new-passkey', name: name().trim() });
                }}>
                  <label class="font-semibold">Tu nombre
                    <input class={field} autocomplete="nickname" value={name()} maxlength={100} required onInput={e => setName(e.currentTarget.value)} />
                  </label>
                  <p class="text-ink-soft">Tu dispositivo te pedirá guardar una clave de acceso para Jiāyóu. Con ella podrás volver a entrar sin contraseña.</p>
                  <button type="submit" class="btn-ink min-h-12" disabled={!name().trim()}>Crear cuenta</button>
                </form>
              </Match>
              <Match when={step() === 'email'}>
                <form class="grid gap-4" onSubmit={event => { event.preventDefault(); void submitEmail(); }}>
                  <label class="font-semibold">Correo electrónico
                    <input class={field} type="email" name="email" autocomplete="username" required value={email()} onInput={e => setEmail(e.currentTarget.value)} />
                  </label>
                  <Show when={needsPassword()}>
                    <label class="font-semibold">Contraseña
                      <input class={field} type="password" name="password" autocomplete={register() ? 'new-password' : 'current-password'}
                        required minlength={register() ? 8 : undefined} aria-describedby={register() ? 'password-help' : undefined}
                        value={password()} onInput={e => setPassword(e.currentTarget.value)} />
                    </label>
                    <Show when={register()}><p id="password-help" class="-mt-3 text-ink-soft">Usa al menos 8 caracteres.</p></Show>
                  </Show>
                  <button type="submit" class="btn-ink min-h-12">{needsPassword() ? title() : 'Enviar enlace'}</button>
                </form>
              </Match>
              <Match when={step() === 'sent'}>
                <p role="status">Abre el enlace que enviamos a {email()}. Después, vuelve a este navegador para guardar tus datos.</p>
                <button type="button" class="btn-ink h-12" onClick={() => choose('email', 'login')}>Iniciar sesión</button>
              </Match>
            </Switch>
            <Show when={busy()}><p role="status">{register() ? 'Creando tu cuenta…' : 'Iniciando sesión…'}</p></Show>
            <Show when={accountStatus() === 'error'}>
              <p role="alert" class="font-medium text-seal">{loginError() || 'No se pudo conectar con tu cuenta. Tus listas y tu progreso siguen en este navegador.'}</p>
            </Show>
            <Show when={step() !== 'choose'}>
              <button type="button" class="btn-ghost min-h-11" onClick={() => choose('choose')}>
                <Icon name="back" size={18} /> Elegir otro método
              </button>
            </Show>
            <Show when={canRegister() && (step() === 'choose' || (step() === 'email' && accountStatus() === 'error'))}>
              <p class="border-t border-line pt-2 text-center text-ink-soft">
                {register() ? '¿Ya tienes cuenta?' : '¿Aún no tienes cuenta?'}{' '}
                <button type="button" class="min-h-11 px-1 font-semibold text-ink underline underline-offset-4"
                  onClick={() => choose(step() === 'email' && options().emailSignup ? 'email' : 'choose', register() ? 'login' : 'register')}>{register() ? 'Inicia sesión' : 'Crea una cuenta'}</button>
              </p>
            </Show>
          </fieldset>
        )}
      </Show>
    </Show>
  );
}

export default function Account(props: { initialMode?: AccountMode }) {
  return (
    <Show when={accountsEnabled}>
      <div class="text-sm leading-relaxed">
        <Show when={signedIn} fallback={<Login initialMode={props.initialMode} />}>
          <p class="break-words font-semibold">{accountName() || 'Mi cuenta'}</p>
          <p role="status" class="text-ink-soft">
            {accountStatus() === 'saved' ? 'Tus listas, tu progreso y tu plan de estudio están al día.'
              : accountStatus() === 'pending' ? 'Tus cambios siguen en este navegador. Los guardaremos en tu cuenta cuando vuelva la conexión.'
              : accountStatus() === 'error' ? 'No se pudo cerrar la sesión. Vuelve a intentarlo.'
              : 'Sincronizando tus listas y tu progreso…'}
          </p>
          <div class="mt-2 grid gap-2">
            <Show when={accountStatus() === 'pending'}>
              <button type="button" class="btn-quiet h-11 px-3" onClick={() => void syncProgress()}>Reintentar</button>
            </Show>
            <button type="button" class="btn-quiet min-h-11" onClick={managePasskeys}><Icon name="fingerprint" /> Gestionar claves de acceso</button>
            <button type="button" class="btn-ghost h-11" disabled={busy()} onClick={() => void signOut()}>Cerrar sesión</button>
          </div>
        </Show>
      </div>
    </Show>
  );
}
