import { useEffect, useState } from 'preact/hooks';
import { t } from '../strings';
import { db, getSetting, newId, nextAttemptNumber, setSetting } from '../lib/db';
import { applyCorrections } from '../lib/corrections';
import { doubleCheckPrompt } from '../lib/prompts';
import type { Attempt, Quiz } from '../lib/types';
import { copyWithToast, fmtTime, go, Header, toast } from '../ui';

type TimerChoice = 'per60' | 'per30' | 'per90' | 'none';
interface StartPrefs {
  mode: 'test' | 'practice';
  timer: TimerChoice;
  shuffle: boolean;
}
const DEFAULT_PREFS: StartPrefs = { mode: 'test', timer: 'per60', shuffle: false };

function shuffled(n: number): number[] {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function Start({ id }: { id: string }) {
  const [quiz, setQuiz] = useState<Quiz | null | undefined>(undefined);
  const [prefs, setPrefs] = useState<StartPrefs>(DEFAULT_PREFS);
  const [active, setActive] = useState<Attempt | undefined>();
  const [fixes, setFixes] = useState('');

  useEffect(() => {
    (async () => {
      setQuiz((await db.quizzes.get(id)) ?? null);
      setPrefs({ ...DEFAULT_PREFS, ...(await getSetting<Partial<StartPrefs>>('start', {})) });
      setActive(await db.attempts.where({ quiz_id: id, status: 'active' }).first());
    })();
  }, [id]);

  if (quiz === undefined) return <Header />;
  if (quiz === null)
    return (
      <>
        <Header />
        <main class="page">
          <p>{t.start.notHere}</p>
          <a class="btn" href="#/">
            {t.common.home}
          </a>
        </main>
      </>
    );

  const n = quiz.questions.length;
  const limit =
    quiz.time_limit && prefs.timer === 'per60'
      ? quiz.time_limit
      : prefs.timer === 'none'
        ? 0
        : n * { per30: 30, per60: 60, per90: 90 }[prefs.timer];
  const update = (p: Partial<StartPrefs>) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    setSetting('start', next);
  };

  const begin = async () => {
    const attempt: Attempt = {
      id: newId(),
      quiz_id: quiz.id,
      attempt: await nextAttemptNumber(quiz.id),
      mode: prefs.mode,
      started: new Date().toISOString(),
      seconds: 0,
      ...(limit ? { time_limit: limit } : {}),
      order: prefs.shuffle ? shuffled(n) : [...Array(n).keys()],
      answers: {},
      flags: [],
      total: n,
      status: 'active',
    };
    await db.attempts.add(attempt);
    go('take', attempt.id);
  };

  return (
    <>
      <Header />
      <main class="page narrow">
        <a class="back" href="#/">
          {t.common.backToQuizzes}
        </a>
        <section class="card">
          <h1>{quiz.title}</h1>
          {quiz.subtitle && <p class="muted">{quiz.subtitle}</p>}
          <p class="muted">{t.start.summary(n, limit ? fmtTime(limit) : null)}</p>

          {active && (
            <div class="notice">
              {t.start.unfinished}
              <button class="btn primary" onClick={() => go('take', active.id)}>
                {t.start.resumeIt}
              </button>
            </div>
          )}

          <fieldset class="choice">
            <legend>{t.start.mode}</legend>
            <label class={prefs.mode === 'test' ? 'on' : ''}>
              <input type="radio" name="mode" checked={prefs.mode === 'test'} onChange={() => update({ mode: 'test' })} />
              <b>{t.start.test}</b>
              <span>{t.start.testHelp}</span>
            </label>
            <label class={prefs.mode === 'practice' ? 'on' : ''}>
              <input type="radio" name="mode" checked={prefs.mode === 'practice'} onChange={() => update({ mode: 'practice' })} />
              <b>{t.start.practice}</b>
              <span>{t.start.practiceHelp}</span>
            </label>
          </fieldset>

          <label class="field">
            <span>{t.start.timer}</span>
            <select value={prefs.timer} onChange={e => update({ timer: (e.target as HTMLSelectElement).value as TimerChoice })}>
              <option value="per60">{quiz.time_limit ? t.start.timerQuiz(fmtTime(quiz.time_limit)) : t.start.timer60}</option>
              <option value="per30">{t.start.timer30}</option>
              <option value="per90">{t.start.timer90}</option>
              <option value="none">{t.start.timerNone}</option>
            </select>
          </label>

          <label class="check">
            <input type="checkbox" checked={prefs.shuffle} onChange={e => update({ shuffle: (e.target as HTMLInputElement).checked })} />
            {t.start.shuffle}
          </label>

          <button class="btn primary big full" onClick={begin}>
            {active ? t.start.startNew : t.start.start}
          </button>
        </section>

        {quiz.questions.some(q => q.answer !== null) && (
          <section class="card">
            <h2>{t.doubleCheck.button}</h2>
            <p class="muted small">{t.doubleCheck.help}</p>
            <button class="btn" onClick={() => copyWithToast(doubleCheckPrompt(quiz.questions.filter(q => q.answer !== null)), t.doubleCheck.copied)}>
              {t.doubleCheck.button}
            </button>
            <details class="more">
              <summary>{t.doubleCheck.applyTitle}</summary>
              <p class="muted small">{t.doubleCheck.applyHelp}</p>
              <textarea class="paste short" value={fixes} onInput={e => setFixes((e.target as HTMLTextAreaElement).value)} spellcheck={false} aria-label={t.doubleCheck.applyTitle} />
              <button
                class="btn primary"
                onClick={async () => {
                  const r = applyCorrections(quiz, fixes);
                  if (r.kind === 'all-correct') return toast(t.doubleCheck.allCorrect);
                  if (r.kind === 'none') return toast(t.doubleCheck.nothingApplied);
                  await db.quizzes.put(r.quiz);
                  setQuiz(r.quiz);
                  setFixes('');
                  toast(t.doubleCheck.applied(r.numbers));
                }}
              >
                {t.doubleCheck.apply}
              </button>
            </details>
          </section>
        )}
      </main>
    </>
  );
}
