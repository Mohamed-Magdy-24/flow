import { ApiError } from '../../shared/api/client';

/** What the form is holding when the person presses the button. */
export interface LoginSubmitInput {
  mode: 'login' | 'register';
  fullName: string;
  email: string;
  password: string;
  confirm: string;
  activationCode: string;
  rememberMe: boolean;
  challenge: string | null;
  code: string;
  locale: 'en' | 'ar';
  /** Translates a key into the reader's language. */
  say: (key: string) => string;
  /** The reason a field was refused, in the reader's words. */
  fieldReasons: (error: unknown) => {[key: string]: string};
  register: (fullName: string, email: string, password: string, locale: 'en' | 'ar', activationCode: string) => Promise<void>;
  signIn: (email: string, password: string, rememberMe: boolean) => Promise<string | null>;
  verifyTwoFactor: (challenge: string, code: string, rememberMe: boolean) => Promise<void>;
  setError: (message: string | null) => void;
  setChallenge: (challenge: string) => void;
  setPassword: (password: string) => void;
  setBusy: (busy: boolean) => void;
}

/**
 * One press of the button, whichever form is on screen.
 *
 * The sign-up door is the administrator's, so its two refusals are named (the code is wrong, or the
 * administrator already exists) and any other field refusal is read out in the reader's words. A
 * vague "something went wrong" is what makes a person retype a password that was never the problem.
 */
export async function submitLogin(input: LoginSubmitInput): Promise<void> {
  const { say, setError, setBusy } = input;
  setBusy(true);
  setError(null);
  try {
    if (input.mode === 'register') return await submitRegister(input);
    if (input.challenge) return await input.verifyTwoFactor(input.challenge, input.code.trim(), input.rememberMe);
    const pending = await input.signIn(input.email.trim(), input.password, input.rememberMe);
    if (pending) {
      input.setChallenge(pending);
      input.setPassword('');
    }
  } catch (err) {
    if (input.mode === 'register') {
      const reason = err instanceof ApiError ? err.fields?.activationCode : undefined;
      if (reason === 'administrator_taken') setError(say('register.adminExists'));
      else if (reason === 'setup_code_wrong') setError(say('register.codeWrong'));
      else setError(Object.values(input.fieldReasons(err))[0] ?? say('errors.unknown'));
      return;
    }
    setError(
      err instanceof ApiError && err.code === 'locked'
        ? say('auth.locked')
        : input.challenge
          ? say('auth.twoFactorInvalid')
          : say('auth.invalid'),
    );
  } finally {
    setBusy(false);
  }
}

/** The administrator's door: the checks the browser can make, then the request that makes the account. */
async function submitRegister(input: LoginSubmitInput): Promise<void> {
  const { say, setError } = input;
  if (input.password.length < 8) { setError(say('register.weak')); return; }
  if (input.password !== input.confirm) { setError(say('register.mismatch')); return; }
  if (!input.activationCode.trim()) { setError(say('register.codeRequired')); return; }
  await input.register(input.fullName.trim(), input.email.trim(), input.password, input.locale, input.activationCode.trim());
}
