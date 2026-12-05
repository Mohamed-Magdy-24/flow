// Passwords that appear at the top of public breach and guessing lists. Compared in lower case, after the
// trailing digits and symbols are dropped (so "password123!" matches "password"). Kept short on purpose:
// it is a floor against the obvious choices, not a breach database.
export const COMMON_PASSWORDS: ReadonlySet<string> = new Set([
  '1234', '12345', '123456', '1234567', '12345678', '123456789', '1234567890', '123123', '111111', '000000',
  '654321', '666666', '121212', '112233', '11111111', '00000000', '87654321', '1q2w3e4r', '1qaz2wsx', 'qwerty',
  'qwerty123', 'qwertyuiop', 'qwe123', 'asd123', 'zxc123', 'zaq1zaq1', 'q1w2e3r4', '1234qwer', 'asdfgh', 'asdfghjk',
  'zxcvbnm', 'abc123', 'abcd1234', 'abcdef', 'abcdefg', 'password', 'passw0rd', 'p@ssw0rd', 'p@ssword', 'passpass',
  'password1', 'password12', 'pass1234', 'pass123', 'mypassword', 'letmein', 'letmein1', 'welcome', 'welcome1',
  'welcome123', 'admin', 'admin123', 'administrator', 'root', 'toor', 'system', 'guest', 'default', 'changeme',
  'test', 'test123', 'test1234', 'login', 'access', 'hello', 'hello123', 'iloveyou', 'loveme', 'love', 'lovely',
  'monkey', 'monkey123', 'dragon', 'dragon123', 'master', 'master1', 'sunshine', 'sunshine1', 'princess', 'football',
  'football1', 'baseball', 'baseball1', 'soccer', 'hockey', 'michael', 'michael1', 'jessica', 'jordan', 'harley',
  'ranger', 'tigger', 'buster', 'pepper', 'cheese', 'banana', 'orange', 'flower', 'flower1', 'batman', 'superman',
  'ninja', 'mustang', 'starwars', 'starwars1', 'shadow', 'trustno1', 'freedom', 'whatever', 'secret', 'secret123',
  'computer', 'internet', 'qazwsx', 'zaq12wsx', 'hottie', 'egypt', 'egypt123', 'cairo', 'masr', 'misr',
  'company', 'office', 'factory', 'flow', 'flowapp', 'docflow', 'manager', 'accountant', 'finance', 'treasury',
]);

/** True when the password, ignoring trailing digits and symbols and case, is on the common list. */
export function isCommonPassword(password: string): boolean {
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) return true;
  const stem = lower.replace(/[^a-z]+$/u, '');
  return stem.length > 0 && COMMON_PASSWORDS.has(stem);
}
