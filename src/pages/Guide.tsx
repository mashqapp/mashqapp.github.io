// The first-visit guide: copy a prompt, paste a reply, answer three questions, see the score. #/guide opens it any time.
// Everything stays in this component. Nothing here may write a quiz or an attempt, so the demo can never reach
// Progress, the mistakes, a streak or a backup. Only the two choices at the end are saved, as prompt-builder defaults.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { DEMO } from '../demo';
import { EXAMS, examById } from '../lib/exams';
import { updateNudges } from '../lib/nudges';
import { parseQuestions } from '../lib/parse';
import { loadPromptOptions, saveMockChoice, savePromptOptions } from '../lib/promptPrefs';
import { buildPracticeParts, DEFAULT_PROMPT_OPTIONS } from '../lib/prompts';
import { plain } from '../lib/rich';
import { t } from '../strings';
import { copyWithToast, go, Header, Rich, Verdict } from '../ui';

const L = (i: number) => 'ABCDEF'[i];
const STEPS = 4;
const COMMON = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Computer Science'];

const subjectsOf = (exam: string) => {
  const e = examById(exam);
  return e ? [...new Set(e.streams.flatMap(s => s.sections.map(x => x.subject.replace(' (Matric level)', ''))))] : COMMON;
};

export function Guide() {
  const [step, setStep] = useState(1);
  const [pasted, setPasted] = useState(false);
  const [picks, setPicks] = useState<(number | null)[]>([null, null, null]);
  const [exam, setExam] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<string[]>([]);
  const savedExam = useRef('general');
  const heading = useRef<HTMLHeadingElement>(null);
  const qs = useMemo(() => parseQuestions(DEMO).quiz.questions, []);
  const prompt = useMemo(() => buildPracticeParts({ ...DEFAULT_PROMPT_OPTIONS, request: 'A quick mixed quiz', count: 3 })[0].text, []);

  useEffect(() => {
    loadPromptOptions().then(p => {
      savedExam.current = p.exam;
      setExam(p.exam);
    });
  }, []);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const leave = async () => {
    await updateNudges(s => ({ ...s, guideSeen: true }));
    go('');
  };
  const finish = async () => {
    const changed = exam !== null && exam !== savedExam.current;
    if (changed || subjects.length) {
      const now = await loadPromptOptions();
      await savePromptOptions({ ...now, ...(changed ? { exam } : {}), ...(subjects.length ? { request: subjects.join(', ') } : {}) });
      const e = changed ? examById(exam) : undefined;
      if (e) await saveMockChoice({ exam: e.id, stream: e.streams[0].id });
    }
    await leave();
  };

  const title = [t.guide.copyTitle, t.guide.pasteTitle, t.guide.testTitle, t.guide.resultTitle][step - 1];
  const score = qs.filter((q, i) => picks[i] === q.answer).length;

  return (
    <>
      <Header />
      <main class="page narrow guide">
        <div class="guide-top">
          <span class="muted small">{t.guide.step(step, STEPS)}</span>
          <button class="btn ghost" onClick={leave}>
            {t.guide.skip}
          </button>
        </div>
        <section class="card">
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          {step === 1 && (
            <>
              <p class="muted">{t.guide.copyBody}</p>
              <textarea class="paste guide-text" readOnly value={prompt} aria-label={t.guide.copyAria} />
              <button
                class="btn primary big"
                onClick={async () => {
                  await copyWithToast(prompt, t.guide.copied);
                  setStep(2);
                }}
              >
                {t.guide.copyGo}
              </button>
            </>
          )}
          {step === 2 && (
            <>
              <p class="muted">{t.guide.pasteBody}</p>
              <textarea class="paste guide-text" readOnly value={pasted ? DEMO : ''} aria-label={t.guide.pasteAria} />
              <button class="btn primary big" onClick={() => (pasted ? setStep(3) : setPasted(true))}>
                {pasted ? t.guide.testGo : t.guide.pasteGo}
              </button>
            </>
          )}
          {step === 3 && (
            <>
              <p class="muted">{t.guide.testBody}</p>
              <ol class="questions">
                {qs.map((q, qi) => (
                  <li key={qi}>
                    <Rich as="div" class="q-text" text={`${qi + 1}. ${q.q}`} />
                    <div class="options" role="radiogroup" aria-label={t.take.questionAria(qi + 1)}>
                      {q.options.map((o, i) => (
                        <button
                          key={i}
                          class={'option' + (picks[qi] === i ? ' chosen' : '')}
                          role="radio"
                          aria-checked={picks[qi] === i}
                          aria-label={t.take.optionAria(i, plain(o))}
                          onClick={() => setPicks(p => p.map((v, k) => (k === qi ? (v === i ? null : i) : v)))}
                        >
                          <span class="letter">{L(i)}</span>
                          <Rich class="opt-text" text={o} />
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ol>
              <button class="btn primary big" onClick={() => setStep(4)}>
                {t.guide.submit}
              </button>
            </>
          )}
          {step === 4 && (
            <>
              <p class="big-score">
                {score}
                <small>/{qs.length}</small>
              </p>
              <p>{score === qs.length ? t.guide.resultGood : t.guide.resultWrong}</p>
              <ol class="guide-marked">
                {qs.map((q, i) => (
                  <li key={i} class={picks[i] === q.answer ? 'is-right' : ''}>
                    <Rich as="div" text={`${i + 1}. ${q.q}`} />
                    <p class="small">
                      <Verdict right={picks[i] === q.answer} />{' '}
                      {picks[i] === null ? t.guide.skipped : `${t.guide.yours}: ${plain(q.options[picks[i]!])}`}
                      {picks[i] !== q.answer && ` · ${t.guide.right}: ${plain(q.options[q.answer!])}`}
                    </p>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
        {step === 4 && (
          <section class="card">
            <h2>{t.guide.setupTitle}</h2>
            <p class="muted">{t.guide.setupBody}</p>
            <label class="field">
              <span>{t.guide.exam}</span>
              <select
                value={exam ?? 'general'}
                disabled={exam === null}
                onChange={e => {
                  setExam((e.target as HTMLSelectElement).value);
                  setSubjects([]);
                }}
              >
                <option value="general">{t.ask.general}</option>
                {EXAMS.map(x => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <fieldset class="segmented">
              <legend>{t.guide.subjects}</legend>
              {subjectsOf(exam ?? 'general').map(s => (
                <label key={s} class="check">
                  <input type="checkbox" checked={subjects.includes(s)} onChange={() => setSubjects(v => (v.includes(s) ? v.filter(x => x !== s) : [...v, s]))} />
                  {s}
                </label>
              ))}
            </fieldset>
            <button class="btn primary big" onClick={finish}>
              {t.guide.finish}
            </button>
          </section>
        )}
      </main>
    </>
  );
}
