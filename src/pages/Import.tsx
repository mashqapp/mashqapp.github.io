import { useMemo, useState } from 'preact/hooks';
import { contentId, db } from '../lib/db';
import { parseQuestions } from '../lib/parse';
import { fixIssuesPrompt } from '../lib/prompts';
import type { Issue, Quiz } from '../lib/types';
import { copyWithToast, go, Header, Rich, toast } from '../ui';
import { PENDING_KEY } from './Home';

const ICON = { block: '⛔', major: '⚠️', minor: 'ℹ️' } as const;
const L = (i: number) => 'ABCDEF'[i];

export function Import() {
  const text = sessionStorage.getItem(PENDING_KEY) ?? '';
  const result = useMemo(() => parseQuestions(text), [text]);
  const [title, setTitle] = useState(result.quiz.title);
  const [showMinor, setShowMinor] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [showAns, setShowAns] = useState(false);

  const qs = result.quiz.questions;
  const blocked = result.issues.some(i => i.level === 'block');
  const major = result.issues.filter(i => i.level !== 'minor');
  const minor = result.issues.filter(i => i.level === 'minor');
  const graded = qs.filter(q => q.answer !== null && q.options.length >= 2).length;
  const problemNs = new Set(result.issues.filter(i => i.n && i.level !== 'minor').map(i => i.n));

  const save = async () => {
    const now = new Date().toISOString();
    const t = title.trim() || result.quiz.title;
    const id = contentId(t, qs);
    const existing = await db.quizzes.get(id);
    if (existing) {
      toast('Already in your quizzes');
    } else {
      const quiz: Quiz = { ...result.quiz, title: t, id, source: result.quiz.source ?? 'ai', created: now, updated: now };
      await db.quizzes.add(quiz);
    }
    sessionStorage.removeItem(PENDING_KEY);
    go('quiz', id);
  };

  const issueRow = (i: Issue, k: number) => (
    <li key={k} class={'issue ' + i.level}>
      <span class="issue-icon" aria-hidden="true">
        {ICON[i.level]}
      </span>
      <span>
        {i.n ? <b>Q{i.n}: </b> : null}
        {i.msg}
      </span>
    </li>
  );

  return (
    <>
      <Header />
      <main class="page">
        <a class="back" href="#/">
          ← Back to paste
        </a>
        {blocked ? (
          <section class="card">
            <h1>Couldn't find any questions</h1>
            <ul class="issues">{result.issues.map(issueRow)}</ul>
            {text.trim() && (
              <>
                <p class="muted">Copy this message for your AI. It asks the AI to resend the questions in a format Mashq can read.</p>
                <button class="btn primary" onClick={() => copyWithToast(fixIssuesPrompt(result.issues, qs, text), 'Message copied')}>
                  Copy issue for AI
                </button>
              </>
            )}
          </section>
        ) : (
          <>
            <section class="card">
              <label class="field">
                <span>Title</span>
                <input class="title-input" value={title} onInput={e => setTitle((e.target as HTMLInputElement).value)} maxLength={120} />
              </label>
              <div class="stats">
                <div>
                  <b>{qs.length}</b>
                  <span>questions</span>
                </div>
                <div>
                  <b>{graded}</b>
                  <span>with answers</span>
                </div>
                <div>
                  <b>{major.length}</b>
                  <span>{major.length === 1 ? 'problem' : 'problems'}</span>
                </div>
              </div>

              {major.length > 0 && (
                <div class="issues-box">
                  <ul class="issues">{major.map(issueRow)}</ul>
                  <p class="muted small">You can still take the test. Questions without a usable answer aren't scored.</p>
                  <button class="btn" onClick={() => copyWithToast(fixIssuesPrompt(result.issues, qs, text), 'Message copied')}>
                    Copy issue for AI
                  </button>
                </div>
              )}
              {minor.length > 0 && (
                <details class="minor" open={showMinor} onToggle={e => setShowMinor((e.target as HTMLDetailsElement).open)}>
                  <summary>
                    {minor.length} small {minor.length === 1 ? 'note' : 'notes'}
                  </summary>
                  <ul class="issues">{minor.map(issueRow)}</ul>
                </details>
              )}
              {result.repairs.length > 0 && (
                <details class="minor">
                  <summary>Fixed automatically ({result.repairs.length})</summary>
                  <ul class="plain-list small">
                    {result.repairs.map(r => (
                      <li>{r}</li>
                    ))}
                  </ul>
                </details>
              )}

              <div class="row wrap">
                <button class="btn primary big" onClick={save}>
                  Continue
                </button>
              </div>
            </section>

            <section>
              <div class="row between">
                <h2 class="section-h">Preview</h2>
                <label class="check">
                  <input type="checkbox" checked={showAns} onChange={e => setShowAns((e.target as HTMLInputElement).checked)} />
                  Show answers
                </label>
              </div>
              <ol class="preview">
                {(showAll ? qs : qs.slice(0, 5)).map(q => (
                  <li key={q.n} class={'card pq' + (problemNs.has(q.n) ? ' has-problem' : '')}>
                    <div class="pq-n">Q{q.n}</div>
                    <Rich as="div" class="pq-q" text={q.q} />
                    <ul class="pq-opts">
                      {q.options.map((o, i) => (
                        <li class={showAns && i === q.answer ? 'is-answer' : ''}>
                          <span class="letter">{L(i)}</span>
                          <Rich text={o} />
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
              {qs.length > 5 && !showAll && (
                <button class="btn ghost" onClick={() => setShowAll(true)}>
                  Show all {qs.length}
                </button>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
