import { useEffect, useState } from 'preact/hooks';
import { t } from '../strings';
import { db, getSetting, setSetting } from '../lib/db';
import { breakdown, gradeable } from '../lib/grade';
import { explainErrorsPrompt } from '../lib/prompts';
import type { Attempt, Quiz } from '../lib/types';
import { copyWithToast, fmtTime, go, Header, Rich, toast } from '../ui';

const L = (i: number) => 'ABCDEF'[i];
type Filter = 'all' | 'wrong' | 'skipped' | 'marked';

export function Result({ id }: { id: string }) {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [att, setAtt] = useState<Attempt | null>(null);
  const [missing, setMissing] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [incSkipped, setIncSkipped] = useState(true);
  const [similar, setSimilar] = useState(true);

  useEffect(() => {
    (async () => {
      const a = await db.attempts.get(id);
      const q = a && (await db.quizzes.get(a.quiz_id));
      if (!a || !q) return setMissing(true);
      setAtt(a);
      setQuiz(q);
      const p = await getSetting('errorsPrompt', { incSkipped: true, similar: true });
      setIncSkipped(p.incSkipped);
      setSimilar(p.similar);
    })();
  }, [id]);

  if (missing)
    return (
      <>
        <Header />
        <main class="page">
          <p>{t.result.notHere}</p>
          <a class="btn" href="#/">
            {t.common.home}
          </a>
        </main>
      </>
    );
  if (!quiz || !att) return <Header />;

  const b = breakdown(quiz, att);
  const graded = att.graded ?? b.correct + b.wrong + b.skipped;
  const pct = graded ? Math.round((b.correct / graded) * 100) : 0;
  const flags = new Set(att.flags ?? []);
  const mood = pct >= 80 ? 'great' : pct >= 50 ? 'ok' : 'low';
  const errorsCount = b.wrong + (incSkipped ? b.skipped : 0);

  const list = att.order
    .map((qi, pos) => ({ qi, pos, q: quiz.questions[qi], choice: att.answers[qi]?.choice ?? null }))
    .filter(({ q, choice, qi }) => {
      if (filter === 'wrong') return gradeable(q) && choice !== null && choice !== q.answer;
      if (filter === 'skipped') return choice === null;
      if (filter === 'marked') return flags.has(qi);
      return true;
    });

  const copyErrors = () => {
    setSetting('errorsPrompt', { incSkipped, similar });
    const text = explainErrorsPrompt(quiz, att, incSkipped, similar ? Math.min(10, Math.max(3, errorsCount)) : 0);
    if (!text) return toast(t.result.noMistakes);
    copyWithToast(text, t.result.mistakesCopied);
  };

  return (
    <>
      <Header />
      <main class="page">
        <a class="back" href="#/">
          {t.common.backToQuizzes}
        </a>
        <section class={'card score ' + mood}>
          <h1>{quiz.title}</h1>
          <div class="score-main">
            <div class="ring" style={{ '--p': pct } as never} role="img" aria-label={t.result.percentAria(pct)}>
              <span>{pct}%</span>
            </div>
            <div>
              <div class="big-score">
                {b.correct}
                <small>/{graded}</small>
              </div>
              <p class="muted small">{t.result.meta(att.mode === 'practice', att.attempt, fmtTime(att.seconds), graded ? fmtTime(att.seconds / Math.max(1, b.correct + b.wrong)) : null)}</p>
            </div>
          </div>
          <div class="stats four">
            <div class="good">
              <b>{b.correct}</b>
              <span>{t.result.correct}</span>
            </div>
            <div class="bad">
              <b>{b.wrong}</b>
              <span>{t.result.wrong}</span>
            </div>
            <div>
              <b>{b.skipped}</b>
              <span>{t.result.skipped}</span>
            </div>
            {b.ungraded > 0 && (
              <div>
                <b>{b.ungraded}</b>
                <span>{t.result.notScored}</span>
              </div>
            )}
          </div>

          {b.wrong + b.skipped > 0 && (
            <div class="errors-box">
              <h2>{t.result.learnTitle}</h2>
              <p class="muted small">{t.result.learnHelp(similar)}</p>
              <label class="check">
                <input type="checkbox" checked={incSkipped} onChange={e => setIncSkipped((e.target as HTMLInputElement).checked)} />
                {t.result.includeSkipped}
              </label>
              <label class="check">
                <input type="checkbox" checked={similar} onChange={e => setSimilar((e.target as HTMLInputElement).checked)} />
                {t.result.askSimilar}
              </label>
              <button class="btn primary" onClick={copyErrors} disabled={errorsCount === 0}>
                {t.result.copyMistakes(errorsCount)}
              </button>
            </div>
          )}

          <div class="row wrap">
            <button class="btn" onClick={() => go('quiz', quiz.id)}>
              {t.result.retake}
            </button>
            <a class="btn ghost" href="#/">
              {t.result.newQuestions}
            </a>
          </div>
        </section>

        <div class="tabs" role="tablist">
          {(
            [
              ['all', t.result.tabAll(att.order.length)],
              ['wrong', t.result.tabWrong(b.wrong)],
              ['skipped', t.result.tabSkipped(b.skipped)],
              ...(flags.size ? [['marked', t.result.tabMarked(flags.size)]] : []),
            ] as [Filter, string][]
          ).map(([f, label]) => (
            <button role="tab" aria-selected={filter === f} class={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
              {label}
            </button>
          ))}
        </div>

        <ol class="questions review">
          {list.length === 0 && <li class="muted empty">{t.result.nothingHere}</li>}
          {list.map(({ qi, pos, q, choice }) => {
            const ok = gradeable(q);
            const status = !ok ? 'ungraded' : choice === null ? 'skipped' : choice === q.answer ? 'right' : 'wrong';
            return (
              <li key={qi} class={'card question ' + status}>
                <div class="q-top">
                  <span class="q-num">{pos + 1}</span>
                  <span class={'tag ' + status}>{t.result.status[status]}</span>
                </div>
                <Rich as="div" class="q-text" text={q.q} />
                {q.image && <img class="q-img" src={q.image} alt="" loading="lazy" />}
                <div class="options static">
                  {q.options.map((o, i) => {
                    let cls = 'option';
                    if (ok && i === q.answer) cls += ' right';
                    else if (i === choice) cls += ' wrong';
                    return (
                      <div key={i} class={cls}>
                        <span class="letter">{L(i)}</span>
                        <Rich class="opt-text" text={o} />
                        {i === choice && <span class="you">{t.result.yourAnswer}</span>}
                      </div>
                    );
                  })}
                </div>
                {q.explanation && <Rich as="div" class="explain" text={q.explanation} />}
              </li>
            );
          })}
        </ol>
      </main>
    </>
  );
}
