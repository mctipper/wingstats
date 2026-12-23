import { version } from '../package.json';

/**
 * Logs the running version so a deployment can be confirmed from the browser
 * console. Read from package.json so the number has a single source of truth;
 * the named import keeps the rest of that file out of the bundle.
 */
export function logAppVersion(): void {
  console.log(`Wingstats v${version}`);
}
