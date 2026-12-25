import { useEffect, useState } from 'preact/hooks';
import { refreshNow, startOffline } from './lib/offline';
import { t } from './strings';

/** Pages where a reload could interrupt a test or lose something just typed. The bar waits until the student leaves them. */
const BUSY = new Set(['take', 'ask', 'import', 'guide']);

export function UpdateBar({ page }: { page?: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // After the first screen, so saving files for offline doesn't slow it down.
    const go = () => startOffline(() => setReady(true)).catch(() => {});
    const timer = setTimeout(go, 3000);
    return () => clearTimeout(timer);
  }, []);
  const show = ready && !BUSY.has(page ?? '');
  return (
    <div role="status">
      {show && (
        <div class="update-bar">
          <span>{t.update.ready}</span>
          <button class="btn primary" onClick={refreshNow}>
            {t.update.go}
          </button>
        </div>
      )}
    </div>
  );
}
