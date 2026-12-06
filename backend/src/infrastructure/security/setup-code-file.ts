import { chmod, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** Writes the first-run setup code to a file only the server user can read. The code is never put in the logs. */
export async function writeSetupCodeFile(path: string, code: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await writeFile(path, `${code}\n`, { mode: 0o600 });
  await chmod(path, 0o600);
}

/** Removes the file once the Administrator account is claimed, so the code is not left behind. */
export async function removeSetupCodeFile(path: string): Promise<void> {
  await rm(path, { force: true });
}
