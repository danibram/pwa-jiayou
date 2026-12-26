import { cleanup, fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { afterEach, expect, it, vi } from 'vitest';
import { KEYS } from '../src/persistence/keys';

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.click(button(name));
const type = (label: string, value: string) => fireEvent.input(screen.getByLabelText(label), { target: { value } });

async function guest(options = {}, initialMode: 'login' | 'register' = 'login') {
  const auth = {
    session: vi.fn().mockResolvedValue({ role: 'anonymous', userId: 'anonymous' }),
    options: vi.fn().mockResolvedValue({ password: true, passkey: true, ...options }),
    signIn: vi.fn(),
    signInWithGoogle: vi.fn(),
    signInWithPasskey: vi.fn().mockRejectedValue(Error('No passkey confirmed. Try again.')),
    signInWithPassword: vi.fn().mockRejectedValue(Error('Email or password is incorrect.')),
    signUpWithPasskey: vi.fn().mockRejectedValue(Error('No passkey confirmed. Try again.')),
    signUp: vi.fn().mockResolvedValue({ status: 'link-sent' }),
  };
  vi.stubGlobal('miniapp', { auth });
  const { default: Account } = await import('../src/account/AccountPanel');
  render(() => <Account initialMode={initialMode} />);
  await screen.findByRole('heading');
  return auth;
}

it('opens Google only when offered and binds the callback to this guest and tab', async () => {
  const auth = await guest({ google: true });
  expect(screen.getByText(/progreso de este navegador/)).toBeVisible();
  expect(auth.session).not.toHaveBeenCalled();
  press('Continuar con Google');
  await waitFor(() => expect(auth.signInWithGoogle).toHaveBeenCalledOnce());
  const intent = JSON.parse(sessionStorage.getItem(KEYS.signingIn)!);
  expect(intent.profile).toBe('');
  expect(intent.id).toBeTruthy();
  expect(auth.signInWithGoogle).toHaveBeenCalledWith({ returnTo: '/?jiayouLogin=' + intent.id });
  expect(auth.signIn).not.toHaveBeenCalled();
});

it('explains device sign-in without offering registration under an invitation policy', async () => {
  const auth = await guest();
  expect(screen.queryByText(/Google|passkey|Crea una cuenta|Crear cuenta/i)).toBeNull();
  expect(button('Entrar sin contraseña')).toHaveAccessibleDescription(/huella.*cara.*PIN/);
  press('Entrar sin contraseña');
  expect(await screen.findByRole('alert')).toHaveTextContent('No se confirmó el acceso');
  expect(auth.signInWithPasskey).toHaveBeenCalledOnce();
  expect(auth.signUpWithPasskey).not.toHaveBeenCalled();
  press('Entrar con correo');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByLabelText('Contraseña')).toHaveAttribute('autocomplete', 'current-password');
});

it('keeps new account creation separate from signing in and asks only for a name on device signup', async () => {
  const auth = await guest({ passkeySignup: true, emailSignup: true }, 'register');
  expect(screen.getByRole('heading')).toHaveTextContent('Crear cuenta');
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.queryByText(/Entrar sin contraseña/)).toBeNull();
  press('Sin contraseña');
  expect(screen.queryByLabelText('Correo electrónico')).toBeNull();
  expect(screen.queryByLabelText('Contraseña')).toBeNull();
  expect(button('Crear cuenta')).toBeDisabled();
  type('Tu nombre', '  Ana  ');
  press('Crear cuenta');
  expect(await screen.findByRole('alert')).toHaveTextContent('No se guardó la clave');
  expect(auth.signUpWithPasskey).toHaveBeenCalledWith({ name: 'Ana' });
  expect(auth.signInWithPasskey).not.toHaveBeenCalled();
  expect(auth.signUp).not.toHaveBeenCalled();
  press('Elegir otro método');
  expect(screen.queryByRole('alert')).toBeNull();
  press('Inicia sesión');
  expect(button('Entrar sin contraseña')).toBeVisible();
});

it('lets someone with an existing email switch to login without reusing a new password', async () => {
  const auth = await guest({ emailSignup: true, passkey: false });
  auth.signUp.mockRejectedValueOnce(Error('An account with that email already exists.'));
  press('Crea una cuenta');
  expect(screen.queryByText('Sin contraseña')).toBeNull();
  press('Con correo electrónico');
  type('Correo electrónico', 'ana@example.com');
  type('Contraseña', 'new-password');
  press('Crear cuenta');
  expect(await screen.findByRole('alert')).toHaveTextContent('Ya hay una cuenta');
  press('Inicia sesión');
  expect(screen.getByLabelText('Correo electrónico')).toHaveValue('ana@example.com');
  expect(screen.getByLabelText('Contraseña')).toHaveValue('');
  expect(screen.queryByRole('alert')).toBeNull();
  type('Contraseña', 'previous-password');
  press('Iniciar sesión');
  expect(await screen.findByRole('alert')).toHaveTextContent('Comprueba tu correo');
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'previous-password' });
  expect(auth.signUp).toHaveBeenCalledOnce();
});

it('waits for verified signup without claiming a profile or requesting a password', async () => {
  const auth = await guest({ verifiesEmail: true, emailSignup: true });
  press('Crea una cuenta');
  press('Con correo electrónico');
  expect(screen.queryByLabelText('Contraseña')).toBeNull();
  type('Correo electrónico', 'ana@example.com');
  press('Enviar enlace');
  expect(await screen.findByText(/Revisa tu correo/)).toBeVisible();
  expect(auth.signUp).toHaveBeenCalledWith({ email: 'ana@example.com', password: undefined });
  expect(sessionStorage.getItem(KEYS.signingIn)).toBeNull();
});

it('leaves the guest in control if sign-in fails offline', async () => {
  const auth = await guest();
  auth.session.mockRejectedValueOnce(Error('offline'));
  press('Entrar sin contraseña');
  expect(await screen.findByRole('alert')).toHaveTextContent('Tus listas y tu progreso siguen en este navegador');
  expect(button('Entrar sin contraseña')).toBeEnabled();
  expect(auth.signInWithPasskey).not.toHaveBeenCalled();
  expect(sessionStorage.getItem(KEYS.signingIn)).toBeNull();
});
