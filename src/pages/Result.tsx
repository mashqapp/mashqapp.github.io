import { useEffect, useState } from 'preact/hooks';
import { t } from '../strings';
import { changeQuiz, db, getSetting, setSetting } from '../lib/db';
import { breakdown, gradeable, isDefaultMarking, isDisputed, markedScore, markingOf } from '../lib/grade';
import { doubleCheckPrompt, explainErrorsPrompt } from '../lib/prompts';
import type { Attempt, Question, Quiz } from '../lib/types';
import { plain } from '../lib/rich';
import { celebration, justHandedIn, play } from '../lib/feel';
import { isRetest } from '../lib/mistakes';
import { finishedCount, loadNudges, shareDue, updateNudges } from '../lib/nudges';
import { answerTimes, pace } from '../lib/stats';
import { Insights } from './Insights';
import { ScoreCardDialog } from './ScoreCardDialog';
import { copyWithToast, fmtTime, go, Header, Rich, toast, Verdict } from '../ui';

const L = (i: number) => 'ABCDEF'[i];
type Filter = 'all' | 'wrong' | 'skipped' | 'marked' | 'slow' | 'fast';

export function Result({ id }: { id: string }) {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [att, setAtt] = useState<Attempt | null>(null);
  const [missing, setMissing] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [incSkipped, setIncSkipped] = useState(true);
  const [similar, setSimilar] = useState(true);
  const [disputing, setDisputing] = useState<number | null>(null);
  const [shareNudge, setShareNudge] = useState(false);
  const [cheer, setCheer] = useState<ReturnType<typeof celebration>>(null);
  const [card, setCard] = useState(false);

  useEffect(() => {
    (async () => {
      const a = await db.attempts.get(id);
      const q = a && (await db.quizzes.get(a.quiz_id));
      if (!a || !q) return setMissing(true);
      if (justHandedIn(a.id) && a.graded) {
        const earlier = (await db.attempts.where('quiz_id').equals(q.id).toArray()).filter(x => x.id !== a.id && x.status === 'done' && x.graded);
        const percent = (x: Attempt) => Math.round(((x.score ?? 0) / x.graded!) * 100);
        const won = celebration(percent(a), a.graded, earlier.map(percent));
        setCheer(won);
        if (won) play('finish', 0.35);
      }
      setAtt(a);
      setQuiz(q);
      const p = await getSetting('errorsPrompt', { incSkipped: true, similar: true });
      setIncSkipped(p.incSkipped);
      // Shown once, ever, after the third finished test. Marked as shown straight away so it never comes back.
      if (a.status === 'done' && shareDue(await finishedCount(), await loadNudges())) {
        setShareNudge(true);
        updateNudges(s => ({ ...s, shareShown: true }));
      }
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

  const times = answerTimes(att);
  const speed = pace(quiz, att);

  const list = att.order
    .map((qi, pos) => ({ qi, pos, q: quiz.questions[qi], choice: att.answers[qi]?.choice ?? null }))
    .filter(({ q, choice, qi }) => {
      if (filter === 'wrong') return gradeable(q) && choice !== null && choice !== q.answer;
      if (filter === 'skipped') return choice === null;
      if (filter === 'marked') return flags.has(qi);
      if (filter === 'slow') return !!speed?.slowRight.includes(qi);
      if (filter === 'fast') return !!speed?.fastWrong.includes(qi);
      return true;
    });

  /** Change one question's answer key (or leave it out), then re-score every finished attempt of this quiz. */
  const changeKey = async (qi: number, change: (q: Question) => Question) => {
    const next = await changeQuiz(quiz.id, old => ({ ...old, questions: old.questions.map((q, i) => (i === qi ? change(q) : q)) }));
    if (!next) return setMissing(true);
    setAtt((await db.attempts.get(att.id)) ?? att);
    setQuiz(next);
    setDisputing(null);
    toast(t.result.rescored);
  };
  // The key the AI gave is kept once, so "Undo" can always restore it.
  const remember = (q: Question) => ('key_was' in (q.extra ?? {}) ? q.extra! : { ...(q.extra ?? {}), key_was: q.answer });
  const setKey = (qi: number, answer: number) =>
    changeKey(qi, q => {
      const { disputed: _, ...extra } = remember(q);
      return { ...q, answer, extra };
    });
  const dispute = (qi: number) => changeKey(qi, q => ({ ...q, extra: { ...remember(q), disputed: true } }));
  const undoKey = (qi: number) =>
    changeKey(qi, q => {
      const { key_was, disputed: _, ...extra } = q.extra ?? {};
      return { ...q, answer: key_was as number | null, extra };
    });

  const marking = markingOf(att);
  const marked = !isDefaultMarking(marking) ? markedScore(b, marking) : null;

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
              {cheer && (
                <p class="cheer" role="status">
                  <b>{cheer.kind === 'best' ? t.result.newBest : t.result.highScore}</b>
                  {/* a pen stroke under the words */}
                  <svg viewBox="0 0 120 10" aria-hidden="true">
                    <path d="M3 6C22 2 41 3 58 5s38 3 59-2" pathLength={1} />
                  </svg>
                  {cheer.kind === 'best' && <span>{t.result.before(cheer.was)}</span>}
                </p>
              )}
              {marked && <p class="marks">{t.result.marks(marked.score, marked.max, t.result.markingRule(marking.correct, marking.wrong))}</p>}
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

          {b.wrong > 0 && !isRetest(quiz) && (
            <p class="muted small">
              {t.mistakes.fromResult} <a href="#/mistakes">{t.mistakes.link}</a>
            </p>
          )}

          <div class="row wrap">
            {isRetest(quiz) ? (
              <a class="btn" href="#/mistakes">
                {t.mistakes.backTo}
              </a>
            ) : (
              <button class="btn" onClick={() => go('quiz', quiz.id)}>
                {t.result.retake}
              </button>
            )}
            {graded > 0 && (
              <button class="btn" onClick={() => setCard(true)}>
                {t.card.open}
              </button>
            )}
            <a class="btn ghost" href="#/">
              {t.result.newQuestions}
            </a>
          </div>
        </section>

        {shareNudge && (
          <section class="card nudge" role="status">
            <h2>{t.nudge.shareTitle}</h2>
            <p class="muted small">{t.nudge.shareBody}</p>
            <div class="row wrap">
              <button
                class="btn primary"
                onClick={() => {
                  const url = location.origin + '/';
                  if (typeof navigator.share === 'function') navigator.share({ title: t.appName, text: t.nudge.shareText, url }).catch(() => {});
                  else copyWithToast(`${t.nudge.shareText} ${url}`, t.nudge.linkCopied);
                }}
              >
                {t.nudge.shareGo}
              </button>
              <button class="btn ghost" onClick={() => setShareNudge(false)}>
                {t.nudge.dismiss}
              </button>
            </div>
          </section>
        )}

        <Insights
          quiz={quiz}
          attempt={att}
          pace={speed}
          onShow={f => {
            setFilter(f);
            document.getElementById('review')?.scrollIntoView({ block: 'start' });
          }}
        />

        <div class="tabs" role="tablist" id="review">
          {(
            [
              ['all', t.result.tabAll(att.order.length)],
              ['wrong', t.result.tabWrong(b.wrong)],
              ['skipped', t.result.tabSkipped(b.skipped)],
              ...(flags.size ? [['marked', t.result.tabMarked(flags.size)]] : []),
              ...(speed?.slowRight.length ? [['slow', t.result.tabSlow(speed.slowRight.length)]] : []),
              ...(speed?.fastWrong.length ? [['fast', t.result.tabFast(speed.fastWrong.length)]] : []),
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
            const changed = q.extra && 'key_was' in q.extra;
            const open = disputing === qi;
            return (
              <li key={qi} class={'card question ' + status}>
                <div class="q-top">
                  <span class="q-num">{pos + 1}</span>
                  <span class="row">
                    {times.has(qi) && (
                      <span class="q-time muted small" title={t.result.timeOnQuestion}>
                        <span class="visually-hidden">{t.result.timeOnQuestion}: </span>
                        {fmtTime(times.get(qi)!)}
                      </span>
                    )}
                    <span class={'tag ' + status}>{t.result.status[status]}</span>
                  </span>
                </div>
                <Rich as="div" class="q-text" text={q.q} />
                {q.image && <img class="q-img" src={q.image} alt="" loading="lazy" />}
                {open && <p class="key-help small">{t.result.keyHelp}</p>}
                <div class={'options static' + (open ? ' picking' : '')}>
                  {q.options.map((o, i) => {
                    let cls = 'option';
                    if (ok && i === q.answer) cls += ' right';
                    else if (i === choice) cls += ' wrong';
                    const body = (
                      <>
                        <span class="letter">{L(i)}</span>
                        <Rich class="opt-text" text={o} />
                        {i === choice && <span class="you">{t.result.yourAnswer}</span>}
                        {ok && (i === q.answer || i === choice) && <Verdict right={i === q.answer} />}
                      </>
                    );
                    return open ? (
                      <button key={i} class={cls} aria-label={t.take.optionAria(i, o)} onClick={() => setKey(qi, i)}>
                        {body}
                      </button>
                    ) : (
                      <div key={i} class={cls}>
                        {body}
                      </div>
                    );
                  })}
                </div>
                {choice === null && att.answers[qi]?.removed_option && <p class="key-note small">{t.result.optionGone(plain(att.answers[qi].removed_option))}</p>}
                {q.explanation && <Rich as="div" class="explain" text={q.explanation} />}
                {changed ? (
                  <p class="key-note small">
                    {isDisputed(q) ? t.result.keyDisputed : t.result.keyChanged(q.answer ?? 0)}{' '}
                    <button class="link" onClick={() => undoKey(qi)}>
                      {t.result.undo}
                    </button>
                  </p>
                ) : open ? (
                  <div class="row wrap">
                    <button class="btn ghost" onClick={() => dispute(qi)}>
                      {t.result.notSure}
                    </button>
                    <button class="btn ghost" onClick={() => copyWithToast(doubleCheckPrompt([q]), t.result.askCopied)}>
                      {t.result.askAI}
                    </button>
                    <button class="btn ghost" onClick={() => setDisputing(null)}>
                      {t.result.cancel}
                    </button>
                  </div>
                ) : (
                  q.answer !== null && (
                    <button class="link small key-link" onClick={() => setDisputing(qi)}>
                      {t.result.keyWrong}
                    </button>
                  )
                )}
              </li>
            );
          })}
        </ol>
      </main>
      {card && <ScoreCardDialog quiz={quiz} attempt={att} onClose={() => setCard(false)} />}
    </>
  );
}
