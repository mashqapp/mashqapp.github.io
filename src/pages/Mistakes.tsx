// The mistake bank: what is due today, a retest whenever the student wants one, and what is still to be learned.
// The rules live in src/lib/mistakes.ts. Kind by rule: being late is never mentioned, "due today" covers it.
import { useEffect, useRef, useState } from 'preact/hooks';
import { db, deleteQuiz, getSetting, setSetting, startRetest } from '../lib/db';
import {
  daysUntil,
  dueNow,
  inSubject,
  isRetest,
  type Mistake,
  mistakeBank,
  type MistakePrefs,
  nextDue,
  readMistakePrefs,
  REVIEW_SIZE,
  subjectsIn,
} from '../lib/mistakes';
import { loadAppearance } from '../lib/appearance';
import { weakTopicsPrompt } from '../lib/prompts';
import type { Attempt, Quiz } from '../lib/types';
import { PaperRule, ruleSeen } from '../skins/paper/Rule';
import { t } from '../strings';
import { copyWithToast, Dialog, go, Header, Rich } from '../ui';

/** Questions listed before "Show all". */
const LIST_SHOWN = 10;

export interface MistakeData {
  bank: Mistake[];
  prefs: MistakePrefs;
  /** A retest that was started and not handed in. */
  active: Attempt | null;
}

export async function loadMistakes(quizzes: Quiz[], attempts: Attempt[]): Promise<MistakeData> {
  const prefs = readMistakePrefs(await getSetting<unknown>('mistakes', null));
  const retests = new Set(quizzes.filter(isRetest).map(q => q.id));
  return {
    prefs,
    bank: mistakeBank(quizzes, attempts, prefs.skipped),
    active: attempts.find(a => a.status === 'active' && retests.has(a.quiz_id)) ?? null,
  };
}

const today = () => new Date().toLocaleDateString([], { day: 'numeric', month: 'short' });

/** Start a retest once, however often the button is tapped. */
function useStart() {
  const busy = useRef(false);
  const [waiting, setWaiting] = useState<(() => void) | null>(null); // Paper's rule is being explained
  const start = async (picked: Mistake[], title: string, mode: Attempt['mode'], told = false) => {
    if (busy.current || !picked.length) return;
    busy.current = true;
    try {
      const paper = mode === 'test' && (await loadAppearance()).skin === 'paper'; // Paper has no Practice
      if (paper && !told && !(await ruleSeen())) return setWaiting(() => () => start(picked, title, mode, true));
      go('take', await startRetest(picked, title, mode, paper));
    } finally {
      busy.current = false;
    }
  };
  return { start, rule: <PaperRule open={!!waiting} onStart={() => waiting?.()} onClose={() => setWaiting(null)} /> };
}

/** Shown on Home and on the mistakes page, only when there is something to do. */
export function DueCard({ data, onDiscard }: { data: MistakeData; onDiscard?: () => void }) {
  const { start, rule } = useStart();
  const { active, bank, prefs } = data;
  if (active) {
    return (
      <section class="card nudge">
        <h2>{t.mistakes.activeTitle}</h2>
        <p class="muted">{t.mistakes.active(active.order.filter(qi => active.answers[qi]?.choice != null).length, active.order.length)}</p>
        <div class="row wrap">
          <button class="btn primary" onClick={() => go('take', active.id)}>
            {t.mistakes.resume}
          </button>
          {onDiscard && (
            <button class="btn ghost" onClick={onDiscard}>
              {t.mistakes.discard}
            </button>
          )}
        </div>
      </section>
    );
  }
  const due = dueNow(bank);
  if (!due.length) return null;
  const picked = due.slice(0, REVIEW_SIZE);
  return (
    <section class="card nudge">
      <h2>{t.mistakes.dueTitle}</h2>
      <p class="muted">{t.mistakes.due(due.length)}</p>
      <button class="btn primary" onClick={() => start(picked, t.mistakes.reviewName(today()), prefs.mode)}>
        {t.mistakes.review(picked.length, due.length)}
      </button>
      {rule}
    </section>
  );
}

