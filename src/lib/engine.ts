// The test engine: loading, answers, marks, the clock, saving and submitting. Skins only draw what this returns
// (src/skins/), so a new look can never change how a test is scored or saved.
import { liveQuery } from 'dexie';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../strings';
import { go, toast } from '../ui';
import { db } from './db';
import { answered as felt, handedIn, loadFeel, play } from './feel';
import { grade, gradeable, moveAnswers } from './grade';
import { bookView, timeOnAnswer } from './stats';
import type { Attempt, Quiz } from './types';

export interface Test {
  quiz: Quiz;
  att: Attempt;
  practice: boolean;
  total: number;
  answered: number;
  unanswered: number;
  /** Seconds left, or null when the test has no limit. */
  remaining: number | null;
  /** The last minute. */
  low: boolean;
  flags: Set<number>;
  choiceOf: (qi: number) => number | null;
  /** The answer can't change any more. The rule lives here, so no key, tap or reload gets round it. */
  locked: (qi: number) => boolean;
  /** Pick an option; picking the chosen one again clears it. For skins that show every question at once. */
  choose: (qi: number, i: number) => void;
  /** Pick an option without the clearing, for skins with a Save button. */
  answer: (qi: number, i: number) => void;
  toggleFlag: (qi: number) => void;
  /** One question at a time: `qi` comes on screen, and the time spent on the one before is booked to it. */
  show: (qi: number) => void;
  submit: () => void;
}

export function useTest(id: string): Test | 'loading' | 'missing' {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [att, setAtt] = useState<Attempt | null>(null);
  const [missing, setMissing] = useState(false);
  const attRef = useRef<Attempt | null>(null);
  const quizRef = useRef<Quiz | null>(null); // the questions on screen, which the answers in attRef point at
  const dirty = useRef(false);
  const submitting = useRef(false);

  useEffect(() => {
    loadFeel();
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
    play('submit');
    handedIn(done.id);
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

  if (missing) return 'missing';
  if (!quiz || !att) return 'loading';

  const practice = att.mode === 'practice';
  const total = att.order.length;
  const choiceOf = (qi: number) => att.answers[qi]?.choice ?? null;
  const answered = att.order.filter(qi => choiceOf(qi) !== null).length;
  const remaining = att.time_limit ? att.time_limit - att.seconds : null;

  /** Every answer goes through here. Reads the ref, not the last render, so two quick taps can't both count. */
  const put = (qi: number, next: (cur: number | null) => number | null, rest: Partial<Attempt> = {}) => {
    const a = attRef.current;
    if (!a || submitting.current) return;
    const cur = a.answers[qi]?.choice ?? null;
    if ((practice || a.paper) && cur !== null) return; // locked once answered in practice, and ink is final
    const choice = next(cur);
    if (choice === cur) return;
    update(x => ({ ...x, ...rest, answers: { ...x.answers, [qi]: { choice, at_sec: x.seconds, time_sec: timeOnAnswer(x, qi, x.seconds) } } }), true);
    const q = quizRef.current?.questions[qi];
    if (choice !== null && q) felt(practice && gradeable(q) ? choice === q.answer : null, practice);
  };

  return {
    quiz,
    att,
    practice,
    total,
    answered,
    unanswered: total - answered,
    remaining,
    low: remaining !== null && remaining <= 60,
    flags: new Set(att.flags ?? []),
    choiceOf,
    locked: qi => (practice || !!att.paper) && choiceOf(qi) !== null,
    choose: (qi, i) => put(qi, cur => (cur === i ? null : i), { current: undefined }),
    answer: (qi, i) => put(qi, () => i),
    toggleFlag: qi =>
      update(a => {
        const f = new Set(a.flags ?? []);
        f.has(qi) ? f.delete(qi) : f.add(qi);
        return { ...a, flags: [...f] };
      }, true),
    show: qi => update(a => bookView(a, qi), true),
    submit: () => submit(),
  };
}
