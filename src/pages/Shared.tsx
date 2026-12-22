// Opening a share link: a preview, then save only if the student agrees. The link is untrusted: decodeShare() rebuilds
// the quiz from checked fields, and every piece of text goes through <Rich>, which escapes HTML.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { contentId, db } from '../lib/db';
import { decodeShare } from '../lib/share';
import { t } from '../strings';
import { fmtTime, go, Header, Rich, toast } from '../ui';

const L = (i: number) => 'ABCDEF'[i];
const PREVIEW = 3;

export function Shared({ payload }: { payload: string }) {
  const decoded = useMemo(() => decodeShare(payload), [payload]);
  const quiz = decoded.ok ? decoded.quiz : null;
  const id = quiz ? contentId(quiz.title, quiz.questions) : '';
  const [exists, setExists] = useState<boolean | null>(null);

  useEffect(() => {
    if (id) db.quizzes.get(id).then(q => setExists(!!q));
  }, [id]);

  if (!quiz)
    return (
      <>
        <Header />
        <main class="page narrow">
          <section class="card" role="alert">
            <h1>{t.shared.title}</h1>
            <p>{t.shared.bad}</p>
            <a class="btn" href="#/">
              {t.common.home}
            </a>
          </section>
        </main>
      </>
    );

  const save = async () => {
    const now = new Date().toISOString();
    // add(), not put(): a quiz already here is never overwritten by a link.
    if (!(await db.quizzes.get(id))) await db.quizzes.add({ ...quiz, id, created: now, updated: now });
    toast(t.shared.saved);
    go('quiz', id);
  };
  const unanswered = quiz.questions.filter(q => q.answer === null).length;

  return (
    <>
      <Header />
      <main class="page narrow">
        <section class="card">
          <p class="muted small">{t.shared.title}</p>
          <h1>
            <Rich text={quiz.title} />
          </h1>
          {quiz.subtitle && <Rich as="div" class="muted" text={quiz.subtitle} />}
          {(quiz.subject || quiz.exam) && <p class="muted small">{[quiz.subject, quiz.exam, ...(quiz.topics ?? [])].filter(Boolean).join(' · ')}</p>}
          <p class="muted">{t.shared.summary(quiz.questions.length, quiz.time_limit ? fmtTime(quiz.time_limit) : null)}</p>
          {unanswered > 0 && <p class="notice">{t.shared.noAnswers(unanswered)}</p>}

          <h2 class="small-h">{t.shared.preview}</h2>
          <ol class="shared-preview">
            {quiz.questions.slice(0, PREVIEW).map(q => (
              <li key={q.n}>
                <Rich as="div" text={q.q} />
                <ul>
                  {q.options.map((o, i) => (
                    <li key={i}>
                      <b>{L(i)}</b> <Rich text={o} />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <p class="muted small">{t.shared.untrusted}</p>
          <div class="row wrap">
            {exists ? (
              <>
                <span>{t.shared.already}</span>
                <button class="btn primary" onClick={() => go('quiz', id)}>
                  {t.shared.open}
                </button>
              </>
            ) : (
              <button class="btn primary" disabled={exists === null} onClick={save}>
                {t.shared.save}
              </button>
            )}
            <a class="btn ghost" href="#/">
              {t.shared.cancel}
            </a>
          </div>
        </section>
      </main>
    </>
  );
}
