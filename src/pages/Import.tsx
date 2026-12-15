import { useMemo, useState } from 'preact/hooks';
import { t } from '../strings';
import { contentId, db } from '../lib/db';
import { parseQuestions } from '../lib/parse';
import { clearPending, getPendingMeta, getPendingText } from '../lib/pending';
import { doubleCheckPrompt, fixIssuesPrompt } from '../lib/prompts';
import type { Issue, Quiz } from '../lib/types';
import { copyWithToast, go, Header, Rich, toast } from '../ui';

const ICON = { block: '⛔', major: '⚠️', minor: 'ℹ️' } as const;
const L = (i: number) => 'ABCDEF'[i];

export function Import() {
  const text = getPendingText();
  const meta = useMemo(getPendingMeta, [text]);
  const result = useMemo(() => parseQuestions(text, { expected: meta.expected }), [text]);
  // A title from the builder (e.g. a mock paper) beats one guessed from Q1.
  const guessed = result.repairs.some(r => r.code === 'title-from-q1');
  const [title, setTitle] = useState(meta.title && (guessed || !result.quiz.title) ? meta.title : result.quiz.title);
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
    const name = title.trim() || result.quiz.title;
    const id = contentId(name, qs);
    const existing = await db.quizzes.get(id);
    if (existing) {
      toast(t.import.alreadyHave);
    } else {
      const quiz: Quiz = {
        ...result.quiz,
        title: name,
        id,
        source: result.quiz.source ?? 'ai',
        ...(meta.time_limit && !result.quiz.time_limit ? { time_limit: meta.time_limit } : {}),
        ...(meta.exam && !result.quiz.exam ? { exam: meta.exam } : {}),
        ...(meta.subject && !result.quiz.subject ? { subject: meta.subject } : {}),
        created: now,
        updated: now,
      };
      await db.quizzes.add(quiz);
    }
    clearPending();
    go('quiz', id);
  };

  const issueRow = (i: Issue, k: number) => (
    <li key={k} class={'issue ' + i.level}>
      <span class="issue-icon" aria-hidden="true">
        {ICON[i.level]}
      </span>
      <span>
        {i.n ? <b>{t.common.questionShort(i.n)}: </b> : null}
        {t.issue(i)}
      </span>
    </li>
  );

  return (
    <>
      <Header />
      <main class="page">
        <a class="back" href="#/">
          {t.common.backToPaste}
        </a>
        {blocked ? (
          <section class="card">
            <h1>{t.import.nothingTitle}</h1>
            <ul class="issues">{result.issues.map(issueRow)}</ul>
            {text.trim() && (
              <>
                <p class="muted">{t.import.nothingHelp}</p>
                <button class="btn primary" onClick={() => copyWithToast(fixIssuesPrompt(result.issues, qs, text), t.import.issueCopied)}>
                  {t.import.copyIssue}
                </button>
              </>
            )}
          </section>
        ) : (
          <>
            <section class="card">
              <label class="field">
                <span>{t.import.title}</span>
                <input class="title-input" value={title} onInput={e => setTitle((e.target as HTMLInputElement).value)} maxLength={120} />
              </label>
              <div class="stats">
                <div>
                  <b>{qs.length}</b>
                  <span>{t.import.statQuestions}</span>
                </div>
                <div>
                  <b>{graded}</b>
                  <span>{t.import.statAnswered}</span>
                </div>
                <div>
                  <b>{major.length}</b>
                  <span>{t.import.statProblems(major.length)}</span>
                </div>
              </div>

              {major.length > 0 && (
                <div class="issues-box">
                  <ul class="issues">{major.map(issueRow)}</ul>
                  <p class="muted small">{t.import.stillTake}</p>
                  <button class="btn" onClick={() => copyWithToast(fixIssuesPrompt(result.issues, qs, text), t.import.issueCopied)}>
                    {t.import.copyIssue}
                  </button>
                </div>
              )}
              {minor.length > 0 && (
                <details class="minor" open={showMinor} onToggle={e => setShowMinor((e.target as HTMLDetailsElement).open)}>
                  <summary>{t.import.minorNotes(minor.length)}</summary>
                  <ul class="issues">{minor.map(issueRow)}</ul>
                </details>
              )}
              {result.repairs.length > 0 && (
                <details class="minor">
                  <summary>{t.import.fixedAuto(result.repairs.length)}</summary>
                  <ul class="plain-list small">
                    {result.repairs.map(r => (
                      <li>{t.repair(r)}</li>
                    ))}
                  </ul>
                </details>
              )}

              <div class="row wrap">
                <button class="btn primary big" onClick={save}>
                  {t.import.continue}
                </button>
                {graded > 0 && (
                  <button
                    class="btn ghost"
                    title={t.doubleCheck.help}
                    onClick={() => copyWithToast(doubleCheckPrompt(qs.filter(q => q.answer !== null)), t.doubleCheck.copied)}
                  >
                    {t.doubleCheck.button}
                  </button>
                )}
              </div>
            </section>

            <section>
              <div class="row between">
                <h2 class="section-h">{t.import.preview}</h2>
                <label class="check">
                  <input type="checkbox" checked={showAns} onChange={e => setShowAns((e.target as HTMLInputElement).checked)} />
                  {t.import.showAnswers}
                </label>
              </div>
              <ol class="preview">
                {(showAll ? qs : qs.slice(0, 5)).map(q => (
                  <li key={q.n} class={'card pq' + (problemNs.has(q.n) ? ' has-problem' : '')}>
                    <div class="pq-n">{t.common.questionShort(q.n)}</div>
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
                  {t.import.showAll(qs.length)}
                </button>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
