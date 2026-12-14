import { useEffect, useState } from 'preact/hooks';
import { db, getSetting, newId, nextAttemptNumber, setSetting } from '../lib/db';
import type { Attempt, Quiz } from '../lib/types';
import { fmtTime, go, Header } from '../ui';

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
          <p>This quiz isn't on this device.</p>
          <a class="btn" href="#/">
            Home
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
          ← Your quizzes
        </a>
        <section class="card">
          <h1>{quiz.title}</h1>
          {quiz.subtitle && <p class="muted">{quiz.subtitle}</p>}
          <p class="muted">
            {n} questions{limit ? ` · ${fmtTime(limit)} total` : ' · no time limit'}
          </p>

          {active && (
            <div class="notice">
              You have an unfinished attempt.
              <button class="btn primary" onClick={() => go('take', active.id)}>
                Resume it
              </button>
            </div>
          )}

          <fieldset class="choice">
            <legend>Mode</legend>
            <label class={prefs.mode === 'test' ? 'on' : ''}>
              <input type="radio" name="mode" checked={prefs.mode === 'test'} onChange={() => update({ mode: 'test' })} />
              <b>Test</b>
              <span>Answers shown after you submit</span>
            </label>
            <label class={prefs.mode === 'practice' ? 'on' : ''}>
              <input type="radio" name="mode" checked={prefs.mode === 'practice'} onChange={() => update({ mode: 'practice' })} />
              <b>Practice</b>
              <span>See right or wrong after each answer</span>
            </label>
          </fieldset>

          <label class="field">
            <span>Timer</span>
            <select value={prefs.timer} onChange={e => update({ timer: (e.target as HTMLSelectElement).value as TimerChoice })}>
              <option value="per60">{quiz.time_limit ? `As set by the quiz (${fmtTime(quiz.time_limit)})` : '1 minute per question (exam pace)'}</option>
              <option value="per30">30 seconds per question (target pace)</option>
              <option value="per90">1.5 minutes per question</option>
              <option value="none">No time limit</option>
            </select>
          </label>

          <label class="check">
            <input type="checkbox" checked={prefs.shuffle} onChange={e => update({ shuffle: (e.target as HTMLInputElement).checked })} />
            Shuffle question order
          </label>

          <button class="btn primary big full" onClick={begin}>
            {active ? 'Start a new attempt' : 'Start'}
          </button>
        </section>
      </main>
    </>
  );
}
