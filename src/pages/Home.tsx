import { useEffect, useState } from 'preact/hooks';
import { t } from '../strings';
import { db, deleteQuiz } from '../lib/db';
import { clearPending, getPendingText, setPending, setPendingText } from '../lib/pending';
import { loadPromptOptions, savePromptOptions } from '../lib/promptPrefs';
import { buildPracticeParts, DEFAULT_PROMPT_OPTIONS, type PromptOptions } from '../lib/prompts';
import { examById } from '../lib/exams';
import { groupQuizzes, SEARCH_FROM, searchQuizzes } from '../lib/library';
import type { Attempt, Quiz } from '../lib/types';
import { copyWithToast, Dialog, fmtDate, go, Header, toast } from '../ui';
import { SAMPLE } from '../sample';
import { DueCard, loadMistakes, type MistakeData } from './Mistakes';
import { isRetest } from '../lib/mistakes';
import { backupDue, loadNudges, updateNudges } from '../lib/nudges';

interface Row {
  quiz: Quiz;
  attempts: Attempt[];
  active?: Attempt;
  best?: Attempt;
  last?: Attempt;
}

function Library({ rows, onDelete }: { rows: Row[]; onDelete: (quiz: Quiz) => void }) {
  const [query, setQuery] = useState('');
  const canSearch = rows.length >= SEARCH_FROM;
  const byId = new Map(rows.map(r => [r.quiz.id, r]));
  const groups = groupQuizzes(searchQuizzes(rows.map(r => r.quiz), canSearch ? query : ''));
  const headings = groups.length > 1;
  const Title = headings ? 'h4' : 'h3';

  const item = (r: Row) => (
    <li key={r.quiz.id} class="card lib-item">
      <div class="lib-main">
        <Title dir="auto">{r.quiz.title}</Title>
        <p class="muted small">
          {t.common.questions(r.quiz.questions.length)}
          {r.last ? ` · ${t.home.last(r.last.score!, r.last.graded!)}` : ''}
          {r.best && r.attempts.filter(a => a.status === 'done').length > 1 ? ` · ${t.home.best(r.best.score!, r.best.graded!)}` : ''}
          {' · '}
          {fmtDate(r.quiz.updated)}
        </p>
      </div>
      <div class="row lib-actions">
        {r.active ? (
          <button class="btn primary" onClick={() => go('take', r.active!.id)}>
            {t.home.resume}
          </button>
        ) : (
          <button class="btn primary" onClick={() => go('quiz', r.quiz.id)}>
            {t.home.start}
          </button>
        )}
        {r.last && (
          <button class="btn ghost" onClick={() => go('result', r.last!.id)}>
            {t.home.results}
          </button>
        )}
        <button class="btn ghost icon" aria-label={t.home.deleteAria(r.quiz.title)} title={t.common.delete} onClick={() => onDelete(r.quiz)}>
          ✕
        </button>
      </div>
    </li>
  );

  return (
    <>
      {canSearch && (
        <input
          type="search"
          class="lib-search"
          value={query}
          onInput={e => setQuery((e.target as HTMLInputElement).value)}
          placeholder={t.library.search}
          aria-label={t.library.search}
        />
      )}
      <div role="status">{groups.length === 0 && <p class="muted empty">{t.library.noMatch}</p>}</div>
      {groups.map(g => (
        <div key={g.name ?? ''} class="lib-group">
          {headings && (
            <h3 class="lib-group-h" dir="auto">
              {g.name ?? t.library.other}
            </h3>
          )}
          <ul class="library">{g.quizzes.map(q => item(byId.get(q.id)!))}</ul>
        </div>
      ))}
    </>
  );
}

/** Nothing of Mashq's is on this device yet (the app saves its appearance on the first visit). */
function firstVisit() {
  try {
    return !localStorage.getItem('mashq.appearance');
  } catch {
    return false;
  }
}