export function Mistakes() {
  const [data, setData] = useState<MistakeData | null>(null);
  const [subject, setSubject] = useState<string | null>(null);
  const [count, setCount] = useState(REVIEW_SIZE);
  const [showAll, setShowAll] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const { start, rule } = useStart();

  const load = async () => setData(await loadMistakes(await db.quizzes.toArray(), await db.attempts.toArray()));
  useEffect(() => {
    load();
    const back = () => !document.hidden && load();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);

  if (!data) return <Header />;
  const { bank, prefs, active } = data;
  const setPrefs = async (p: Partial<MistakePrefs>) => {
    await setSetting('mistakes', { ...prefs, ...p });
    await load();
  };

  const subjects = subjectsIn(bank);
  // The chosen subject may be gone after a review or a deleted quiz.
  const chosen = subjects.find(s => s.key === subject) ?? null;
  const pool = inSubject(bank, chosen ? chosen.key : null);
  const picked = pool.slice(0, count || pool.length);
  const next = nextDue(bank);
  const list = showAll ? pool : pool.slice(0, LIST_SHOWN);

  return (
    <>
      <Header />
      <main class="page">
        <a class="back" href="#/">
          {t.common.backToQuizzes}
        </a>
        <h1>{t.mistakes.title}</h1>
        <p class="muted">{bank.length || active ? t.mistakes.intro : t.mistakes.empty}</p>

        <DueCard data={data} onDiscard={() => setDiscarding(true)} />

        {!active && !dueNow(bank).length && next && (
          <section class="card">
            <h2>{t.mistakes.noneDue}</h2>
            <p class="muted">{t.mistakes.next(next.count, next.inDays)}</p>
          </section>
        )}

        {!active && bank.length > 0 && (
          <section class="card">
            <h2>{t.mistakes.retestTitle}</h2>
            <p class="muted small">{t.mistakes.retestHelp}</p>
            <div class="row wrap retest-pick">
              {subjects.length > 1 && (
                <label class="field inline">
                  <span>{t.mistakes.subject}</span>
                  <select
                    value={chosen ? 's:' + chosen.key : ''}
                    onChange={e => {
                      const v = (e.target as HTMLSelectElement).value;
                      setSubject(v ? v.slice(2) : null);
                      setShowAll(false);
                    }}
                  >
                    <option value="">{t.mistakes.all(bank.length)}</option>
                    {subjects.map(s => (
                      <option key={s.key} value={'s:' + s.key}>
                        {t.mistakes.option(s.name ?? t.mistakes.noSubject, s.count)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {pool.length > 10 && (
                <label class="field inline">
                  <span>{t.mistakes.count}</span>
                  <select value={count && count < pool.length ? count : 0} onChange={e => setCount(+(e.target as HTMLSelectElement).value)}>
                    {[10, 20, 50].filter(n => n < pool.length).map(n => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                    <option value={0}>{t.mistakes.countAll(pool.length)}</option>
                  </select>
                </label>
              )}
            </div>
            <fieldset class="segmented">
              <legend>{t.mistakes.mode}</legend>
              <div class="seg">
                {(['practice', 'test'] as const).map(m => (
                  <label key={m} class={prefs.mode === m ? 'on' : ''}>
                    <input type="radio" name="retest-mode" checked={prefs.mode === m} onChange={() => setPrefs({ mode: m })} />
                    {t.mistakes.modes[m]}
                  </label>
                ))}
              </div>
            </fieldset>
            <button class="btn" onClick={() => start(picked, t.mistakes.retestName(chosen?.name ?? null, today()), prefs.mode)}>
              {t.mistakes.start(picked.length)}
            </button>
          </section>
        )}

        {bank.length > 0 && (
          <>
            <section class="card">
              <h2>{t.mistakes.explainTitle}</h2>
              <p class="muted small">{t.mistakes.explainHelp}</p>
              <button class="btn" onClick={() => copyWithToast(weakTopicsPrompt(pool))}>
                {t.mistakes.explainCopy}
              </button>
            </section>
            <section class="card">
              <h2>{t.mistakes.listTitle(pool.length)}</h2>
              <ul class="mistake-list">
                {list.map(m => (
                  <li key={m.ref.quiz + m.ref.q}>
                    <Rich as="div" text={m.question.q} />
                    <p class="muted small">
                      {t.mistakes.times(m.times)} · {t.mistakes.when(daysUntil(m.due))} · <span dir="auto">{m.quizTitle}</span>
                    </p>
                  </li>
                ))}
              </ul>
              {pool.length > list.length && (
                <button class="btn ghost" onClick={() => setShowAll(true)}>
                  {t.mistakes.showAll(pool.length)}
                </button>
              )}
            </section>
          </>
        )}

        <label class="check">
          <input type="checkbox" checked={prefs.skipped} onChange={e => setPrefs({ skipped: (e.target as HTMLInputElement).checked })} />
          {t.mistakes.skipped}
        </label>
        <p class="muted small">{t.mistakes.note}</p>
      </main>
      {rule}
      <Dialog
        open={discarding}
        title={t.mistakes.discardTitle}
        confirm={t.mistakes.discardGo}
        danger
        onCancel={() => setDiscarding(false)}
        onConfirm={async () => {
          setDiscarding(false);
          if (active) await deleteQuiz(active.quiz_id);
          load();
        }}
      >
        <p>{t.mistakes.discardBody}</p>
      </Dialog>
    </>
  );
}
