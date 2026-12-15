// "Report a problem": collects technical details only. Never questions, answers, titles or anything the user typed.
declare const __APP_VERSION__: string;
declare const __BUILD_TIME__: string;

export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
export const BUILD_TIME = typeof __BUILD_TIME__ === 'string' ? __BUILD_TIME__ : '';

interface LoggedError {
  at: string;
  message: string;
  stack?: string;
}

const recent: LoggedError[] = [];

export function logError(err: unknown) {
  const e = err instanceof Error ? err : new Error(typeof err === 'string' ? err : JSON.stringify(err));
  recent.push({ at: new Date().toISOString(), message: e.message.slice(0, 300), stack: e.stack?.split('\n').slice(0, 6).join('\n') });
  if (recent.length > 5) recent.shift();
}

let installed = false;
export function installErrorLogging() {
  if (installed) return;
  installed = true;
  addEventListener('error', e => logError(e.error ?? e.message));
  addEventListener('unhandledrejection', e => logError(e.reason));
}

/** Page name only: ids in the address are random and say nothing about the user, but they aren't useful either. */
function pageName(): string {
  return location.hash.replace(/^#\/?/, '').split('/')[0] || 'home';
}

export async function problemReport(extra?: unknown): Promise<string> {
  if (extra) logError(extra);
  let persisted = 'unknown';
  let quota = '';
  try {
    persisted = String((await navigator.storage?.persisted?.()) ?? 'unknown');
    const est = await navigator.storage?.estimate?.();
    if (est?.usage !== undefined && est.quota) quota = `${(est.usage / 1e6).toFixed(1)} MB used of ${(est.quota / 1e6).toFixed(0)} MB`;
  } catch {
    /* ignore */
  }
  const lines = [
    'Mashq problem report',
    `Version: ${APP_VERSION}${BUILD_TIME ? ` (built ${BUILD_TIME})` : ''}`,
    `Page: ${pageName()}`,
    `Browser: ${navigator.userAgent}`,
    `Screen: ${screen.width}×${screen.height}, window ${innerWidth}×${innerHeight}, pixel ratio ${devicePixelRatio}`,
    `Language: ${navigator.language}`,
    `Online: ${navigator.onLine}`,
    `Storage kept safe: ${persisted}${quota ? `, ${quota}` : ''}`,
    `Theme: ${document.documentElement.dataset.theme ?? 'system'}, text size: ${document.documentElement.dataset.size ?? 'm'}`,
    '',
    recent.length ? 'Recent errors:' : 'No errors recorded.',
    ...recent.map(e => `- ${e.at} ${e.message}${e.stack ? '\n  ' + e.stack.replace(/\n/g, '\n  ') : ''}`),
    '',
    'What were you doing when it happened?',
    '',
  ];
  return lines.join('\n');
}
