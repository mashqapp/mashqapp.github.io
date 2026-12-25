import { useEffect, useState } from 'preact/hooks';
import { canVibrate, type Feel, loadFeel, play, saveFeel } from '../lib/feel';
import { loadNudges } from '../lib/nudges';
import { DEFAULT_APPEARANCE, loadAppearance, saveAppearance, type Appearance, type Size, type Theme } from '../lib/appearance';
import { APP_VERSION, BUILD_TIME, problemReport } from '../lib/report';
import { FEEDBACK_URL } from '../links';
import { SkinPicker, ThemePicker } from './LookPicker';
import { t } from '../strings';
import { copyWithToast, fmtDate, Header, Rich } from '../ui';

export function Settings() {
  const [a, setA] = useState<Appearance>(DEFAULT_APPEARANCE);
  const [feel, setFeel] = useState<Feel | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);

  const [ready, setReady] = useState(false);
  const [lastExport, setLastExport] = useState<string | undefined>();

  useEffect(() => {
    loadAppearance().then(v => {
      setA(v);
      setReady(true);
    });
    loadFeel().then(setFeel);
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

  const updateFeel = (p: Partial<Feel>) => {
    const next = { ...feel!, ...p };
    setFeel(next);
    saveFeel(next);
    if (p.sound) play('right'); // hear what was turned on
  };

  const modes: [Theme, string][] = [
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
          <ThemePicker value={a.look} onChange={look => update({ look })} />
          <fieldset class="segmented">
            <legend>{t.settings.mode}</legend>
            <div class="seg">
              {modes.map(([v, label]) => (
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

        {feel && (
          <section class="card">
            <h2>{t.settings.feel}</h2>
            <label class="check">
              <input type="checkbox" checked={feel.sound} onChange={e => updateFeel({ sound: (e.target as HTMLInputElement).checked })} />
              {t.settings.sound}
            </label>
            {canVibrate() && (
              <label class="check">
                <input type="checkbox" checked={feel.vibrate} onChange={e => updateFeel({ vibrate: (e.target as HTMLInputElement).checked })} />
                {t.settings.vibrate}
              </label>
            )}
          </section>
        )}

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
          <div class="row wrap help-links">
            <a class="btn" href="#/guide">
              {t.settings.guideAgain}
            </a>
            <a class="btn" href="/help/">
              {t.settings.helpPages}
            </a>
            {FEEDBACK_URL && (
              <a class="btn" href={FEEDBACK_URL} target="_blank" rel="noopener noreferrer">
                {t.settings.feedback}
              </a>
            )}
          </div>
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
