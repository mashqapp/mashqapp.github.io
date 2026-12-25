import { useEffect, useState } from 'preact/hooks';
import { t } from '../strings';
import { changeQuiz, db, getSetting, newId, nextAttemptNumber, setSetting } from '../lib/db';
import { DEFAULT_MARKING } from '../lib/grade';
import { isRetest } from '../lib/mistakes';
import { applyCorrections, mergeQuestions } from '../lib/corrections';
import { parseQuestions } from '../lib/parse';
import { doubleCheckPrompt } from '../lib/prompts';
import type { Attempt, Marking, Quiz } from '../lib/types';
import { copyWithToast, Dialog, fmtTime, go, Header, toast } from '../ui';
import { type Appearance, loadAppearance, saveAppearance } from '../lib/appearance';
import { ShareDialog } from './ShareDialog';
import { PaperRule, ruleSeen } from '../skins/paper/Rule';
import { SkinPicker } from './LookPicker';

type TimerChoice = 'per60' | 'per30' | 'per90' | 'none';
interface StartPrefs {
  mode: 'test' | 'practice';
  timer: TimerChoice;
  shuffle: boolean;
}
const DEFAULT_PREFS: StartPrefs = { mode: 'test', timer: 'per60', shuffle: false };

const MARKING_PRESETS = { plain: { correct: 1, wrong: 0 }, ecat: { correct: 4, wrong: 0 }, quarter: { correct: 1, wrong: 0.25 }, third: { correct: 1, wrong: 1 / 3 }, minus1: { correct: 4, wrong: 1 } } as const;
type MarkingKey = keyof typeof MARKING_PRESETS | 'custom';
const presetOf = (m?: Marking): MarkingKey =>
  !m ? 'plain' : ((Object.keys(MARKING_PRESETS) as (keyof typeof MARKING_PRESETS)[]).find(k => MARKING_PRESETS[k].correct === m.correct && Math.abs(MARKING_PRESETS[k].wrong - m.wrong) < 1e-9) ?? 'custom');

