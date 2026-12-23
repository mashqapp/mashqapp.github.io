import { Fragment } from 'preact';
import { t } from '../strings';
import { useEffect, useRef, useState } from 'preact/hooks';
import { liveQuery } from 'dexie';
import { db } from '../lib/db';
import { grade, gradeable, moveAnswers } from '../lib/grade';
import { timeOnAnswer } from '../lib/stats';
import type { Attempt, Quiz } from '../lib/types';
import { plain } from '../lib/rich';
import { Dialog, fmtTime, go, Header, Rich, toast, Verdict } from '../ui';

const L = (i: number) => 'ABCDEF'[i];

export function Take({ id }: { id: string }) {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [att, setAtt] = useState<Attempt | null>(null);
  const [missing, setMissing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const attRef = useRef<Attempt | null>(null);
  const quizRef = useRef<Quiz | null>(null); // the questions on screen, which the answers in attRef point at
  const dirty = useRef(false);
  const submitting = useRef(false);

  useEffect(() => {
    (async () => {
      const a = await db.attempts.get(id);
      const q = a && (await db.quizzes.get(a.quiz_id));
      if (!a || !q) return setMissing(true);
      if (a.status === 'done') return go('result', a.id);
      attRef.current = a;
      quizRef.current = q;
      setAtt(a);
      setQuiz(q);
    })();
  }, [id]);

  // The quiz can change under an open test (a correction or a new key in another tab). Show the new questions and
  // keep every answer on the option the student picked.
  useEffect(() => {
    if (!att) return;
    const sub = liveQuery(() => db.quizzes.get(att.quiz_id)).subscribe(fresh => {
      const shown = quizRef.current;
      if (submitting.current || !attRef.current || !shown) return;
      if (!fresh) {
        attRef.current = null; // deleted by the student: don't write the attempt back
        return setMissing(true);
      }
      if (fresh.updated === shown.updated) return;
      const moved = moveAnswers(shown, fresh, attRef.current);
      quizRef.current = fresh;
      setQuiz(fresh);
      if (moved !== attRef.current) update(() => moved, true);
    });
    return () => sub.unsubscribe();
  }, [!!att]);

  const save = async () => {
    if (!attRef.current || !dirty.current) return;
    dirty.current = false;
    await db.attempts.put(attRef.current);
  };

  const update = (fn: (a: Attempt) => Attempt, persistNow = false) => {
    if (!attRef.current) return;
    attRef.current = fn(attRef.current);
    dirty.current = true;
    setAtt(attRef.current);
    if (persistNow) save();
  };

  const submit = async (auto = false) => {
    const shown = quizRef.current;
    const mine = attRef.current;
    if (!shown || !mine || submitting.current) return;
    submitting.current = true;
    const now = new Date().toISOString();
    // Score against the stored quiz, in case its answer key changed since this page opened.
    const done = await db.transaction('rw', db.quizzes, db.attempts, async () => {
      const fresh = (await db.quizzes.get(shown.id)) ?? shown;
      const graded = grade(fresh, { ...moveAnswers(shown, fresh, mine), status: 'done', submitted: now });
      await db.attempts.put(graded);
      await db.quizzes.update(shown.id, { updated: now });
      return graded;
    });
    dirty.current = false;
    attRef.current = done;
    if (auto) toast(t.take.timeUp);
    go('result', done.id);
  };

  // Timer: counts only while the page is open. Saves every 5 s and when the tab is hidden or closed.
  useEffect(() => {
    if (!att) return;
    const t = setInterval(() => {
      if (document.hidden || submitting.current) return;
      update(a => ({ ...a, seconds: a.seconds + 1 }));
      const a = attRef.current!;
      if (a.time_limit && a.seconds >= a.time_limit) submit(true);
      else if (a.seconds % 5 === 0) save();
    }, 1000);
    const flush = () => save();
    document.addEventListener('visibilitychange', flush);
    addEventListener('pagehide', flush);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', flush);
      removeEventListener('pagehide', flush);
      save();
    };
  }, [!!att]);

  if (missing)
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
  if (!quiz || !att) return <Header />;

  const practice = att.mode === 'practice';
  const total = att.order.length;
  const answered = att.order.filter(qi => att.answers[qi]?.choice != null).length;
  const unanswered = total - answered;
  const remaining = att.time_limit ? att.time_limit - att.seconds : null;
  const low = remaining !== null && remaining <= 60;
  const flags = new Set(att.flags ?? []);

  const choose = (qi: number, i: number) => {
    const cur = att.answers[qi]?.choice ?? null;
    if (practice && cur !== null) return; // locked once answered in practice
    const choice = cur === i ? null : i;
    update(a => ({ ...a, answers: { ...a.answers, [qi]: { choice, at_sec: a.seconds, time_sec: timeOnAnswer(a, qi, a.seconds) } } }), true);
  };
  const toggleFlag = (qi: number) =>
    update(a => {
      const f = new Set(a.flags ?? []);
      f.has(qi) ? f.delete(qi) : f.add(qi);
      return { ...a, flags: [...f] };
    }, true);

  const jumpNext = () => {
    const next = att.order.find(qi => att.answers[qi]?.choice == null);
    if (next === undefined) return toast(t.take.allAnswered);
    document.getElementById('q' + next)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  let lastSection: string | undefined;
  const sameOrder = att.order.every((v, i) => v === i);

  return (
    <>
      <Header>
        <div class={'timer' + (low ? ' low' : '')} role="timer" aria-label={remaining !== null ? t.take.timeLeft : t.take.timeSpent}>
          {remaining !== null ? fmtTime(remaining) : fmtTime(att.seconds)}
        </div>
        <button class="btn primary" onClick={() => (unanswered ? setConfirm(true) : submit())}>
          {t.take.submit}
        </button>
      </Header>
      <div class="progress" aria-hidden="true">
        <div style={{ width: `${(answered / total) * 100}%` }} />
      </div>
      <main class="page take">
        <div class="take-head">
          <h1>{quiz.title}</h1>
          <p class="muted small">
            {t.take.modeLine(practice, answered, total)}
            {unanswered > 0 && answered > 0 && (
              <>
                {' · '}
                <button class="link" onClick={jumpNext}>
                  {t.take.nextUnanswered}
                </button>
              </>
            )}
          </p>
        </div>
        <ol class="questions">
          {att.order.map((qi, pos) => {
            const q = quiz.questions[qi];
            const choice = att.answers[qi]?.choice ?? null;
            const reveal = practice && choice !== null;
            const ok = gradeable(q);
            const short = q.options.every(o => o.length <= 28);
            const header = sameOrder && q.section && q.section !== lastSection ? q.section : null;
            lastSection = q.section;
            return (
              <Fragment key={qi}>
                {header && <li class="section-title" aria-hidden="true">{header}</li>}
                <li id={'q' + qi} class={'card question' + (flags.has(qi) ? ' flagged' : '')}>
                  <div class="q-top">
                    <span class="q-num">{pos + 1}</span>
                    <button class={'flag' + (flags.has(qi) ? ' on' : '')} onClick={() => toggleFlag(qi)} aria-pressed={flags.has(qi)} title={t.take.markTitle}>
                      {flags.has(qi) ? t.take.marked : t.take.mark}
                    </button>
                  </div>
                  <Rich as="div" class="q-text" text={q.q} />
                  {q.image && <img class="q-img" src={q.image} alt="" loading="lazy" />}
                  <div class={'options' + (short ? ' grid' : '')} role="radiogroup" aria-label={t.take.questionAria(pos + 1)}>
                    {q.options.map((o, i) => {
                      let cls = 'option';
                      if (choice === i) cls += ' chosen';
                      if (reveal && ok) {
                        if (i === q.answer) cls += ' right';
                        else if (i === choice) cls += ' wrong';
                      }
                      return (
                        <button key={i} class={cls} role="radio" aria-checked={choice === i} aria-label={t.take.optionAria(i, plain(o))} onClick={() => choose(qi, i)}>
                          <span class="letter">{L(i)}</span>
                          <Rich class="opt-text" text={o} />
                          {reveal && ok && (i === q.answer || i === choice) && <Verdict right={i === q.answer} />}
                        </button>
                      );
                    })}
                  </div>
                  {!ok && <p class="muted small">{t.take.notScored}</p>}
                  {reveal && ok && (
                    <div class={'feedback ' + (choice === q.answer ? 'good' : 'bad')}>
                      <b>{choice === q.answer ? t.take.correct : t.take.answerIs(q.answer!)}</b>
                      {q.explanation && <Rich as="div" text={q.explanation} />}
                    </div>
                  )}
                </li>
              </Fragment>
            );
          })}
        </ol>
        <div class="end-bar">
          <button class="btn primary big" onClick={() => (unanswered ? setConfirm(true) : submit())}>
            {t.take.submitCount(answered, total)}
          </button>
        </div>
      </main>
      <Dialog
        open={confirm}
        title={t.take.unansweredTitle(unanswered)}
        confirm={t.take.submitAnyway}
        cancel={t.take.keepGoing}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          submit();
        }}
      >
        <p>{t.take.unansweredBody}</p>
      </Dialog>
    </>
  );
}
