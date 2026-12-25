import type { FunctionComponent } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { loadAppearance } from '../lib/appearance';
import { type Test, useTest } from '../lib/engine';
import { skinOf } from '../skins';
import { t } from '../strings';
import { Header } from '../ui';

/** Opens a test in the chosen skin. The engine does the work; the skin draws it. */
export function Take({ id }: { id: string }) {
  const test = useTest(id);
  const [skin, setSkin] = useState<{ id: string; View: FunctionComponent<{ test: Test }> } | null>(null);
  const [failed, setFailed] = useState<unknown>(null);

  useEffect(() => {
    (async () => {
      const chosen = skinOf((await loadAppearance()).skin);
      setSkin({ id: chosen.id, View: (await chosen.load()).default });
    })().catch(setFailed);
  }, []);

  if (failed) throw failed; // the error screen offers a reload; answers are already saved
  if (test === 'missing')
    return (
      <>
        <Header />
        <main class="page">
          <p>{t.take.notHere}</p>
          <a class="btn" href="#/">
            {t.common.home}
          </a>
        </main>
      </>
    );
  if (test === 'loading' || !skin) return <Header />;
  return (
    <div class={'skin skin-' + skin.id}>
      <skin.View test={test} />
    </div>
  );
}
