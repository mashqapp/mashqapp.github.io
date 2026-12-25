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
  const [look, setLook] = useState<string | null>(null);
  const [skin, setSkin] = useState<{ id: string; View: FunctionComponent<{ test: Test }> } | null>(null);
  const [failed, setFailed] = useState<unknown>(null);

  useEffect(() => {
    loadAppearance().then(a => setLook(skinOf(a.skin).id), setFailed);
  }, []);
  // Paper's rule is part of the test, so it is fixed when the test starts: a Paper test always opens in Paper, and
  // choosing Paper in Settings doesn't turn a test already under way into one.
  const paper = typeof test === 'object' ? !!test.att.paper : null;
  useEffect(() => {
    if (paper === null || look === null) return;
    const chosen = skinOf(paper ? 'paper' : look === 'paper' ? 'default' : look);
    chosen.load().then(m => setSkin({ id: chosen.id, View: m.default }), setFailed);
  }, [paper, look]);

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
