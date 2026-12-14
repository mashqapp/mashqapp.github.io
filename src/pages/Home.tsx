import { useEffect, useState } from 'preact/hooks';
import { db, deleteQuiz } from '../lib/db';
import { buildPrompt } from '../lib/prompts';
import type { Attempt, Quiz } from '../lib/types';
import { copyWithToast, Dialog, fmtDate, go, Header, toast } from '../ui';
import { SAMPLE } from '../sample';

export const PENDING_KEY = 'mashq.pending';

interface Row {
  quiz: Quiz;
  attempts: Attempt[];
  active?: Attempt;
  best?: Attempt;
  last?: Attempt;
}

export function Home() {
  const [text, setText] = useState(() => sessionStorage.getItem(PENDING_KEY) ?? '');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [del, setDel] = useState<Quiz | null>(null);
  const [req, setReq] = useState('');
  const [count, setCount] = useState(20);
  const [expl, setExpl] = useState<'off' | 'line'>('off');

  const load = async () => {
    const quizzes = await db.quizzes.orderBy('updated').reverse().toArray();
    const attempts = await db.attempts.toArray();
    setRows(
      quizzes.map(quiz => {
        const mine = attempts.filter(a => a.quiz_id === quiz.id).sort((a, b) => b.started.localeCompare(a.started));
        const done = mine.filter(a => a.status === 'done' && a.graded);
        return {
          quiz,
          attempts: mine,
          active: mine.find(a => a.status === 'active'),
          last: done[0],
          best: done.reduce<Attempt | undefined>((b, a) => (!b || a.score! / a.graded! > b.score! / b.graded! ? a : b), undefined),
        };
      }),
    );
  };
  useEffect(() => {
    load();
  }, []);

  const submit = (value = text) => {
    if (!value.trim()) {
      toast('Paste your questions first');
      return;
    }
    sessionStorage.setItem(PENDING_KEY, value);
    go('import');
  };

  return (
    <>
      <Header />
      <main class="page">
        <section class="card hero">
          <h1>Paste your AI's questions</h1>
          <p class="muted">Copy the MCQs from ChatGPT, Claude, Gemini or any AI and paste them here. Small mistakes are fixed for you.</p>
          <textarea
            class="paste"
            value={text}
            onInput={e => {
              const v = (e.target as HTMLTextAreaElement).value;
              setText(v);
              sessionStorage.setItem(PENDING_KEY, v);
            }}
            placeholder={'Q1. What is $i^2$?\nA) 1\nB) -1\nC) i\nD) 0\nAnswer: B'}
            spellcheck={false}
            aria-label="Paste questions"
          />
          <div class="row wrap">
            <button class="btn primary big" onClick={() => submit()}>
              Read questions
            </button>
            <button class="btn ghost" onClick={() => submit(SAMPLE)}>
              Try a sample
            </button>
          </div>
        </section>

        <section class="card">
          <h2>Need questions? Ask any AI</h2>
          <p class="muted">Describe what you want. Mashq writes a prompt that AIs follow without mistakes.</p>
          <label class="field">
            <span>What do you want?</span>
            <input value={req} onInput={e => setReq((e.target as HTMLInputElement).value)} placeholder="e.g. Complex numbers for ECAT, exam level" />
          </label>
          <div class="row wrap">
            <label class="field inline">
              <span>Questions</span>
              <select value={count} onChange={e => setCount(+(e.target as HTMLSelectElement).value)}>
                {[10, 20, 25].map(n => (
                  <option value={n}>{n}</option>
                ))}
              </select>
            </label>
            <label class="field inline">
              <span>Explanations</span>
              <select value={expl} onChange={e => setExpl((e.target as HTMLSelectElement).value as 'off' | 'line')}>
                <option value="off">Off (fewer AI mistakes)</option>
                <option value="line">One line each</option>
              </select>
            </label>
          </div>
          <button class="btn" onClick={() => copyWithToast(buildPrompt({ request: req, count, explanations: expl }), 'Prompt copied')}>
            Copy prompt
          </button>
        </section>

        <section>
          <h2 class="section-h">Your quizzes</h2>
          {rows === null ? null : rows.length === 0 ? (
            <p class="muted empty">Nothing yet. Paste some questions above, or try the sample.</p>
          ) : (
            <ul class="library">
              {rows.map(r => (
                <li key={r.quiz.id} class="card lib-item">
                  <div class="lib-main">
                    <h3>{r.quiz.title}</h3>
                    <p class="muted small">
                      {r.quiz.questions.length} questions
                      {r.last ? ` · last ${r.last.score}/${r.last.graded}` : ''}
                      {r.best && r.attempts.filter(a => a.status === 'done').length > 1 ? ` · best ${r.best.score}/${r.best.graded}` : ''}
                      {' · '}
                      {fmtDate(r.quiz.updated)}
                    </p>
                  </div>
                  <div class="row lib-actions">
                    {r.active ? (
                      <button class="btn primary" onClick={() => go('take', r.active!.id)}>
                        Resume
                      </button>
                    ) : (
                      <button class="btn primary" onClick={() => go('quiz', r.quiz.id)}>
                        Start
                      </button>
                    )}
                    {r.last && (
                      <button class="btn ghost" onClick={() => go('result', r.last!.id)}>
                        Results
                      </button>
                    )}
                    <button class="btn ghost icon" aria-label={`Delete ${r.quiz.title}`} title="Delete" onClick={() => setDel(r.quiz)}>
                      ✕
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <Dialog
        open={!!del}
        title="Delete this quiz?"
        confirm="Delete"
        danger
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          if (del) await deleteQuiz(del.id);
          setDel(null);
          toast('Deleted');
          load();
        }}
      >
        <p>
          <b>{del?.title}</b> and all its results will be removed from this device. This can't be undone.
        </p>
      </Dialog>
    </>
  );
}
