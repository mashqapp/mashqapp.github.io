import { useEffect, useState } from 'preact/hooks';
import { loadNudges } from '../lib/nudges';
import { DEFAULT_APPEARANCE, loadAppearance, saveAppearance, type Appearance, type Size, type Theme } from '../lib/appearance';
import { APP_VERSION, BUILD_TIME, problemReport } from '../lib/report';
import { SkinPicker } from './SkinPicker';
import { t } from '../strings';
import { copyWithToast, fmtDate, Header, Rich } from '../ui';

export function Settings() {
  const [a, setA] = useState<Appearance>(DEFAULT_APPEARANCE);
  const [persisted, setPersisted] = useState<boolean | null>(null);

  const [ready, setReady] = useState(false);
  const [lastExport, setLastExport] = useState<string | undefined>();

  useEffect(() => {
    loadAppearance().then(v => {
      setA(v);
      setReady(true);
    });
    loadNudges().then(n => setLastExport(n.lastExport));
    navigator.storage?.persisted?.().then(setPersisted, () => setPersisted(false));
  }, []);

  // Functional update: two quick taps must not overwrite each other.
  const update = (p: Partial<Appearance>) =>
    setA(prev => {
      const next = { ...prev, ...p };
      saveAppearance(next);
      return next;
    });

  const themes: [Theme, string][] = [
    ['system', t.settings.themeSystem],
    ['light', t.settings.themeLight],
    ['dark', t.settings.themeDark],
  ];
  const sizes: Size[] = ['s', 'm', 'l', 'xl'];

  if (!ready) return <Header />;

  return (
    <>
      <Header />
      <main class="page narrow">
        <a class="back" href="#/">
          {t.common.backToQuizzes}
        </a>
        <h1>{t.settings.title}</h1>

        <section class="card">
          <h2>{t.settings.appearance}</h2>
          <fieldset class="segmented">
            <legend>{t.settings.theme}</legend>
            <div class="seg">
              {themes.map(([v, label]) => (
                <label class={a.theme === v ? 'on' : ''}>
                  <input type="radio" name="theme" checked={a.theme === v} onChange={() => update({ theme: v })} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset class="segmented">
            <legend>{t.settings.textSize}</legend>
            <div class="seg">
              {sizes.map(v => (
                <label class={a.size === v ? 'on' : ''}>
                  <input type="radio" name="size" checked={a.size === v} onChange={() => update({ size: v })} />
                  {t.settings.sizes[v]}
                </label>
              ))}
            </div>
          </fieldset>
          <Rich as="div" class="settings-preview" text={t.settings.preview} />
          <SkinPicker value={a.skin} onChange={skin => update({ skin })} />
        </section>

        <section class="card">
          <h2>{t.settings.data}</h2>
          <p class="muted">{t.settings.dataHelp}</p>
          {persisted !== null && <p class="small">{persisted ? t.settings.storageSafe : t.settings.storageMaybe}</p>}
          <p class="small">{lastExport ? t.settings.lastExport(fmtDate(lastExport)) : t.settings.neverExported}</p>
          <a class="btn" href="#/data">
            {t.settings.dataOpen}
          </a>
        </section>

        <section class="card">
          <h2>{t.settings.help}</h2>
          <p class="muted small">{t.settings.reportHelp}</p>
          <button class="btn" onClick={async () => copyWithToast(await problemReport(), t.settings.reportCopied)}>
            {t.settings.report}
          </button>
          <p class="muted small version">
            {t.settings.version(APP_VERSION)}
            {BUILD_TIME ? ` · ${BUILD_TIME}` : ''}
          </p>
        </section>
      </main>
    </>
  );
}