function shuffled(n: number): number[] {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function Start({ id }: { id: string }) {
  const [quiz, setQuiz] = useState<Quiz | null | undefined>(undefined);
  const [prefs, setPrefs] = useState<StartPrefs>(DEFAULT_PREFS);
  const [active, setActive] = useState<Attempt | undefined>();
  const [fixes, setFixes] = useState('');
  const [more, setMore] = useState('');
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [draft, setDraft] = useState({ title: '', subject: '', topics: '' });
  const [subjects, setSubjects] = useState<string[]>([]);
  const [customMarking, setCustomMarking] = useState(false);
  const [rule, setRule] = useState(false);
  const [look, setLook] = useState<Appearance | null>(null);

  useEffect(() => {
    // A retest is started from the mistakes page; it has no start page of its own.
    if (isRetest({ id })) return go('mistakes');
    (async () => {
      setLook(await loadAppearance());
      setQuiz((await db.quizzes.get(id)) ?? null);
      setPrefs({ ...DEFAULT_PREFS, ...(await getSetting<Partial<StartPrefs>>('start', {})) });
      setActive(await db.attempts.where({ quiz_id: id, status: 'active' }).first());
      const all = await db.quizzes.toArray();
      setSubjects([...new Set(all.map(q => q.subject).filter((x): x is string => !!x))].sort());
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

  const n = quiz.questions.length;
  const limit =
    quiz.time_limit && prefs.timer === 'per60'
      ? quiz.time_limit
      : prefs.timer === 'none'
        ? 0
        : n * { per30: 30, per60: 60, per90: 90 }[prefs.timer];
  const update = (p: Partial<StartPrefs>) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    setSetting('start', next);
  };

  const setSkin = async (skin: string) => {
    if (!look) return;
    const next = { ...look, skin };
    setLook(next);
    await saveAppearance(next);
  };

  const change = async (fn: (q: Quiz) => Quiz) => setQuiz((await changeQuiz(quiz.id, fn)) ?? null);
  const markingKey: MarkingKey = customMarking ? 'custom' : presetOf(quiz.marking);
  const setMarking = (m: Marking) => change(q => ({ ...q, marking: m }));

  const openEdit = () => {
    setDraft({ title: quiz.title, subject: quiz.subject ?? '', topics: (quiz.topics ?? []).join(', ') });
    setEditing(true);
  };
  const saveEdit = async () => {
    const topics = draft.topics.split(/[,،]/).map(x => x.trim()).filter(Boolean);
    await change(({ subject: _s, topics: _t, ...rest }) => ({
      ...rest,
      title: draft.title.trim() || rest.title,
      ...(draft.subject.trim() ? { subject: draft.subject.trim() } : {}),
      ...(topics.length ? { topics } : {}),
    }));
    setEditing(false);
    toast(t.start.saved);
  };

  const addMore = async () => {
    const r = parseQuestions(more);
    const incoming = r.quiz.questions;
    if (!incoming.length) return toast(t.start.addNothing);
    let m = mergeQuestions(quiz, incoming);
    await change(q => (m = mergeQuestions(q, incoming)).quiz);
    setMore('');
    const problems = r.issues.filter(i => i.level === 'major').length;
    toast(t.start.added(m.added, m.replaced) + (problems ? t.start.addProblems(problems) : ''));
  };

  // Paper never shows answers during the test, so it has no Practice mode.
  const paper = look?.skin === 'paper';
  const mode = paper ? 'test' : prefs.mode;

  const begin = async (told = false) => {
    if (paper && !told && !(await ruleSeen())) return setRule(true);
    const attempt: Attempt = {
      id: newId(),
      quiz_id: quiz.id,
      attempt: await nextAttemptNumber(quiz.id),
      mode,
      ...(paper ? { paper } : {}),
      started: new Date().toISOString(),
      seconds: 0,
      ...(limit ? { time_limit: limit } : {}),
      order: prefs.shuffle ? shuffled(n) : [...Array(n).keys()],
      answers: {},
      flags: [],
      marking: quiz.marking ?? DEFAULT_MARKING,
      total: n,
      status: 'active',
    };
    await db.attempts.add(attempt);
    go('take', attempt.id);
  };

  return (
    <>
      <Header />
      <main class="page narrow">
        <a class="back" href="#/">
          {t.common.backToQuizzes}
        </a>
        <section class="card">
          <div class="row between top">
            <h1>{quiz.title}</h1>
            <span class="row wrap">
              <button class="btn ghost small-btn" onClick={() => setSharing(true)}>
                {t.share.button}
              </button>
              <a class="btn ghost small-btn" href={'#/print/' + encodeURIComponent(quiz.id)}>
                {t.print.button}
              </a>
              <button class="btn ghost small-btn" onClick={openEdit}>
                {t.start.edit}
              </button>
            </span>
          </div>
          {quiz.subtitle && <p class="muted">{quiz.subtitle}</p>}
          {(quiz.subject || quiz.topics?.length) && <p class="muted small">{[quiz.subject, ...(quiz.topics ?? [])].filter(Boolean).join(' · ')}</p>}
          <p class="muted">{t.start.summary(n, limit ? fmtTime(limit) : null)}</p>

          {active && (
            <div class="notice">
              {t.start.unfinished}
              <button class="btn primary" onClick={() => go('take', active.id)}>
                {t.start.resumeIt}
              </button>
            </div>
          )}

          <fieldset class="choice">
            <legend>{t.start.mode}</legend>
            <label class={mode === 'test' ? 'on' : ''}>
              <input type="radio" name="mode" checked={mode === 'test'} onChange={() => update({ mode: 'test' })} />
              <b>{t.start.test}</b>
              <span>{t.start.testHelp}</span>
            </label>
            <label class={mode === 'practice' ? 'on' : paper ? 'off' : ''}>
              <input type="radio" name="mode" disabled={paper} checked={mode === 'practice'} onChange={() => update({ mode: 'practice' })} />
              <b>{t.start.practice}</b>
              <span>{paper ? t.paper.noPractice : t.start.practiceHelp}</span>
            </label>
          </fieldset>

          {look && <SkinPicker value={look.skin} onChange={setSkin} />}

          <label class="field">
            <span>{t.start.timer}</span>
            <select value={prefs.timer} onChange={e => update({ timer: (e.target as HTMLSelectElement).value as TimerChoice })}>
              <option value="per60">{quiz.time_limit ? t.start.timerQuiz(fmtTime(quiz.time_limit)) : t.start.timer60}</option>
              <option value="per30">{t.start.timer30}</option>
              <option value="per90">{t.start.timer90}</option>
              <option value="none">{t.start.timerNone}</option>
            </select>
          </label>

          <label class="field">
            <span>{t.start.marking}</span>
            <select
              value={markingKey}
              onChange={e => {
                const k = (e.target as HTMLSelectElement).value as MarkingKey;
                setCustomMarking(k === 'custom');
                if (k !== 'custom') setMarking(MARKING_PRESETS[k]);
              }}
            >
              {(Object.keys(t.start.markingOptions) as MarkingKey[]).map(k => (
                <option value={k}>{t.start.markingOptions[k]}</option>
              ))}
            </select>
            {!!quiz.marking?.wrong && <small class="muted">{t.start.markingHelp}</small>}
          </label>
          {markingKey === 'custom' && (
            <div class="row wrap two">
              <label class="field">
                <span>{t.start.marksRight}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0.25}
                  step={0.25}
                  value={quiz.marking?.correct ?? 1}
                  onChange={e => {
                    const v = +(e.target as HTMLInputElement).value;
                    if (v > 0) setMarking({ correct: v, wrong: quiz.marking?.wrong ?? 0 });
                  }}
                />
              </label>
              <label class="field">
                <span>{t.start.marksWrong}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={0.25}
                  value={+(quiz.marking?.wrong ?? 0).toFixed(2)}
                  onChange={e => {
                    const v = +(e.target as HTMLInputElement).value;
                    if (v >= 0) setMarking({ correct: quiz.marking?.correct ?? 1, wrong: v });
                  }}
                />
              </label>
            </div>
          )}

          <label class="check">
            <input type="checkbox" checked={prefs.shuffle} onChange={e => update({ shuffle: (e.target as HTMLInputElement).checked })} />
            {t.start.shuffle}
          </label>

          <button class="btn primary big full" onClick={() => begin()}>
            {active ? t.start.startNew : t.start.start}
          </button>
        </section>

        <section class="card">
          <h2>{t.start.questionsTitle}</h2>
          <details class="more">
            <summary>{t.start.addTitle}</summary>
            <p class="muted small">{t.start.addHelp}</p>
            <textarea class="paste short" value={more} onInput={e => setMore((e.target as HTMLTextAreaElement).value)} spellcheck={false} aria-label={t.start.addTitle} />
            <button class="btn primary" onClick={addMore}>
              {t.start.add}
            </button>
          </details>
          {quiz.questions.some(q => q.answer !== null) && (
            <>
            <p class="muted small">{t.doubleCheck.help}</p>
            <button class="btn" onClick={() => copyWithToast(doubleCheckPrompt(quiz.questions.filter(q => q.answer !== null)), t.doubleCheck.copied)}>
              {t.doubleCheck.button}
            </button>
            <details class="more">
              <summary>{t.doubleCheck.applyTitle}</summary>
              <p class="muted small">{t.doubleCheck.applyHelp}</p>
              <textarea class="paste short" value={fixes} onInput={e => setFixes((e.target as HTMLTextAreaElement).value)} spellcheck={false} aria-label={t.doubleCheck.applyTitle} />
              <button
                class="btn primary"
                onClick={async () => {
                  let r = applyCorrections(quiz, fixes);
                  if (r.kind === 'updated')
                    await change(q => {
                      r = applyCorrections(q, fixes);
                      return r.kind === 'updated' ? r.quiz : q;
                    });
                  if (r.kind === 'all-correct') return toast(t.doubleCheck.allCorrect);
                  if (r.kind === 'none') return toast(t.doubleCheck.nothingApplied);
                  setFixes('');
                  toast(t.doubleCheck.applied(r.numbers));
                }}
              >
                {t.doubleCheck.apply}
              </button>
            </details>
            </>
          )}
        </section>
      </main>
      <PaperRule open={rule} onStart={() => begin(true)} onClose={() => setRule(false)} />
      {sharing && <ShareDialog quiz={quiz} onClose={() => setSharing(false)} />}
      <Dialog open={editing} title={t.start.editTitle} confirm={t.start.save} onCancel={() => setEditing(false)} onConfirm={saveEdit}>
        <label class="field">
          <span>{t.start.name}</span>
          <input value={draft.title} maxLength={120} onInput={e => setDraft({ ...draft, title: (e.target as HTMLInputElement).value })} />
        </label>
        <label class="field">
          <span>{t.start.subject}</span>
          <input list="subjects" value={draft.subject} placeholder={t.start.subjectPlaceholder} onInput={e => setDraft({ ...draft, subject: (e.target as HTMLInputElement).value })} />
          <datalist id="subjects">
            {subjects.map(x => (
              <option value={x} />
            ))}
          </datalist>
        </label>
        <label class="field">
          <span>{t.start.topics}</span>
          <input value={draft.topics} placeholder={t.start.topicsPlaceholder} onInput={e => setDraft({ ...draft, topics: (e.target as HTMLInputElement).value })} />
        </label>
      </Dialog>
    </>
  );
}
