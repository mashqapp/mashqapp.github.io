import type { FunctionComponent } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { useErrorBoundary } from 'preact/hooks';
import { loadAppearance } from './lib/appearance';
import { requestPersistentStorage } from './lib/db';
import { loadMath } from './lib/rich';
import { installErrorLogging, logError, problemReport } from './lib/report';
import { Aggregate } from './pages/Aggregate';
import { Ask } from './pages/Ask';
import { Data } from './pages/Data';
import { Guide } from './pages/Guide';
import { Home } from './pages/Home';
import { Import } from './pages/Import';
import { Library } from './pages/Library';
import { Mistakes } from './pages/Mistakes';
import { Progress } from './pages/Progress';
import { Result } from './pages/Result';
import { Settings } from './pages/Settings';
import { Shared } from './pages/Shared';
import { Start } from './pages/Start';
import { Take } from './pages/Take';
import { t } from './strings';
import { UpdateBar } from './UpdateBar';
import { copyWithToast, Header, Toasts, useRoute } from './ui';

function ErrorScreen({ error, reset }: { error: unknown; reset: () => void }) {
  return (
    <>
      <Header />
      <main class="page narrow">
        <section class="card" role="alert">
          <h1>{t.error.title}</h1>
          <p>{t.error.body}</p>
          <div class="row wrap">
            <button class="btn primary" onClick={() => location.reload()}>
              {t.error.reload}
            </button>
            <a
              class="btn"
              href="#/"
              onClick={() => {
                reset();
              }}
            >
              {t.error.home}
            </a>
            <button class="btn ghost" onClick={async () => copyWithToast(await problemReport(error), t.settings.reportCopied)}>
              {t.error.report}
            </button>
          </div>
        </section>
      </main>
    </>
  );
}

/** Rarely opened, so it loads when asked for. */
function PrintPage({ id }: { id: string }) {
  const [View, setView] = useState<FunctionComponent<{ id: string }> | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  useEffect(() => {
    import('./pages/Print').then(m => setView(() => m.default), setFailed);
  }, []);
  if (failed) throw failed;
  return View ? <View id={id} /> : <Header />;
}

export function App() {
  const [page, id] = useRoute();
  const [error, resetError] = useErrorBoundary(err => logError(err));

  useEffect(() => {
    installErrorLogging();
    requestPersistentStorage();
    loadAppearance();
    // Fetch the maths renderer quietly once the first screen is up, so it's ready by the time questions are pasted.
    const idle = (cb: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 5000 }) : setTimeout(cb, 2500));
    const timer = setTimeout(() => idle(() => loadMath()), 1500);
    return () => clearTimeout(timer);
  }, []);
  // Moving to another page clears a previous crash.
  useEffect(() => {
    if (error) resetError();
  }, [page, id]);

  let view;
  if (error) view = <ErrorScreen error={error} reset={resetError} />;
  else if (page === 'import') view = <Import />;
  else if (page === 'quiz' && id) view = <Start key={id} id={id} />;
  else if (page === 'take' && id) view = <Take key={id} id={id} />;
  else if (page === 'result' && id) view = <Result key={id} id={id} />;
  else if (page === 'print' && id) view = <PrintPage key={id} id={id} />;
  else if (page === 'settings') view = <Settings />;
  else if (page === 'guide') view = <Guide />;
  else if (page === 'data') view = <Data />;
  else if (page === 's' && id) view = <Shared key={id} payload={id} />;
  else if (page === 'ask') view = <Ask />;
  else if (page === 'library') view = <Library />;
  else if (page === 'progress') view = <Progress />;
  else if (page === 'mistakes') view = <Mistakes />;
  else if (page === 'aggregate') view = <Aggregate key={id} id={id} />;
  else view = <Home />;

  return (
    <>
      {view}
      <UpdateBar page={page} />
      <Toasts />
    </>
  );
}
