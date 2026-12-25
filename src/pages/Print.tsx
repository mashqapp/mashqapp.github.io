// A quiz on real paper: the questions, an answer sheet, and the key on its own page so it can be put away.
import { useEffect, useState } from 'preact/hooks';
import '../skins/paper/paper.css';
import { db } from '../lib/db';
import { gradeable } from '../lib/grade';
import type { Quiz } from '../lib/types';
import { RING } from '../skins/paper/ink';
import { t } from '../strings';
import { Header, Rich } from '../ui';

const L = (i: number) => 'ABCDEF'[i];

export default function Print({ id }: { id: string }) {
  const [quiz, setQuiz] = useState<Quiz | null | undefined>(undefined);
  const [key, setKey] = useState(true);
  useEffect(() => {
    (async () => {
      // In the middle of this quiz, the key stays off the page until it is asked for.
      const under = await db.attempts.where('quiz_id').equals(id).filter(a => a.status === 'active').count();
      setKey(!under);
      setQuiz((await db.quizzes.get(id)) ?? null);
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
  let section: string | undefined;
  return (
    <>
      <Header />
      <div class="skin skin-paper">
        <main class="page">
          <a class="back no-print" href={'#/quiz/' + encodeURIComponent(quiz.id)}>
            {t.print.back}
          </a>
          <section class="card no-print">
            <h1>{t.print.title}</h1>
            <p class="muted">{t.print.help}</p>
            <label class="check">
              <input type="checkbox" checked={key} onChange={e => setKey((e.target as HTMLInputElement).checked)} />
              {t.print.withKey}
            </label>
            <button class="btn primary" onClick={() => print()}>
              {t.print.go}
            </button>
          </section>

          <section class="print-sheet">
            <h2>{quiz.title}</h2>
            {quiz.questions.map((q, i) => {
              const head = q.section && q.section !== section ? q.section : null;
              section = q.section;
              return (
                <>
                  {head && <h3 class="print-section">{head}</h3>}
                  <div class="print-q">
                    <b>{i + 1}.</b>
                    <div>
                      <Rich as="div" class="q-text" text={q.q} />
                      {q.image && <img class="q-img" src={q.image} alt="" />}
                      <ol class="printed">
                        {q.options.map((o, k) => (
                          <li>
                            <span>{L(k)})</span>
                            <Rich class="opt-text" text={o} />
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </>
              );
            })}
          </section>

          <section class="print-sheet">
            <h2>{t.paper.sheet}</h2>
            <p class="print-name">
              <span>{t.print.name}</span>
              <span>{t.print.date}</span>
            </p>
            <ol class="omr">
              {quiz.questions.map((q, i) => (
                <li>
                  <b>{i + 1}</b>
                  {q.options.map((_, k) => (
                    <svg viewBox="-13 -13 26 26" aria-hidden="true">
                      <circle r={RING} />
                      <text y="4">{L(k)}</text>
                    </svg>
                  ))}
                </li>
              ))}
            </ol>
          </section>

          {key && (
            <section class="print-sheet">
              <h2>{t.print.key}</h2>
              <ol class="print-key">
                {quiz.questions.map((q, i) => (
                  <li>
                    <b>{i + 1}</b> {gradeable(q) ? L(q.answer!) : '–'}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </main>
      </div>
    </>
  );
}