export function Home() {
  const [text, setText] = useState(getPendingText);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [del, setDel] = useState<Quiz | null>(null);
  const [po, setPo] = useState<PromptOptions>(DEFAULT_PROMPT_OPTIONS);
  const [poReady, setPoReady] = useState(false);
  /** Finished tests, when a backup reminder is due. */
  const [backupNudge, setBackupNudge] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState<MistakeData | null>(null);
  // On the very first visit the offer is there at once, so it doesn't push the page down when the storage has been read.
  const [offerGuide, setOfferGuide] = useState(firstVisit);
  const updatePo = (p: Partial<PromptOptions>) =>
    setPo(prev => {
      const next = { ...prev, ...p };
      savePromptOptions(next);
      return next;
    });

  const load = async () => {
    const all = await db.quizzes.orderBy('updated').reverse().toArray();
    const attempts = await db.attempts.toArray();
    setMistakes(await loadMistakes(all, attempts));
    // Retests live on the mistakes page, not among the student's quizzes.
    const quizzes = all.filter(q => !isRetest(q));
    const done = attempts.filter(a => a.status === 'done').length;
    const nudges = await loadNudges();
    setBackupNudge(backupDue(done, nudges) ? done : null);
    setOfferGuide(all.length === 0 && !nudges.guideSeen);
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
    loadPromptOptions().then(p => {
      setPo(p);
      setPoReady(true);
    });
    // Left open overnight: what is due must be the new day's when the student comes back.
    const back = () => !document.hidden && load();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);

  const copyQuickPrompt = () => {
    const parts = buildPracticeParts(po, examById(po.exam)?.promptName);
    // Large sets need several prompts: the full builder handles those.
    if (parts.length > 1) return go('ask');
    copyWithToast(parts[0].text, t.home.promptCopied);
  };

  const submit = (value = text) => {
    if (!value.trim()) {
      toast(t.home.pasteFirst);
      return;
    }
    // A paste from here has no builder info attached.
    setPending(value);
    go('import');
  };

  return (
    <>
      <Header />
      <main class="page">
        {mistakes && <DueCard data={mistakes} />}
        {offerGuide && (
          <section class="card offer">
            <div>
              <h2>{t.guide.offerTitle}</h2>
              <p class="muted">{t.guide.offerBody}</p>
            </div>
            <div class="row wrap">
              <a class="btn" href="#/guide">
                {t.guide.offerGo}
              </a>
              <button
                class="btn ghost"
                onClick={() => {
                  setOfferGuide(false);
                  updateNudges(s => ({ ...s, guideSeen: true }));
                }}
              >
                {t.guide.offerNo}
              </button>
            </div>
          </section>
        )}
        <section class="card hero">
          <h1>{t.home.pasteTitle}</h1>
          <p class="muted">{t.home.pasteHelp}</p>
          <textarea
            class="paste"
            value={text}
            onInput={e => {
              const v = (e.target as HTMLTextAreaElement).value;
              setText(v);
              if (v) setPendingText(v);
              else clearPending();
            }}
            placeholder={t.home.pastePlaceholder}
            spellcheck={false}
            aria-label={t.home.pasteAria}
          />
          <div class="row wrap">
            <button class="btn primary big" onClick={() => submit()}>
              {t.home.read}
            </button>
            <button class="btn ghost" onClick={() => submit(SAMPLE)}>
              {t.home.sample}
            </button>
          </div>
        </section>

        <section class="card">
          <h2>{t.ready.title}</h2>
          <p class="muted">{t.ready.help}</p>
          <a class="btn" href="#/library">
            {t.ready.browse}
          </a>
        </section>

        <section class="card">
          <h2>{t.home.askTitle}</h2>
          <p class="muted">{t.home.askHelp}</p>
          <label class="field">
            <span>{t.home.askWhat}</span>
            <input
              value={po.request}
              disabled={!poReady}
              onInput={e => updatePo({ request: (e.target as HTMLInputElement).value })}
              placeholder={t.home.askPlaceholder}
            />
          </label>
          <div class="row wrap">
            <label class="field inline">
              <span>{t.home.askCount}</span>
              <select value={po.count} onChange={e => updatePo({ count: +(e.target as HTMLSelectElement).value })}>
                {[...new Set([10, 20, 25, po.count])].sort((a, b) => a - b).map(n => (
                  <option value={n}>{n}</option>
                ))}
              </select>
            </label>
            <label class="field inline">
              <span>{t.home.askExplanations}</span>
              <select value={po.explanations} onChange={e => updatePo({ explanations: (e.target as HTMLSelectElement).value as PromptOptions['explanations'] })}>
                <option value="off">{t.home.explOff}</option>
                <option value="line">{t.home.explLine}</option>
                <option value="detailed">{t.ask.expl.detailed}</option>
              </select>
            </label>
          </div>
          <div class="row wrap">
            <button class="btn" onClick={copyQuickPrompt}>
              {t.home.copyPrompt}
            </button>
            <a class="btn ghost" href="#/ask">
              {t.home.moreOptions}
            </a>
          </div>
        </section>

        <section>
          <div class="row between section-h">
            <h2>{t.home.libraryTitle}</h2>
            {rows?.some(r => r.last) && (
              <span class="row wrap section-links">
                <a href="#/mistakes">{t.mistakes.link}</a>
                <a href="#/progress">{t.progress.see}</a>
              </span>
            )}
          </div>
          {backupNudge !== null && (
            <div class="card nudge" role="status">
              <h3>{t.nudge.backupTitle}</h3>
              <p class="muted small">{t.nudge.backupBody(backupNudge)}</p>
              <div class="row wrap">
                <a class="btn primary" href="#/data">
                  {t.nudge.backupGo}
                </a>
                <button
                  class="btn ghost"
                  onClick={() => {
                    const done = backupNudge;
                    setBackupNudge(null);
                    updateNudges(s => ({ ...s, backupAt: done }));
                  }}
                >
                  {t.nudge.dismiss}
                </button>
              </div>
            </div>
          )}
          {rows === null ? null : rows.length === 0 ? (
            <p class="muted empty">{t.home.libraryEmpty}</p>
          ) : (
            <Library rows={rows} onDelete={setDel} />
          )}
        </section>
        <section class="card">
          <h2>{t.aggregate.homeTitle}</h2>
          <p class="muted">{t.aggregate.homeHelp}</p>
          <a class="btn" href="#/aggregate">
            {t.aggregate.homeGo}
          </a>
        </section>
        <p class="tagline" lang="ur-Latn">
          {t.tagline}
        </p>
      </main>
      <Dialog
        open={!!del}
        title={t.home.deleteTitle}
        confirm={t.common.delete}
        danger
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          if (del) await deleteQuiz(del.id);
          setDel(null);
          toast(t.common.deleted);
          load();
        }}
      >
        <p>
          <b>{del?.title}</b> {t.home.deleteBody}
        </p>
      </Dialog>
    </>
  );
}
