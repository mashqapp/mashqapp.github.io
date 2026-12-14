import { useEffect } from 'preact/hooks';
import { requestPersistentStorage } from './lib/db';
import { Home } from './pages/Home';
import { Import } from './pages/Import';
import { Result } from './pages/Result';
import { Start } from './pages/Start';
import { Take } from './pages/Take';
import { Toasts, useRoute } from './ui';

export function App() {
  const [page, id] = useRoute();
  useEffect(() => {
    requestPersistentStorage();
  }, []);

  let view;
  if (page === 'import') view = <Import />;
  else if (page === 'quiz' && id) view = <Start key={id} id={id} />;
  else if (page === 'take' && id) view = <Take key={id} id={id} />;
  else if (page === 'result' && id) view = <Result key={id} id={id} />;
  else view = <Home />;

  return (
    <>
      {view}
      <Toasts />
    </>
  );
}
