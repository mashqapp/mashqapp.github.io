import { useEffect } from 'preact/hooks';
import { useErrorBoundary } from 'preact/hooks';
import { loadAppearance } from './lib/appearance';
import { requestPersistentStorage } from './lib/db';
import { installErrorLogging, logError, problemReport } from './lib/report';
import { Home } from './pages/Home';
import { Import } from './pages/Import';
import { Result } from './pages/Result';
import { Settings } from './pages/Settings';
import { Start } from './pages/Start';
import { Take } from './pages/Take';
import { t } from './strings';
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

export function App() {
  const [page, id] = useRoute();
  const [error, resetError] = useErrorBoundary(err => logError(err));

  useEffect(() => {
    installErrorLogging();
    requestPersistentStorage();
    loadAppearance();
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
  else if (page === 'settings') view = <Settings />;
  else view = <Home />;

  return (
    <>
      {view}
      <Toasts />
    </>
  );
}
